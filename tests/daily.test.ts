import { describe, expect, it } from 'vitest'
import { addTally, cleanGift, dayOil, dayTally, streak, taskState, tasksOf } from '../src/daily'
import { HARD, bank, skipped, topics } from '../src/live'
import { KEYS } from '../src/i18n/ar'
const H = 3600000, now = Date.UTC(2026, 11, 26, 12)
describe('gift every day', () => {
  it('grows for seven days and then starts again', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(dayOil)).toEqual([20, 25, 30, 40, 50, 60, 100])
    expect(streak({}, now)).toMatchObject({ ready: true, next: 1, had: 0 })
    expect(streak({ gift: now - 5 * H, day: 3 }, now)).toMatchObject({ ready: false, had: 3 })
    expect(streak({ gift: now - 24 * H, day: 3 }, now)).toMatchObject({ ready: true, next: 4, had: 3 })
    expect(streak({ gift: now - 60 * H, day: 3 }, now)).toMatchObject({ ready: true, next: 1, had: 0 })
    expect(streak({ gift: now - 24 * H, day: 7 }, now)).toMatchObject({ ready: true, next: 1, had: 0 })
    expect(streak({ gift: now - 24 * H }, now)).toMatchObject({ ready: true, next: 1 })
  })
})
describe('tasks', () => {
  it('three different ones every day, each with a text', () => { for (let d = 20000; d < 20400; d++) { const x = tasksOf(d); expect(x.length).toBe(3); expect(new Set(x.map(q => q.k)).size).toBe(3); x.forEach(q => expect(KEYS).toContain(`q_${q.k}`)) } })
  it('counts one day only', () => {
    const a = addTally(undefined, { games: 1, right: 4 }, 100), b = addTally(a, { games: 1, right: 2 }, 100); expect(dayTally(b, 100)).toMatchObject({ games: 2, right: 6, wins: 0 }); expect(dayTally(b, 101).games).toBe(0); expect(b).toMatch(/^[0-9]+:[0-9,]+$/)
  })
  it('pays each task once, and the extra only after all three', () => {
    const d = 20813, prog = addTally(undefined, { games: 9, wins: 9, right: 99, took: 9, held: 9, hit: 9 }, d)
    expect(taskState({ prog, task: [0, 0, 0, 0] }, d).slots).toEqual([0, 1, 2, 3]); expect(taskState({ prog, task: [d, d, d, d] }, d).slots).toEqual([]); expect(taskState({ task: [d - 1, 0, 0, 0] }, d).slots).toEqual([])
  })
})
describe('codes', () => { it('are cleaned', () => { expect(cleanGift(' cap-tain 20<b>')).toBe('CAPTAIN20B') }) })
describe('question level', () => {
  it('easy asks only easy ones, and every level has enough, also with three topics', () => {
    const e = bank([], 'easy'); expect(Math.max(...[...e.mcq, ...e.est].map(q => q.diff))).toBe(1); expect(e.mcq.length).toBeGreaterThan(250); expect(e.est.length).toBeGreaterThan(50)
    const all = topics()
    for (const h of HARD) for (let i = 0; i < all.length; i++) { const keep = [0, 1, 2].map(n => all[(i + n) % all.length]), b = bank(skipped(all.filter(c => !keep.includes(c))), h); expect(b.mcq.length).toBeGreaterThanOrEqual(30); expect(b.est.length).toBeGreaterThanOrEqual(8) }
  })
})
