import { Peer, type DataConnection } from 'peerjs'
import type { Link } from './link'

// The PeerJS public service only introduces the phones to each other. The match itself goes directly between them.
const HOST = import.meta.env.VITE_PEER_HOST as string | undefined
const OPTS = HOST ? { host: HOST, port: Number(import.meta.env.VITE_PEER_PORT ?? 9000), path: '/', secure: false } : {}
const idOf = (code: string) => `captain-of-knowledge-${code}`

function wrap(c: DataConnection): Link {
  let over = false
  const l: Link = { send: o => { if (c.open) c.send(o) }, close: () => { over = true; c.close() }, onData: () => {}, onClose: () => {} }
  const end = () => { if (!over) { over = true; l.onClose() } }
  c.on('data', d => l.onData(d)); c.on('close', end); c.on('error', end)
  c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') end() })
  return l
}
/** Keeps the room reachable: phones drop the line when the app goes to the background. */
function keep(p: Peer) {
  const back = () => { if (document.visibilityState === 'visible' && p.disconnected && !p.destroyed) p.reconnect() }
  p.on('disconnected', () => setTimeout(back, 1000)); document.addEventListener('visibilitychange', back)
  p.on('close', () => document.removeEventListener('visibilitychange', back))
}
export function openRoom(code: string, onLink: (l: Link) => void): Promise<() => void> {
  return new Promise((ok, no) => {
    const p = new Peer(idOf(code), OPTS); let up = false
    p.on('open', () => { if (!up) { up = true; keep(p); ok(() => p.destroy()) } })
    p.on('error', e => { if (!up) { p.destroy(); no(new Error(e.type)) } })
    p.on('connection', c => c.on('open', () => onLink(wrap(c))))
  })
}
export function dialer(code: string) {
  let p: Peer | null = null
  return {
    stop: () => { p?.destroy(); p = null },
    dial: () => new Promise<Link>((ok, no) => {
      p?.destroy(); const me = (p = new Peer(OPTS)), t = setTimeout(() => no(new Error('timeout')), 12000)
      const fail = (e: { type?: string }) => { clearTimeout(t); no(new Error(e.type ?? 'network')) }
      me.on('error', fail)
      me.on('open', () => { const c = me.connect(idOf(code), { reliable: true, serialization: 'json' }); c.on('open', () => { clearTimeout(t); ok(wrap(c)) }); c.on('error', fail) })
    }),
  }
}
