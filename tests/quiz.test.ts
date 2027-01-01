import { describe, expect, it } from 'vitest'
import { bot } from '../src/engine/bots'
import { CONFIG } from '../src/engine/config'
import { Match } from '../src/engine/match'
import { seeded } from '../src/engine/rng'
import type { Clock } from '../src/engine/types'
import { RULES, applyRules, bank, live, normalize, quickRules, setLive } from '../src/live'
import { quizDay, quizNo, quizOf, quizOil, quizPoints, quizSum } from '../src/quiz'
const virtual = (): Clock => { let t = 0; const q: { at: number; go: () => void }[] = []; let on = false; const pump = () => setImmediate(() => { q.sort((a, b) => a.at - b.at); const n = q.shift(); if (!n) { on = false; return } t = Math.max(t, n.at); n.go(); pump() }); return { now: () => t, sleep: ms => new Promise<void>(go => { q.push({ at: t + ms, go }); if (!on) { on = true; pump() } }) } }
const D = quizDay(Date.UTC(2026, 11, 28, 5))
describe('the challenge of the day', () => {
  it('is the same for everybody, new every day, and goes from easy to hard', () => {
    expect(quizNo(D)).toBe(1); expect(quizDay(Date.UTC(2026, 11, 28, 23, 59))).toBe(D); expect(quizDay(Date.UTC(2026, 11, 29))).toBe(D + 1)
    expect(quizOf(D)).toEqual(quizOf(D)); const seen = new Set<string>()
    for (let i = 0; i < 25; i++) { const l = quizOf(D + i); expect(l.length).toBe(10); l.forEach(({ q, options }, k) => { expect(seen.has(q.id)).toBe(false); seen.add(q.id); expect(options.length).toBe(4); expect(options).toContain(q.right); expect(q.diff <= 1).toBe(k < 4); expect(q.diff >= 3).toBe(k > 6) }) }
  })
  it('follows the owner: a hidden question or topic never comes', () => {
    const id = quizOf(D)[0].q.id; setLive({ hidden: [id], cats: { sport: false } })
    for (let i = 0; i < 30; i++) { const l = quizOf(D + i); expect(new Set(l.map(x => x.q.id)).size).toBe(10); expect(l.every(x => x.q.id !== id && x.q.cat !== 'sport')).toBe(true) }
    setLive({})
  })
  it('counts points and oil, never more than the server allows', () => {
    expect([quizPoints(true, 15000), quizPoints(true, 0), quizPoints(false, 9000), quizPoints(true, 99999)]).toEqual([150, 100, 0, 150]); expect(quizSum({ day: D, got: [150, 0, 100] })).toEqual({ right: 2, points: 250 })
    expect([quizOil(0), quizOil(7), quizOil(10)]).toEqual([0, 21, 50]); setLive({ rules: { quiz: RULES.quiz[2] } }); expect(quizOil(10)).toBeLessThanOrEqual(120); setLive({ rules: { quiz: 0 } }); expect(quizOil(10)).toBe(0); setLive({})
  })
})
describe('the quick match', () => {
  it('survives the trip to the other phones, ends properly and takes 3 to 5 minutes', async () => {
    const r = quickRules(live().rules); expect(normalize({ rules: r }).rules).toEqual(r); applyRules(r); expect(CONFIG.nights).toBe(2)
    let sum = 0, most = 0
    for (let s = 1; s <= 40; s++) { const c = virtual(), g = seeded(s * 17), m = new Match([0, 1, 2].map(i => ({ name: `${i}`, captain: i, bot: true, agent: bot('medium', g, c) })), bank([], 'easy'), g, c); expect(await m.run()).toBe(true); expect(m.state.islands.every(x => x.owner !== null)).toBe(true); sum += c.now(); most = Math.max(most, c.now()) }
    applyRules(); console.log('quick minutes', (sum / 40 / 60000).toFixed(1), (most / 60000).toFixed(1)); expect(sum / 40 / 60000).toBeLessThan(5); expect(CONFIG.nights).toBe(4)
  }, 60000)
})
