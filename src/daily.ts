// Daily gifts and daily tasks: what they are and what they give. Screens and the account read the same rules here.
import { live } from './live'
import { ar, type Key } from './i18n/ar'
import { COUNTS, threeOf, type Task, type Tally } from './tasks'
export type { Tally } from './tasks'

/** Today's number, by the player's own clock. */
export const today = (at = Date.now()) => Math.floor((at - new Date(at).getTimezoneOffset() * 60000) / 86400000)
const GAP = 72000000, LOST = 172800000 // a gift every 20 hours, and the row starts again after 48
const STEPS = [1, 1.25, 1.5, 2, 2.5, 3, 5]
/** Given once, with the seventh gift in a row. It is never sold. */
export const WEEK = 's_week'
export const dayOil = (d: number) => Math.min(400, Math.round(live().rules.daily * STEPS[d - 1] / 5) * 5)
export function streak(p: { gift?: number; day?: number }, at = Date.now()) {
  const kept = !!p.gift && at - p.gift < LOST, had = kept ? p.day ?? 0 : 0
  return { ready: live().rules.daily > 0 && (!p.gift || at - p.gift > GAP), next: had >= 7 ? 1 : had + 1, had: had >= 7 && !!p.gift && at - p.gift > GAP ? 0 : had }
}

/** Three tasks a day, the same for every player. */
export const tasksOf = (day: number) => threeOf(day, live().tasks)
export function dayTally(prog: string | undefined, day: number): Required<Tally> {
  const [d, rest] = (prog ?? '').split(':'), v = +d === day ? (rest ?? '').split(',').map(Number) : []
  return Object.fromEntries(COUNTS.map((c, i) => [c, Number.isFinite(v[i]) ? Math.max(0, v[i]) : 0])) as Required<Tally>
}
export function addTally(prog: string | undefined, add: Tally, day: number) { const now = dayTally(prog, day); return `${day}:${COUNTS.map(c => Math.min(999, now[c] + (add[c] ?? 0))).join(',')}` }
/** Slot 3 is the extra for finishing all three. */
export const taskOil = (slot: number) => live().rules.task * (slot === 3 ? 2 : 1)
export function taskState(p: { prog?: string; task?: number[] }, day = today()) {
  const have = dayTally(p.prog, day), list = tasksOf(day).map((x, i) => ({ ...x, have: Math.min(x.n, have[x.k]), done: have[x.k] >= x.n, got: (p.task?.[i] ?? 0) >= day }))
  const all = list.every(x => x.done), slots = [...list.map((x, i) => (x.done && !x.got ? i : -1)), all && (p.task?.[3] ?? 0) < day ? 3 : -1].filter(i => i >= 0)
  return { list, all, allGot: (p.task?.[3] ?? 0) >= day, slots, done: list.filter(x => x.done).length }
}
/** One or two of a thing may have their own sentence. Points are kept in hundreds. */
export const taskText = (x: Task): [Key, { n: string }] => [(`q${x.n}_${x.k}` in ar ? `q${x.n}_${x.k}` : `q_${x.k}`) as Key, { n: (x.k === 'pts' ? x.n * 100 : x.n).toLocaleString('en') }]

/** Codes and invitations arrive in the link: #G-CODE is a gift, #I-CODE a friend's invitation. */
export const cleanGift = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16)
const BOX = { G: 'cok-gift', I: 'cok-from' } as const
export function readLink() {
  try { const m = /^#([GI])-([A-Za-z0-9]{3,16})$/.exec(location.hash); if (!m) return; localStorage.setItem(BOX[m[1] as 'G' | 'I'], cleanGift(m[2])); history.replaceState(null, '', location.pathname + location.search) } catch { /* private mode */ }
}
export const kept = (k: 'G' | 'I') => { try { return cleanGift(localStorage.getItem(BOX[k]) ?? '') } catch { return '' } }
export const drop = (k: 'G' | 'I') => { try { localStorage.removeItem(BOX[k]) } catch { /* private mode */ } }
