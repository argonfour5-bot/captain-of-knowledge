import { describe, expect, it } from 'vitest'
import { Match } from '../src/engine/match'
import { bot } from '../src/engine/bots'
import { seeded } from '../src/engine/rng'
import { CONFIG } from '../src/engine/config'
import { HOMES, ISLANDS, NEXT } from '../src/engine/map'
import { BANK } from '../src/questions/ar'
import type { Agent, Clock, Level } from '../src/engine/types'

function virtual(): Clock {
  let t = 0; const q: { at: number; go: () => void }[] = []; let on = false
  const pump = () => setImmediate(() => { q.sort((a, b) => a.at - b.at); const n = q.shift(); if (!n) { on = false; return } t = Math.max(t, n.at); n.go(); pump() })
  return { now: () => t, sleep: ms => new Promise(go => { q.push({ at: t + ms, go }); if (!on) { on = true; pump() } }) }
}
const play = async (n: number, seed: number, lv: Level[] = ['easy', 'medium', 'hard', 'easy'], swap?: (c: Clock) => Agent) => {
  const clock = virtual(), rng = seeded(seed)
  const m = new Match(Array.from({ length: n }, (_, i) => ({ name: `${i}`, captain: i, bot: true, agent: i === 0 && swap ? swap(clock) : bot(lv[i], rng, clock) })), BANK, rng, clock, () => {
    for (const p of m.state.players) if (p.oil < 0 || p.oil > CONFIG.maxOil) throw new Error('oil out of range')
    m.homes.forEach((h, i) => { if ((m.state.islands[h].owner !== i) !== m.state.players[i].out || (m.state.players[i].walls === 0) !== m.state.players[i].out) throw new Error('home lost') })
    const ph = m.state.phase
    if ((ph.k === 'mcq' && !ph.replies && ph.q.right !== undefined) || (ph.k === 'est' && !ph.replies && ph.q.answer !== undefined)) throw new Error('answer leaked')
  })
  return { m, ok: await m.run(), time: clock.now() }
}
const silent = (): Agent => { const never = () => new Promise<never>(() => {}); return { claim: never, answer: never, estimate: never, pickTarget: never, guess: never, cancel() {} } }

