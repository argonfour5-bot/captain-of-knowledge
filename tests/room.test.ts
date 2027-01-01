import { describe, expect, it } from 'vitest'
import { GuestRoom, HostRoom } from '../src/net/room'
import type { Link } from '../src/net/link'
import { seeded } from '../src/engine/rng'
import { BANK } from '../src/questions/ar'
import type { Clock } from '../src/engine/types'
import { applyRules, setLive } from '../src/live'

// Time runs 400 times faster, and messages are copied as JSON, as on a real line.
const fast: Clock = { now: () => performance.now() * 400, sleep: ms => new Promise(r => setTimeout(r, ms / 400)) }
let biggest = 0
function wire(host: HostRoom, log?: (o: any) => void) {
  const open: (() => void)[] = []
  const dial = async () => {
    const a: Link = { send: () => {}, close: () => {}, onData: () => {}, onClose: () => {} }, b: Link = { ...a }; let up = true
    const down = () => { if (up) { up = false; a.onClose(); b.onClose() } }
    const pass = (to: Link) => (o: unknown) => { const s = JSON.stringify(o); biggest = Math.max(biggest, Buffer.byteLength(s)); setTimeout(() => { if (up) { const v = JSON.parse(s); if (to === b) log?.(v); to.onData(v) } }, 0) }
    a.send = pass(b); b.send = pass(a); a.close = b.close = down; open.push(down)
    host.accept(a); return b
  }
  return { dial, cut: () => open[open.length - 1]() }
}
const play = (r: { req: any; skip(): void; board: any }) => setInterval(() => {
  const q = r.req, ph = r.board?.state.phase; if (!ph) return
  if (ph.replies || ph.k === 'banner') r.skip()
  if (!q) return
  if (q.k === 'claim') q.done(ph.options[0]); else if (q.k === 'target') q.done({ island: ph.options[0], stake: 1 }); else if (q.k === 'answer') { if (q.ctx.can('spyglass')) q.ctx.use('spyglass'); else q.done(1) } else if (q.k === 'estimate') q.done(50); else q.done(q.a)
}, 2)
const key = (n: number) => `key-for-the-test-player-${n}`
const host = () => new HostRoom({ name: 'A', captain: 0 }, () => BANK, seeded(4), fast, () => {})

