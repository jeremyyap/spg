import { DurableObject, exports } from 'cloudflare:workers'

declare global {
  namespace Cloudflare {
    interface GlobalProps {
      mainModule: typeof import('./index')
      durableNamespaces: 'Room'
    }
  }
}

const MAX_PHONES = 16
const MAX_MESSAGE = 2048

export default {
  async fetch(request) {
    const code = new URL(request.url).pathname.match(/^\/api\/room\/([A-Z]{4})$/)?.[1]
    if (!code) return new Response('Not found', { status: 404 })
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected a WebSocket', { status: 426 })
    }
    return exports.Room.get(exports.Room.idFromName(code)).fetch(request)
  },
} satisfies ExportedHandler

/**
 * One room. It knows nothing about the games: the TV runs them, and this only
 * passes messages between the TV and the phones.
 *
 *   phone -> TV:  { from: <phone id>, m: <message> }
 *   TV -> phone:  { to: <phone id> | '*', m: <message> }
 */
export class Room extends DurableObject {
  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env)
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
  }

  async fetch(request: Request): Promise<Response> {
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
      const current = this.tv()
      if (current && this.idOf(current) !== id) return refuse('taken')
      current?.close(4001, 'replaced')
      this.ctx.acceptWebSocket(server, ['tv', id])
      this.sendTo('*', { t: 'tv-here' })
    } else {
      const others = this.ctx.getWebSockets('phone').filter((ws) => this.idOf(ws) !== id)
      if (others.length >= MAX_PHONES) return refuse('full')
      for (const ws of this.ctx.getWebSockets(`phone:${id}`)) ws.close(4001, 'replaced')
      this.ctx.acceptWebSocket(server, ['phone', id, `phone:${id}`])
      server.send(JSON.stringify({ t: this.tv() ? 'tv-here' : 'tv-gone' }))
    }
    return new Response(null, { status: 101, webSocket: client })
  }

  webSocketMessage(ws: WebSocket, data: string | ArrayBuffer) {
    if (typeof data !== 'string' || data.length > MAX_MESSAGE) return
    let msg: unknown
    try {
      msg = JSON.parse(data)
    } catch {
      return
    }
    if (this.isTv(ws)) {
      const { to, m } = msg as { to?: string; m?: unknown }
      if (to) this.sendTo(to, m)
    } else {
      this.tv()?.send(JSON.stringify({ from: this.idOf(ws), m: msg }))
    }
  }

  webSocketClose(ws: WebSocket) {
    this.gone(ws)
  }

  webSocketError(ws: WebSocket) {
    this.gone(ws)
  }

  private gone(ws: WebSocket) {
    const id = this.idOf(ws)
    if (this.isTv(ws)) {
      if (!this.tv(ws)) this.sendTo('*', { t: 'tv-gone' })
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
