// Long goals: the score road, and achievements in series from easy to nearly impossible.
// The database rules carry the same numbers (see tests/goals.test.ts), so a prize cannot be taken before its goal is reached.
import type { Key } from './i18n/ar'

/** Counters that never go down. Games and wins are already in the account. */
export const LIFE = ['right', 'took', 'held', 'hit', 'rooms', 'broke', 'world', 'flaw', 'hardw', 'titan'] as const
export type LifeKey = (typeof LIFE)[number]
export type Life = Partial<Record<LifeKey, number>>
export const MAX_SUM = 10000, MAX_LIFE = 99

/** Oil by difficulty, from "easy" to "legend". */
export const TIERS = [20, 40, 80, 150, 300, 600]
export interface Series { k: LifeKey | 'games' | 'wins'; from: number; at: number[]; item?: [level: number, id: string] }
/** `from` is the difficulty of the first level. */
export const SERIES: Series[] = [
  { k: 'games', from: 0, at: [5, 25, 100, 250, 500, 1000] },
  { k: 'wins', from: 0, at: [1, 10, 50, 100, 250, 500] },
  { k: 'right', from: 0, at: [20, 100, 500, 1500, 4000, 10000] },
  { k: 'took', from: 0, at: [10, 50, 250, 750, 2000, 5000] },
  { k: 'held', from: 0, at: [5, 25, 100, 300, 1000, 2500] },
  { k: 'hit', from: 0, at: [10, 50, 200, 600, 1500, 4000] },
  { k: 'rooms', from: 0, at: [1, 10, 40, 100, 250] },
  { k: 'broke', from: 1, at: [1, 10, 40, 120, 300], item: [4, 's_break'] },
  { k: 'flaw', from: 1, at: [1, 10, 40, 120, 300], item: [3, 's_sage'] },
  { k: 'hardw', from: 2, at: [1, 10, 50, 150] },
  { k: 'world', from: 2, at: [1, 5, 20, 60], item: [1, 's_world'] },
  { k: 'titan', from: 4, at: [1, 10], item: [1, 's_lord'] },
]
export const COUNT = SERIES.reduce((n, s) => n + s.at.length, 0)

/** The score of every match is added up. Each step of the road gives oil, and some give a thing that is never sold. */
export const ROAD: [score: number, oil: number, item?: string][] = [
  [5000, 30], [15000, 50], [30000, 70], [50000, 100, 's_shot'], [75000, 120], [100000, 200, 's_laurel'], [150000, 200], [200000, 300, 's_galaxy'],
  [300000, 300], [400000, 400], [500000, 500, 's_sun'], [650000, 500], [800000, 600], [1000000, 1000, 's_legend'], [1500000, 1200], [2000000, 2000, 's_flame'],
]

/** Days in a row in the game. The longest row counts, so a broken row never takes a prize away. */
export const DAYS: [days: number, oil: number, item?: string][] = [[3, 30], [7, 70], [14, 150], [30, 400, 's_dance'], [60, 1500, 's_phoenix'], [100, 2500, 's_storm']]

export interface Goals { daysTop: number; dayGot: number; games: number; wins: number; sum: number; road: number; life: Life; ach: Partial<Record<Series['k'], number>> }
export const haveOf = (p: Goals, k: Series['k']) => (k === 'games' || k === 'wins' ? p[k] : p.life[k] ?? 0)
export interface State { s: Series; have: number; level: number; full: boolean; need: number; tier: number; oil: number; item?: string; ready: boolean }
/** Where a player stands in one series. `level` is how many were already collected. */
export function stateOf(p: Goals, s: Series): State {
  const level = Math.min(s.at.length, p.ach[s.k] ?? 0), full = level === s.at.length, i = full ? level - 1 : level, have = haveOf(p, s.k)
  return { s, have, level, full, need: s.at[i], tier: s.from + i, oil: TIERS[s.from + i], item: s.item?.[0] === i + 1 ? s.item[1] : undefined, ready: !full && have >= s.at[i] }
}
export const roadReady = (p: Goals) => p.road < ROAD.length && p.sum >= ROAD[p.road][0]
export const daysReady = (p: Goals) => p.dayGot < DAYS.length && p.daysTop >= DAYS[p.dayGot][0]
export const waitingGoals = (p: Goals) => (daysReady(p) ? 1 : 0) + SERIES.filter(s => stateOf(p, s).ready).length + (roadReady(p) ? 1 : 0)
export const collected = (p: Goals) => SERIES.reduce((n, s) => n + stateOf(p, s).level, 0)
/** What a finished match reached, to show on the last page. */
export function reached(a: Goals, b: Goals) {
  const out: { k: Series['k'] | 'sum'; n: number }[] = []
  for (const s of SERIES) { const n = s.at.filter(x => haveOf(a, s.k) < x && haveOf(b, s.k) >= x).pop(); if (n) out.push({ k: s.k, n }) }
  const step = ROAD.filter(([x]) => a.sum < x && b.sum >= x).pop(); if (step) out.unshift({ k: 'sum', n: step[0] })
  return out
}
export type GoalKey = Series['k'] | 'sum' | 'days'
export const whereFrom = (item: string): { k: GoalKey; n: number } | undefined => { const d = DAYS.find(x => x[2] === item); if (d) return { k: 'days', n: d[0] }; const r = ROAD.find(x => x[2] === item), s = SERIES.find(x => x.item?.[1] === item); return r ? { k: 'sum', n: r[0] } : s && { k: s.k, n: s.at[s.item![0] - 1] } }
export const goalText = (k: GoalKey) => `g_${k}` as Key
/** Adds one match to the totals. */
export const addMatch = <P extends Goals>(p: P, c: { games?: number; wins?: number; sum?: number; life?: Life }): P => ({ ...p, games: p.games + (c.games ?? 0), wins: p.wins + (c.wins ?? 0), sum: p.sum + (c.sum ?? 0), life: Object.fromEntries(LIFE.map(k => [k, (p.life[k] ?? 0) + (c.life?.[k] ?? 0)])) })
