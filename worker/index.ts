import { DurableObject, exports } from 'cloudflare:workers'
import { SITE_KEY } from '../src/shared/check'
import { FloodGuard, PACK, ROOM_SHARE, TV_SHARE, UNHEARD } from './flood'
import { isPerson } from './person'

declare global {
  namespace Cloudflare {
    interface Env {
      CONNECTIONS: RateLimit
      TRAFFIC: RateLimit
      /** Only there once the check for new rooms is set up. README.md says how. */
      TURNSTILE_SECRET?: string
    }
    interface GlobalProps {
      mainModule: typeof import('./index')
      durableNamespaces: 'Room'
    }
  }
}

const MAX_PHONES = 16
const MAX_MESSAGE = 2048
/** How long a room without a TV stays: its code is kept for that TV, and its phones wait. */
const KEEP_MS = 10 * 60_000

/** Kept with a connection, also while the room sleeps. */
interface Sender {
  network: string
  sent: number
  /** How many came since the TV went. */
  unheard: number
}

/** One network. Every home or phone with IPv6 has a whole block of addresses, so only the first half counts. */
function network(request: Request) {
  const ip = request.headers.get('CF-Connecting-IP') ?? ''
  if (!ip.includes(':')) return ip
  const [start, end] = ip.split('::')
  const head = start.split(':')
  // `::` stands for as many zeros as it takes to make eight parts.
  if (end !== undefined) while (head.length < 4) head.push('0')
  return head.slice(0, 4).join(':')
}

/** Disconnects for good. The message is for local play, where the dev server doesn't pass the closing on. */
function drop(ws: WebSocket, code: number, reason: string) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'closed', reason }))
  ws.close(code, reason)
}

export default {
  async fetch(request, env) {
    const code = new URL(request.url).pathname.match(/^\/api\/room\/([A-Z]{5})$/)?.[1]
    if (!code) return new Response('Not found', { status: 404 })
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected a WebSocket', { status: 426 })
    }
    const { success } = await env.CONNECTIONS.limit({ key: network(request) })
    if (!success) return new Response('Too many connections', { status: 429 })
    return exports.Room.get(exports.Room.idFromName(code)).fetch(request)
  },
} satisfies ExportedHandler<Cloudflare.Env>

/**
 * One room. It knows nothing about the games: the TV runs them, and this only
 * passes messages between the TV and the phones.
 *
 *   phone -> TV:  { from: <phone id>, m: <message> }
 *   TV -> phone:  { to: <phone id> | '*', m: <message> }
 *   TV -> here:   { remove: <phone id> }, which disconnects that phone
 */
