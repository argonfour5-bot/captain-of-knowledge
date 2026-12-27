// The list of daily tasks. The owner picks three for a day; a day without a choice picks its own three.

/** What a match adds to the day. The order is the order in the saved line "day:1,0,7,...", so new ones go to the end. Points count in hundreds. */
export const COUNTS = ['games', 'wins', 'right', 'took', 'held', 'hit', 'rooms', 'pts', 'top2', 'broke', 'flaw', 'hardw', 'world'] as const
export type Count = (typeof COUNTS)[number]
export type Tally = Partial<Record<Count, number>>
export interface Task { id: string; k: Count; n: number; tier: 0 | 1 | 2 }
const make = (tier: 0 | 1 | 2, list: string) => list.split(' ').map((id): Task => { const m = /^([a-z]+2?)_(\d+)$/.exec(id)!; return { id, k: m[1] as Count, n: +m[2], tier } })
export const TASKS: Task[] = [
  ...make(0, 'games_1 games_2 right_5 right_8 took_2 took_3 hit_3 held_1 pts_30 top2_1 rooms_1'),
  ...make(1, 'games_3 right_12 took_4 took_5 hit_5 held_2 wins_1 pts_60 top2_2 broke_1 rooms_2'),
  ...make(2, 'games_5 right_20 took_8 hit_8 held_4 wins_2 wins_3 pts_100 broke_2 flaw_1 hardw_1 world_1'),
]
export const taskById = (id: string) => TASKS.find(x => x.id === id)
/** `off`: never picked by chance. `plan`: the three of one day, by its number. */
export interface TaskPlan { off: string[]; plan: Record<string, string[]> }
/** These need friends or a lot of luck, so chance leaves them out until the owner wants them. */
export const OFF = ['rooms_1', 'rooms_2', 'world_1']

const mix = (list: Task[], seed: number) => { let s = (seed * 2654435761) >>> 0; const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }; const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
/** One easy, one middle, one hard, never two of one kind. The same for every player, and all of a list come before one comes again. */
export function chance(day: number, off: string[]): Task[] {
  let pool = TASKS.filter(x => !off.includes(x.id)); if (new Set(pool.map(x => x.k)).size < 3) pool = TASKS.filter(x => !OFF.includes(x.id))
  const out: Task[] = []
  for (const tier of [0, 1, 2]) {
    const mine = pool.filter(x => x.tier === tier), list = mine.length ? [...mix(mine, Math.floor(day / mine.length) * 3 + tier)] : [], from = mine.length ? day % mine.length : 0
    const x = [...list.slice(from), ...list.slice(0, from), ...mix(pool, day)].find(q => !out.some(o => o.k === q.k)); if (x) out.push(x)
  }
  return out
}
/** The three tasks of a day: the owner's choice, or chance. */
export function threeOf(day: number, p: TaskPlan): Task[] {
  const own = [...new Set(p.plan[day] ?? [])].map(taskById).filter((x): x is Task => !!x)
  return own.length === 3 ? own : chance(day, p.off)
}
export function cleanPlan(v: unknown): TaskPlan {
  const r = (typeof v === 'object' && v ? v : {}) as Record<string, unknown>, ids = (x: unknown) => (Array.isArray(x) ? [...new Set(x)].filter((i): i is string => typeof i === 'string' && !!taskById(i)) : [])
  const plan = Object.entries((typeof r.plan === 'object' && r.plan ? r.plan : {}) as Record<string, unknown>).filter(([d]) => /^\d{5}$/.test(d)).map(([d, x]) => [d, ids(x)] as const).filter(([, x]) => x.length === 3).sort(([a], [b]) => +a - +b).slice(-14)
  return { off: Array.isArray(r.off) ? ids(r.off) : [...OFF], plan: Object.fromEntries(plan) }
}
