/** A WebSocket to a room that reconnects by itself until told to stop. */
export class RoomSocket {
  private ws?: WebSocket
  private retry = 0
  private stopped = false
  private timer = 0
  private lastHeard = 0

  onOpen?: () => void
  onLost?: () => void
  /** The relay said no, for example because the room is full. */
  onRefused?: (reason: string) => void
  onMessage?: (data: any) => void

  constructor(private readonly url: string) {
    this.connect()
    window.setInterval(() => this.keepAlive(), 10_000)
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.keepAlive()
    })
  }

  static url(code: string, role: 'tv' | 'phone', id: string, pass = '') {
    const scheme = location.protocol === 'https:' ? 'wss' : 'ws'
    return `${scheme}://${location.host}/api/room/${code}?role=${role}&id=${id}${pass && `&pass=${encodeURIComponent(pass)}`}`
  }

  send(msg: unknown) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg))
  }

  stop() {
    this.stopped = true
    window.clearTimeout(this.timer)
    this.ws?.close()
  }

  private connect() {
    window.clearTimeout(this.timer)
    if (this.stopped) return
    const ws = new WebSocket(this.url)
    this.ws = ws
    this.lastHeard = Date.now()
    ws.onopen = () => {
      this.retry = 0
      this.lastHeard = Date.now()
      this.onOpen?.()
    }
    ws.onmessage = (e) => {
      this.lastHeard = Date.now()
      if (e.data === 'pong') return
      const m = JSON.parse(e.data)
      if (m?.t === 'closed') this.refused(m.reason)
      else this.onMessage?.(m)
    }
    ws.onclose = (e) => {
      if (this.ws !== ws) return
      if (e.code === 4000 || e.code === 4001) return this.refused(e.reason)
      if (this.stopped) return
      this.onLost?.()
      this.timer = window.setTimeout(() => this.connect(), Math.min(5000, 300 * 2 ** this.retry++))
    }
  }

  private refused(reason: string) {
    if (this.stopped) return
    this.stop()
    this.onRefused?.(reason)
  }

  private keepAlive() {
    if (this.stopped) return
    if (this.ws?.readyState === WebSocket.OPEN) {
      // A phone that slept can hold a dead socket that still looks open.
      if (Date.now() - this.lastHeard > 25_000) {
        const dead = this.ws
        this.ws = undefined
        dead.close()
        this.onLost?.()
        this.connect()
      } else this.ws.send('ping')
    } else if (this.ws?.readyState === WebSocket.CLOSED) this.connect()
  }
}