const PIC = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAEB'
describe('friends room', () => {
  it('three phones finish a match and see the same result; no answer leaks', async () => {
    const h = host(); let leak = false, asks = 0
    const w = wire(h, o => { if (o.t !== 'state') return; if (o.ask) asks++; const p = o.s.phase; if (!p.replies && (p.q?.right !== undefined || p.q?.answer !== undefined || p.q?.fact !== undefined)) leak = true })
    const b = new GuestRoom({ name: 'B', captain: 0 }, key(1), w.dial, fast, () => {}, 5), c = new GuestRoom({ name: 'A', captain: 2 }, key(2), w.dial, fast, () => {}, 5)
    await new Promise(r => setTimeout(r, 30))
    expect(h.seats.length).toBe(3); expect(new Set(h.seats.map(s => s.captain)).size).toBe(3); expect(new Set(h.seats.map(s => s.name)).size).toBe(3); expect(b.status).toBe('lobby')
    expect(b.send('<b>hi</b> https://x.y')).toBe(true)
    const t = [h, b, c].map(x => play(x as any)); expect(await h.start(['', '', '', ''])).toBe(true); t.forEach(clearInterval)
    await new Promise(r => setTimeout(r, 30))
    for (const g of [b, c]) { expect(g.board!.state.phase.k).toBe('end'); expect(g.board!.ranking()).toEqual(h.board!.ranking()); expect(g.board!.score(1)).toBe(h.board!.score(1)); expect(g.lines).toEqual(h.lines) }
    expect(h.lines[0].text).toBe('<b>hi</b>'); expect(leak).toBe(false); expect(asks).toBeGreaterThan(20); expect(h.board!.state.players[1].asked).toBeGreaterThan(0); expect(biggest).toBeLessThan(15000)
    b.close(); c.close(); h.close()
  }, 60000)
  it('a dropped friend comes back to the same seat', async () => {
    const h = host(), w = wire(h), b = new GuestRoom({ name: 'B', captain: 1 }, key(1), w.dial, fast, () => {}, 20)
    await new Promise(r => setTimeout(r, 20)); const t = [h, b].map(x => play(x as any)), end = h.start(['', '', '', ''])
    await new Promise(r => setTimeout(r, 80)); w.cut(); expect(h.seats[1].on).toBe(false); expect(b.status).toBe('lost')
    await new Promise(r => setTimeout(r, 80)); expect(h.seats.length).toBe(2); expect(h.seats[1].on).toBe(true); expect(b.status).toBe('playing')
    const late = new GuestRoom({ name: 'L', captain: 3 }, key(9), w.dial, fast, () => {}, 20); await new Promise(r => setTimeout(r, 20)); expect(late.status).toBe('started')
    expect(await end).toBe(true); t.forEach(clearInterval); b.close(); h.close()
  }, 60000)
  it('ignores bad messages and refuses a friend when the room is full', async () => {
    const h = host(); let link!: Link; const a: Link = { send: () => {}, close: () => {}, onData: () => {}, onClose: () => {} }; h.accept(a); link = a
    for (const x of [null, 5, 'x', {}, { t: 'act', n: 1, v: 1 }, { t: 'hello' }, { t: 'hello', v: 3, key: 'short' }, { t: 'say', text: 'x' }]) link.onData(x)
    expect(h.seats.length).toBe(1); expect(h.lines.length).toBe(0)
    const w = wire(h), g = [1, 2, 3, 4, 5, 6].map(n => new GuestRoom({ name: 'x'.repeat(50), captain: 99 }, key(n), w.dial, fast, () => {}, 5)); await new Promise(r => setTimeout(r, 40))
    expect(h.seats.length).toBe(6); expect(new Set(h.seats.map(s => s.captain)).size).toBe(6); expect(h.seats.every(s => s.name.length <= 14)).toBe(true); expect(g.filter(x => x.status === 'full').length).toBe(1); h.close(); g.forEach(x => x.close())
  })
  it('follows the owner: two seats at the least, eight at the most', async () => {
    for (const [max, seats] of [[2, 2], [8, 8], [99, 8]]) {
      setLive({ rules: { maxPlayers: max } }); const h = host(), w = wire(h), g = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => new GuestRoom({ name: `${n}`, captain: 0 }, key(n), w.dial, fast, () => {}, 5)); await new Promise(r => setTimeout(r, 40))
      expect(h.seats.length).toBe(seats); expect(new Set(h.seats.map(s => s.captain)).size).toBe(seats); h.setSize(20); expect(h.size).toBe(seats); h.close(); g.forEach(x => x.close())
    }
    setLive({})
  })
  it('a friend asks for another match, the photos of all captains arrive, and a quick room says so', async () => {
    const h = host(), w = wire(h), b = new GuestRoom({ name: 'b', captain: 6, pic: PIC }, key(1), w.dial, fast, () => {}, 5); await new Promise(r => setTimeout(r, 30))
    expect(Object.keys(b.pics)).toEqual(['6']); h.setQuick(true); await new Promise(r => setTimeout(r, 10)); expect(b.quick).toBe(true)
    b.again(); await new Promise(r => setTimeout(r, 10)); expect(h.seats[1].again).toBe(false)
    const run = h.start(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']); await new Promise(r => setTimeout(r, 20)); b.again(); await new Promise(r => setTimeout(r, 10)); expect(h.seats[1].again).toBe(false)
    h.board!.stop(); await run; h.board!.state.phase = { k: 'end' }; b.again(); await new Promise(r => setTimeout(r, 10)); expect(h.seats[1].again).toBe(true); expect(b.seats[1].again).toBe(true)
    void h.start(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']); expect(h.seats[1].again).toBe(false); h.close(); b.close(); applyRules()
  })
})