export class Room extends DurableObject<Cloudflare.Env> {
  /** Starts afresh after the room has slept, but a flood keeps it awake. */
  private readonly guards = new WeakMap<WebSocket, FloodGuard>()
  private readonly phones = new FloodGuard(Date.now(), ROOM_SHARE)

  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env)
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
  }

  async fetch(request: Request): Promise<Response> {
    const from = network(request)
    // Not opening the socket at all makes a page wait longer before each new try.
    if (!(await this.pays(from))) return new Response('Too much traffic', { status: 429 })
    const params = new URL(request.url).searchParams
    const id = params.get('id') ?? ''
    const { 0: client, 1: server } = new WebSocketPair()
    const refuse = (reason: string) => {
      server.accept()
      server.close(4000, reason)
      return new Response(null, { status: 101, webSocket: client })
    }
    if (!/^[a-z0-9]{8,40}$/.test(id)) return refuse('bad-id')

    if (params.get('role') === 'tv') {
      if (!(await this.mayOpen(id, params.get('pass') ?? ''))) return refuse('check')
      const current = this.tv()
      if (current && this.idOf(current) !== id) return refuse('taken')
      const kept = await this.ctx.storage.get<string>('tv')
      if (kept && kept !== id) return refuse('taken')
      // Kept from now on, because a deploy can end the connection without a goodbye.
      if (!kept) await this.ctx.storage.put('tv', id)
      if (current) drop(current, 4001, 'replaced')
      this.ctx.acceptWebSocket(server, ['tv', id])
      this.note(server, { network: from, sent: 0, unheard: 0 })
      this.sendTo('*', { t: 'tv-here' })
    } else {
      const others = this.ctx.getWebSockets('phone').filter((ws) => this.idOf(ws) !== id)
      if (others.length >= MAX_PHONES) return refuse('full')
      for (const ws of this.ctx.getWebSockets(`phone:${id}`)) drop(ws, 4001, 'replaced')
      this.ctx.acceptWebSocket(server, ['phone', id, `phone:${id}`])
      this.note(server, { network: from, sent: 0, unheard: 0 })
      const here = !!this.tv()
      server.send(JSON.stringify({ t: here ? 'tv-here' : 'tv-gone' }))
      // Perhaps nobody opened this room, for example because the code was typed wrongly.
      if (!here && (await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + KEEP_MS)
    }
    return new Response(null, { status: 101, webSocket: client })
  }

  webSocketMessage(ws: WebSocket, data: string | ArrayBuffer) {
    if (ws.readyState !== WebSocket.OPEN) return
    const now = Date.now()
    if (!this.guard(ws, now).allows(now)) return drop(ws, 4000, 'flood')
    if (!this.isTv(ws) && !this.phones.allows(now)) {
      // Only the phone that sent the most has to go.
      const left = (phone: WebSocket) => this.guard(phone, now).left
      drop(this.open('phone').reduce((a, b) => (left(b) < left(a) ? b : a)), 4000, 'flood')
      if (ws.readyState !== WebSocket.OPEN) return
    }
    const sender = ws.deserializeAttachment() as Sender | null
    // A connection from before this was counted has no note.
    if (sender) {
      sender.sent++
      sender.unheard = this.isTv(ws) || this.tv() ? 0 : sender.unheard + 1
      if (sender.unheard > UNHEARD) return ws.close(4002, 'no-tv')
      this.note(ws, sender)
      // The connection itself paid for the first pack. The page comes back by itself once there is room again.
      if (sender.sent % PACK === 0) void this.pays(sender.network).then((ok) => ok || ws.close(4002, 'busy'))
    }
    if (typeof data !== 'string' || data.length > MAX_MESSAGE) return
    let msg: unknown
    try {
      msg = JSON.parse(data)
    } catch {
      return
    }
    if (this.isTv(ws)) {
      const { to, m, remove } = (msg ?? {}) as { to?: string; m?: unknown; remove?: string }
      if (typeof to === 'string') this.sendTo(to, m)
      if (typeof remove === 'string') for (const phone of this.open(`phone:${remove}`)) drop(phone, 4000, 'removed')
    } else {
      this.tv()?.send(JSON.stringify({ from: this.idOf(ws), m: msg }))
    }
  }

  webSocketClose(ws: WebSocket) {
    // Finishes the goodbye when the other side began it.
    ws.close()
    return this.gone(ws)
  }

  webSocketError(ws: WebSocket) {
    return this.gone(ws)
  }

  /** The TV has been gone for long enough, or never came. */
  async alarm() {
    if (this.tv()) return
    for (const ws of this.open('phone')) drop(ws, 4000, 'no-tv')
    await this.ctx.storage.deleteAll()
  }

  /** Coming back to a room is always fine. Opening a new one takes a person, once the keys are there. */
  private async mayOpen(id: string, pass: string) {
    if (!SITE_KEY || !this.env.TURNSTILE_SECRET) return true
    if ((await this.ctx.storage.get<string>('tv')) !== undefined) return true
    const tv = this.tv()
    return (!!tv && this.idOf(tv) === id) || isPerson(this.env.TURNSTILE_SECRET, pass)
  }

  /** Takes one from what this network may send in a minute. */
  private async pays(from: string) {
    return (await this.env.TRAFFIC.limit({ key: from })).success
  }

  private note(ws: WebSocket, sender: Sender) {
    ws.serializeAttachment(sender)
  }

  private guard(ws: WebSocket, now: number) {
    let guard = this.guards.get(ws)
    if (!guard) this.guards.set(ws, (guard = new FloodGuard(now, this.isTv(ws) ? TV_SHARE : 1)))
    return guard
  }

  private async gone(ws: WebSocket) {
    const id = this.idOf(ws)
    if (this.isTv(ws)) {
      if (this.tv(ws)) return
      this.sendTo('*', { t: 'tv-gone' })
      await this.ctx.storage.setAlarm(Date.now() + KEEP_MS)
    } else if (!this.open(`phone:${id}`, ws).length) {
      // Nothing to report when the same phone has already reconnected.
      this.tv()?.send(JSON.stringify({ from: id, m: { t: 'bye' } }))
    }
  }

  private open(tag: string, except?: WebSocket) {
    return this.ctx
      .getWebSockets(tag)
      .filter((ws) => ws !== except && ws.readyState === WebSocket.OPEN)
  }

  private tv(except?: WebSocket) {
    return this.open('tv', except)[0]
  }

  private isTv(ws: WebSocket) {
    return this.ctx.getTags(ws)[0] === 'tv'
  }

  private idOf(ws: WebSocket) {
    return this.ctx.getTags(ws)[1]
  }

  private sendTo(to: string, m: unknown) {
    const text = JSON.stringify(m)
    for (const ws of this.open(to === '*' ? 'phone' : `phone:${to}`)) ws.send(text)
  }
}
