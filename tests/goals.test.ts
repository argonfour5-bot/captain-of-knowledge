import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { DAYS, ROAD, SERIES, TIERS, addMatch, collected, reached, roadReady, stateOf, waitingGoals, type Goals } from '../src/goals'
import { EARNED, known } from '../src/shop'
import { KEYS } from '../src/i18n/ar'
const none: Goals = { daysTop: 0, dayGot: 0, games: 0, wins: 0, sum: 0, road: 0, life: {}, ach: {} }
describe('goals', () => {
  it('only get harder, and every prize exists', () => {
    for (const s of SERIES) { expect(s.at.every((x, i) => !i || x > s.at[i - 1])).toBe(true); expect(s.from + s.at.length).toBeLessThanOrEqual(TIERS.length); expect(KEYS).toContain(`g_${s.k}`) }
    expect(ROAD.every((r, i) => !i || r[0] > ROAD[i - 1][0])).toBe(true)
    const items = [...DAYS.map(d => d[2]), ...ROAD.map(r => r[2]), ...SERIES.map(s => s.item?.[1])].filter(Boolean) as string[]
    expect(items.every(known)).toBe(true); expect([...items, 's_week'].sort()).toEqual([...EARNED].sort()); items.forEach(i => expect(KEYS).toContain(`i_${i}`))
  })
  it('are the same numbers as in the database rules', () => {
    const u = JSON.parse(readFileSync('database.rules.json', 'utf8')).rules.users.$uid
    ROAD.forEach(([at, oil], i) => { expect(u.road['.validate']).toContain(`=== ${i + 1} ? ${at} :`); expect(u.oil['.validate']).toContain(`=== ${i + 1} ? ${oil} :`) })
    DAYS.forEach(([at, oil], i) => { expect(u.dayGot['.validate']).toContain(`=== ${i + 1} ? ${at} :`); expect(u.oil['.validate']).toContain(`dayGot').val() === ${i + 1} ? ${oil} :`) })
    SERIES.forEach(s => s.at.forEach((x, i) => expect(u.ach[s.k]['.validate']).toContain(`=== ${i + 1} ? ${x} :`)))
  })
  it('open one after the other', () => {
    const a = addMatch({ ...none, sum: 4000 }, { games: 1, wins: 1, sum: 3000, life: { right: 25, world: 1 } }); expect(reached({ ...none, sum: 4000 }, a).map(x => x.k)).toEqual(['sum', 'wins', 'right', 'world'])
    expect(roadReady(a)).toBe(true); expect(waitingGoals(a)).toBe(4)
    const b = { ...a, road: 1, ach: { wins: 1, right: 1, world: 1 } }; expect(waitingGoals(b)).toBe(0); expect(collected(b)).toBe(3); expect(stateOf(b, SERIES[1]).need).toBe(10)
  })
})