describe('map', () => {
  it('is one connected sea and homes are apart', () => {
    const seen = new Set([0]); for (const i of seen) NEXT[i].forEach(n => seen.add(n))
    expect(seen.size).toBe(33); expect(ISLANDS.length).toBe(33)
    for (const h of Object.values(HOMES)) for (const a of h) for (const b of h) if (a !== b) expect(NEXT[a]).not.toContain(b)
    expect(NEXT.every(n => n.length >= 2)).toBe(true)
  })
})
describe('questions', () => {
  it('are complete and unique', () => {
    const ids = [...BANK.mcq, ...BANK.est].map(q => q.id); expect(new Set(ids).size).toBe(ids.length)
    const texts = [...BANK.mcq, ...BANK.est].map(q => q.text); expect(new Set(texts).size).toBe(texts.length)
    BANK.mcq.forEach(q => expect(new Set([q.right, ...q.wrong]).size, q.text).toBe(4))
    expect(BANK.mcq.length).toBe(869); expect(BANK.est.length).toBe(265)
  })
})
describe('match', () => {
  it.each([2, 3, 4])('finishes many games with %i players', async n => {
    for (let s = 1; s <= 25; s++) { const { m, ok } = await play(n, s * n); expect(ok).toBe(true); expect(m.state.phase.k).toBe('end'); expect(m.state.islands.every(i => i.owner !== null)).toBe(true) }
  })
  it('finishes when a player never answers', async () => {
    const { m, ok } = await play(3, 5, undefined, silent); expect(ok).toBe(true); expect(m.state.players[0].correct).toBe(0)
  })
  it('a stronger bot wins more often', async () => {
    let hard = 0; for (let s = 1; s <= 60; s++) { const { m } = await play(3, s, ['easy', 'easy', 'hard']); if (m.ranking()[0] === 2) hard++ }
    expect(hard).toBeGreaterThan(30)
  })
  it('stops cleanly', async () => {
    const clock = virtual(), rng = seeded(1)
    const m = new Match([0, 1, 2].map(i => ({ name: '', captain: i, bot: true, agent: bot('easy', rng, clock) })), BANK, rng, clock)
    const r = m.run(); await clock.sleep(30000); m.stop(); expect(await r).toBe(false)
  })
  it('match length report', async () => {
    let t = 0; for (let s = 1; s <= 30; s++) { const r = await play(3, s, ['medium', 'medium', 'medium']); t += r.time; }
    process.stderr.write(`avg minutes ${(t / 30 / 60000).toFixed(1)}\n`)
  })
  it('sells a little oil in the war, the same limit for everybody, never to the computer', async () => {
    let sold = 0
    for (let k = 1; k <= 12; k++) {
      const clock = virtual(), rng = seeded(k), human = bot('easy', rng, clock)
      const m: Match = new Match([0, 1, 2].map(i => ({ name: `${i}`, captain: i, bot: i > 0, agent: i ? bot('easy', rng, clock) : human })), BANK, rng, clock, () => {
        const ph = m.state.phase, x = m.state.players[0]; if (ph.k !== 'target') { if (m.state.stage === 'deal') expect(m.canRefill(0)).toBe(false); return }
        expect(m.refill(1)).toBe(false); if (ph.player !== 0 || x.oil >= 3) return
        const was = x.oil, can = m.canRefill(0); if (can) { expect(m.refill(0)).toBe(true); expect(x.oil).toBe(Math.min(CONFIG.maxOil, was + CONFIG.buyOil)); sold++ } else expect(m.refill(0)).toBe(false); expect(x.buys ?? 0).toBeLessThanOrEqual(CONFIG.buyMax)
      })
      expect(await m.run()).toBe(true)
    }
    expect(sold).toBeGreaterThan(0)
  })
  it('opens every home in the last round only', async () => {
    let far = 0
    for (let k = 1; k <= 30; k++) {
      const clock = virtual(), rng = seeded(k)
      const m: Match = new Match([0, 1, 2].map(i => ({ name: `${i}`, captain: i, bot: true, agent: bot('medium', rng, clock) })), BANK, rng, clock, () => {
        const ph = m.state.phase; if (ph.k !== 'target') return
        const near = (id: number) => NEXT[id].some(n => m.state.islands[n].owner === ph.player), last = m.state.night === CONFIG.nights - 1
        if (last) m.state.players.forEach(p => { if (p.id !== ph.player && !p.out) expect(ph.options).toContain(m.homes[p.id]) })
        ph.options.forEach(id => { expect(m.state.islands[id].owner).not.toBe(ph.player); if (!near(id)) { far++; expect(last).toBe(true); expect(m.kind(id)).toBe('home') } })
      })
      await m.run()
    }
    expect(far).toBeGreaterThan(0)
  })
  it('a fallen home gives everything to the attacker', async () => {
    let falls = 0, hits = 0, held = 0, matches = 0
    for (let s = 1; s <= 80; s++) {
      const clock = virtual(), rng = seeded(s), had: Record<number, number[]> = {}
      const m: Match = new Match([0, 1, 2].map(i => ({ name: `${i}`, captain: i, bot: true, agent: bot('medium', rng, clock) })), BANK, rng, clock, () => {
        const ph = m.state.phase
        if (ph.k === 'mcq' && ph.walls !== undefined && !ph.replies) { had[ph.players[1]] = m.owned(ph.players[1]); expect(ph.walls).toBe(m.state.players[ph.players[1]].walls); expect(ph.walls).toBeGreaterThan(0) }
        if (ph.k === 'news' && ph.key === 'homeHit') hits++
        if (ph.k === 'news' && ph.key === 'siegeHeld') held++
        if (ph.k === 'news' && ph.key === 'conquered') { falls++; expect(m.owned(ph.other!)).toEqual([]); had[ph.other!].forEach(i => expect(m.state.islands[i].owner).toBe(ph.player)) }
        if (ph.k === 'target') expect(m.state.players[ph.player].out).toBe(false)
      })
      expect(await m.run()).toBe(true); matches++
    }
    process.stderr.write(`homes fallen ${falls}, parts broken ${hits}, attacks stopped ${held}, matches ${matches}\n`)
    expect(falls).toBeGreaterThan(0)
  })
})
