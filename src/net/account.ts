// The player's account: name, captain, rank and oil, kept on the server so they follow him to every phone.
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { get, increment, limitToLast, orderByChild, query, ref, serverTimestamp, update } from 'firebase/database'
import { live } from '../live'
import { clean } from '../ui/text'
import { WEEK, addTally, cleanGift, dayOil, streak, taskOil, taskState, today, type Tally } from '../daily'
import { levelGift } from '../levels'
import { DAYS, LIFE, MAX_LIFE, MAX_SUM, ROAD, SERIES, addMatch, daysReady, roadReady, stateOf, type GoalKey, type Life, type Series } from '../goals'
import { known, tidy } from '../shop'
import { safePic } from '../ui/pic'
import { account, db, line, soon, withGoogle } from './fire'

/** A gift from the owner, waiting to be seen. Its oil and item are already in the account. */
export interface Note { id: string; n: number; msg: string; item?: string; at: number }
export interface Profile { name: string; captain: number; oil: number; xp: number; games: number; wins: number; at: number; gift?: number; look: string; own: string[]; pic?: string; notes: Note[]; born?: string; bday?: number
  /** Day of the gift row, today's counts, and the day each task was paid. */
  day?: number; prog?: string; task: number[]
  /** Own invitation code, the code this player came with, and how many friends came. */
  ref?: string; from?: string; pals: number; palIds: string[]; used: string[]
  /** All scores added up, steps of the score road collected, lifetime counters, and achievement levels collected. */
  user?: string; cc?: string; ccAt: number
  /** Best match, best match with the whole world, wins in a row (now and best), days in a row (now, last day, best, prizes taken). */
  /** Day of the last daily challenge that was paid. */
  quiz: number
  best: number; bestw: number; run: number; runTop: number; days: number; dayAt: number; daysTop: number; dayGot: number
  sum: number; road: number; life: Life; ach: Partial<Record<Series['k'], number>> }
export interface Change { oil?: number; xp?: number; games?: number; wins?: number; add?: Tally; day?: number; sum?: number; life?: Life }
export interface GiftCode { code: string; n: number; item?: string; msg?: string; until: number; max: number; used: number }
export const MAX_GAIN = 400
const whole = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0)
const here = () => { const u = account().currentUser; if (!u || u.isAnonymous) throw new Error('signed out'); return u }
const mine = () => ref(db, `users/${here().uid}`)
const notes = (v: unknown): Note[] => (typeof v !== 'object' || !v ? [] : Object.entries(v as Record<string, Partial<Note>>).map(([id, x]) => ({ id, n: whole(x?.n), msg: clean(String(x?.msg ?? '')).slice(0, 120), item: known(String(x?.item)) ? String(x.item) : undefined, at: whole(x?.at) })).sort((a, b) => a.at - b.at))
const keys = (v: unknown) => Object.keys(typeof v === 'object' && v ? v : {})
const nums = (v: unknown, list: readonly string[]) => Object.fromEntries(list.map(k => [k, whole((v as Record<string, unknown> | undefined)?.[k])]))
const str = (v: unknown, r: RegExp) => (typeof v === 'string' && r.test(v) ? v : undefined)
const read = (v: Partial<Profile> & { note?: unknown; pal?: unknown }): Profile => ({ user: str(v.user, /^[a-z][a-z0-9_]{2,14}$/), cc: str(v.cc, /^[A-Z]{2}$/), ccAt: whole(v.ccAt), quiz: whole(v.quiz), best: whole(v.best), bestw: whole(v.bestw), run: whole(v.run), runTop: whole(v.runTop), days: whole(v.days), dayAt: whole(v.dayAt), daysTop: whole(v.daysTop), dayGot: Math.min(DAYS.length, whole(v.dayGot)), sum: whole(v.sum), road: Math.min(ROAD.length, whole(v.road)), life: nums(v.life, LIFE), ach: nums(v.ach, SERIES.map(s => s.k)), day: whole(v.day), prog: str(v.prog, /^\d+:[\d,]+$/), task: [0, 1, 2, 3].map(i => whole((v.task as Record<number, unknown> | undefined)?.[i])), ref: str(v.ref, /^[A-Z0-9]{6}$/), from: str(v.from, /^[A-Z0-9]{6}$/), palIds: keys(v.pal), pals: keys(v.pal).length, used: keys(v.used), notes: notes(v.note), born: typeof v.born === 'string' && /^\d\d-\d\d$/.test(v.born) ? v.born : undefined, bday: v.bday, name: String(v.name ?? ''), captain: whole(v.captain) % 8, oil: whole(v.oil), xp: whole(v.xp), games: whole(v.games), wins: whole(v.wins), at: whole(v.at), gift: v.gift, look: tidy(v.look), pic: safePic(v.pic), own: Object.keys(typeof v.own === 'object' && v.own ? v.own : {}).filter(known) })

/** The owner may close an account for some days or for ever (until = 0). */
export interface Ban { until: number; why: string }
const closed = async (id: string): Promise<Ban | null> => { const v = (await get(ref(db, `ban/${id}`))).val() as Partial<Ban> | null; return v && (v.until === 0 || whole(v.until) > Date.now()) ? { until: whole(v.until), why: clean(String(v.why ?? '')) } : null }
export const banned = () => line(() => closed(here().uid))
/** Reads the account, and makes it on the first visit. */
async function open(first: Change & { name: string; captain: number }): Promise<Profile> {
  const u = here()
  return line(async () => {
    const no = await closed(u.uid); if (no) throw Object.assign(new Error('banned'), { ban: no })
    const s = await get(mine()); if (s.exists()) return read(s.val())
    const games = Math.min(300, whole(first.games)), name = clean(first.name || u.displayName || '').slice(0, 14).trim() || `قبطان ${100 + Math.floor(Math.random() * 900)}`
    const p = { name, captain: first.captain, oil: live().rules.welcome, xp: Math.min(3000, whole(first.xp)), games, wins: Math.min(games, whole(first.wins)) }
    await update(mine(), { ...p, at: serverTimestamp() }); return { ...p, at: Date.now(), look: '', own: [], notes: [], task: [0, 0, 0, 0], pals: 0, palIds: [], used: [], ccAt: 0, quiz: 0, best: 0, bestw: 0, run: 0, runTop: 0, days: 0, dayAt: 0, daysTop: 0, dayGot: 0, sum: 0, road: 0, life: {}, ach: {} }
  })
}
type First = Parameters<typeof open>[0]
/** The account on this phone, or null when nobody is signed in. `ready` also prepares Google's window. */
export async function current(first: First, ready = false): Promise<Profile | null> { const a = account(ready); await soon(a.authStateReady(), 60000); return a.currentUser && !a.currentUser.isAnonymous ? open(first) : null }
export async function google(first: First) { await withGoogle(); return open(first) }
export async function email(first: First, mail: string, pass: string, make: boolean) { await (make ? createUserWithEmailAndPassword : signInWithEmailAndPassword)(account(true), mail, pass); return open(first) }
export const reset = (mail: string) => sendPasswordResetEmail(account(true), mail)
export const leave = () => signOut(account())
export const who = () => { const u = account().currentUser; return u ? { mail: u.email ?? '', password: u.providerData.some(p => p.providerId === 'password') } : null }

export const rename = (name: string, captain: number) => line(async () => { await update(mine(), { name: clean(name).slice(0, 14).trim(), captain, at: serverTimestamp() }); return read((await get(mine())).val()) })
/** Puts oil on the table. It must be saved before the match starts. */
export const pay = (n: number) => line(async () => { const p = read((await get(mine())).val()); if (p.oil < n) throw new Error('poor'); await update(mine(), { oil: increment(-n), at: serverTimestamp() }); return { ...p, oil: p.oil - n } })
/** Today's gift. The server checks that 20 hours passed, and that the row was not broken. */
export const gift = () => line(async () => {
  const p = read((await get(mine())).val()), d = streak(p).next, n = dayOil(d), badge = d === 7 && !p.own.includes(WEEK)
  await update(mine(), { oil: increment(n), gift: serverTimestamp(), day: d, at: serverTimestamp(), ...(badge ? { [`own/${WEEK}`]: true } : {}) }); return { ...p, oil: p.oil + n, gift: Date.now(), day: d, own: badge ? [...p.own, WEEK] : p.own }
})
/** Pays finished tasks. Each one can be paid once a day. */
export const claimTasks = (slots: number[]) => line(async () => {
  const p = read((await get(mine())).val()), day = today(), ok = taskState(p, day).slots.filter(i => slots.includes(i)); if (!ok.length) return p
  const n = ok.reduce((a, i) => a + taskOil(i), 0), task = p.task.map((x, i) => (ok.includes(i) ? day : x))
  await update(mine(), { oil: increment(n), at: serverTimestamp(), ...Object.fromEntries(ok.map(i => [`task/${i}`, day])) }); return { ...p, oil: p.oil + n, task }
})
/** Pays one reached goal: the next step of the score road, or the next level of a series. The server checks the counters. */
export const claimGoal = (k: GoalKey) => line(async () => {
  const p = read((await get(mine())).val()), s = SERIES.find(x => x.k === k), x = s && stateOf(p, s), day = k === 'days'; if (x ? !x.ready : day ? !daysReady(p) : !roadReady(p)) return p
  const [n, item] = x ? [x.oil, x.item] : day ? [DAYS[p.dayGot][1], DAYS[p.dayGot][2]] : [ROAD[p.road][1], ROAD[p.road][2]], own = item && !p.own.includes(item) ? [...p.own, item] : p.own
  await update(mine(), { ...(x ? { [`ach/${k}`]: x.level + 1, goal: k } : day ? { dayGot: p.dayGot + 1 } : { road: p.road + 1 }), oil: increment(n), at: serverTimestamp(), ...(own !== p.own ? { [`own/${item}`]: true } : {}) })
  return { ...p, oil: p.oil + n, own, ...(x ? { ach: { ...p.ach, [k]: x.level + 1 } } : day ? { dayGot: p.dayGot + 1 } : { road: p.road + 1 }) }
})
/** Pays the challenge of the day. The server lets each account take it once a day. */
export const payQuiz = (day: number, n: number) => line(async () => { const p = read((await get(mine())).val()); if (p.quiz >= day) return p; await update(mine(), { oil: increment(n), quiz: day, at: serverTimestamp() }); return { ...p, oil: p.oil + n, quiz: day } })
/** Counts today in the row of days. Does nothing the second time on one day. */
export const touch = () => line(async () => {
  const p = read((await get(mine())).val()), D = today(); if (p.dayAt >= D) return p
  const days = p.dayAt === D - 1 ? p.days + 1 : 1, daysTop = Math.max(p.daysTop, days)
  await update(mine(), { days, dayAt: D, daysTop, at: serverTimestamp() }); return { ...p, days, dayAt: D, daysTop }
})
export const again = () => line(async () => read((await get(mine())).val()))
/** A gift code. The server gives it once to each account, until its last day or its last use. */
export const redeem = (raw: string) => line(async (): Promise<{ bad: string } | { p: Profile; n: number; item?: string; msg?: string }> => {
  const code = cleanGift(raw), u = here(), s = await get(ref(db, `codes/${code}`)); if (!s.exists()) return { bad: 'codeBad' }
  const c = s.val() as Partial<GiftCode>, p = read((await get(mine())).val()), n = whole(c.n), item = c.item && known(c.item) && !p.own.includes(c.item) ? c.item : undefined
  if (p.used.includes(code)) return { bad: 'codeUsed' }
  if (whole(c.until) < Date.now() || (whole(c.max) > 0 && whole(c.used) >= whole(c.max))) return { bad: 'codeOld' }
  const me = `users/${u.uid}`
  await update(ref(db), { [`${me}/oil`]: increment(n), [`${me}/redeem`]: code, [`${me}/used/${code}`]: true, [`${me}/at`]: serverTimestamp(), [`codes/${code}/used`]: increment(1), ...(item ? { [`${me}/own/${item}`]: true } : {}) })
  return { p: { ...p, oil: p.oil + n, used: [...p.used, code], own: item ? [...p.own, item] : p.own }, n, item, msg: c.msg ? clean(c.msg).slice(0, 120) : undefined }
})
/** Makes this player's invitation code, once. */
export const myRef = () => line(async () => {
  const u = here(), p = read((await get(mine())).val()); if (p.ref) return p
  const code = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('')
  await update(ref(db), { [`users/${u.uid}/ref`]: code, [`users/${u.uid}/at`]: serverTimestamp(), [`refs/${code}/u`]: u.uid }); return { ...p, ref: code }
})
/** A new player who came with a friend's link gets his gift after his first match, and the friend is told. */
export const joined = (code: string) => line(async () => {
  const u = here(), p = read((await get(mine())).val()), n = live().rules.pal; if (p.from || p.ref === code || !p.games) return null
  await update(ref(db), { [`users/${u.uid}/from`]: code, [`users/${u.uid}/oil`]: increment(n), [`users/${u.uid}/at`]: serverTimestamp(), [`refs/${code}/by/${u.uid}`]: p.name }); return { ...p, from: code, oil: p.oil + n }
})
/** Friends who came with my link and played: each one pays once. */
export const newPals = () => line(async () => {
  let p = read((await get(mine())).val()); const names: string[] = [], n = live().rules.pal; if (!p.ref) return { p, names, n }
  const by = ((await get(ref(db, `refs/${p.ref}`))).val() as { by?: Record<string, unknown> } | null)?.by ?? {}
  for (const [id, name] of Object.entries(by).filter(([id]) => !p.palIds.includes(id)).slice(0, 10)) {
    await update(mine(), { [`pal/${id}`]: true, palNow: id, oil: increment(n), at: serverTimestamp() }); p = { ...p, oil: p.oil + n, palIds: [...p.palIds, id], pals: p.pals + 1 }; names.push(clean(String(name)).slice(0, 14))
  }
  return { p, names, n }
})

/** The birthday gift, once a year. */
export const birthday = () => line(async () => { const p = read((await get(mine())).val()), oil = p.oil + live().rules.birth; await update(mine(), { oil: increment(live().rules.birth), bday: serverTimestamp(), at: serverTimestamp() }); return { ...p, oil, bday: Date.now() } })
export const setBorn = (born: string | null) => line(async () => { await update(mine(), { born, at: serverTimestamp() }); return read((await get(mine())).val()) })
/** The player saw the gift, so its card is not needed any more. */
export const seen = (id: string) => line(() => update(mine(), { [`note/${id}`]: null, at: serverTimestamp() }))

/** Buys one item and puts it on. The rules take the write only when the balance goes down by the full price. */
export const buy = (id: string, cost: number, look?: string) => line(async () => {
  const p = read((await get(mine())).val()); if (p.own.includes(id)) return p; if (p.oil < cost) throw new Error('poor')
  const oil = p.oil - cost, l = look === undefined ? p.look : tidy(look)
  await update(mine(), { oil: increment(-cost), buy: id, [`own/${id}`]: true, look: l, at: serverTimestamp() }); return { ...p, oil, look: l, own: [...p.own, id] }
})
/** The photo is already small. `null` takes it away. */
export const photo = (pic: string | null) => line(async () => { if (pic !== null && !safePic(pic)) throw new Error('photo'); await update(mine(), { pic, at: serverTimestamp() }); return read((await get(mine())).val()) })
export const wear = (look: string) => line(async () => { const p = read((await get(mine())).val()), l = tidy(look); await update(mine(), { look: l, at: serverTimestamp() }); return { ...p, look: l } })

// Results wait here until the server has taken them, so a lost line never loses a match.
const box = () => `cok-results:${here().uid}`
const waiting = (): (Change & { tries?: number })[] => { try { const v = JSON.parse(localStorage.getItem(box()) ?? '[]'); return Array.isArray(v) ? v : [] } catch { return [] } }
const store = (v: Change[]) => { try { localStorage.setItem(box(), JSON.stringify(v.slice(-10))) } catch { /* private mode */ } }
export function result(c: Change) { store([...waiting(), { oil: Math.min(MAX_GAIN, whole(c.oil)), xp: Math.min(200, whole(c.xp)), games: c.games ? 1 : 0, wins: c.wins ? 1 : 0, add: c.add, day: today(), sum: Math.min(MAX_SUM, whole(c.sum)), life: Object.fromEntries(LIFE.filter(k => whole(c.life?.[k])).map(k => [k, Math.min(MAX_LIFE, whole(c.life![k]))])) }]); return deliver() }
let busy: Promise<Profile | null> | null = null
export const deliver = () => (busy ??= send().finally(() => { busy = null }))
async function send(): Promise<Profile | null> {
  let last: Profile | null = null
  for (let c = waiting()[0]; c; c = waiting()[0]) {
    try {
      last = await line(async () => {
        const p = read((await get(mine())).val()), xp = p.xp + (c.xp ?? 0), n = { oil: p.oil + Math.min(MAX_GAIN, (c.oil ?? 0) + levelGift(p.xp, xp)), xp, games: p.games + (c.games ?? 0), wins: p.wins + (c.wins ?? 0), ...(c.add && c.day === today() ? { prog: addTally(p.prog, c.add, c.day) } : {}) }
        const g = addMatch(p, c), life = Object.fromEntries(LIFE.filter(k => c.life?.[k]).map(k => [`life/${k}`, g.life[k]]))
        const best = Math.max(p.best, c.sum ?? 0), bestw = c.life?.world ? Math.max(p.bestw, c.sum ?? 0) : p.bestw, run = c.games ? (c.wins ? p.run + 1 : 0) : p.run, more = { best, bestw, run, runTop: Math.max(p.runTop, run) }
        await update(mine(), { ...n, ...life, ...more, ...(c.sum ? { sum: g.sum } : {}), oil: increment(n.oil - p.oil), at: serverTimestamp() }); return { ...g, ...n, ...more }
      })
      store(waiting().slice(1))
    } catch (e) {
      // The server takes one result a minute at most. A result that is refused again and again is dropped.
      const tries = (c.tries ?? 0) + (String((e as { code?: string }).code).includes('PERMISSION') ? 1 : 0), rest = waiting().slice(1)
      store(tries >= 8 ? rest : [{ ...c, tries } as Change, ...rest]); break
    }
  }
  return last
}

// ---- For the owner's panel ----
export interface Row extends Profile { id: string }
export const players = () => line(async () => { const s = await get(query(ref(db, 'users'), orderByChild('at'), limitToLast(200))), out: Row[] = []; s.forEach(c => { out.push({ id: c.key!, ...read(c.val()) }) }); return out.reverse() })
export const setOil = (id: string, oil: number) => line(() => update(ref(db, `users/${id}`), { oil: Math.min(1000000, whole(oil)) }))
export const dropPhoto = (id: string) => line(() => update(ref(db, `users/${id}`), { pic: null }))
/** A gift for one player or many, in one write: the server adds the oil itself, so nothing the player earns meanwhile is lost. */
export const sendGift = (ids: string[], g: { n: number; msg: string; item?: string }) => line(() => {
  const key = Date.now().toString(36), msg = clean(g.msg).slice(0, 120), w: Record<string, unknown> = {}
  for (const id of ids) { w[`${id}/note/${key}`] = { n: whole(g.n), msg, at: serverTimestamp(), ...(g.item ? { item: g.item } : {}) }; if (g.n) w[`${id}/oil`] = increment(whole(g.n)); if (g.item) w[`${id}/own/${g.item}`] = true }
  return update(ref(db, 'users'), w)
})
export const codes = () => line(async () => { const s = await get(ref(db, 'codes')), out: GiftCode[] = []; s.forEach(c => { const v = c.val() as Partial<GiftCode>; out.push({ code: c.key!, n: whole(v.n), item: v.item, msg: v.msg, until: whole(v.until), max: whole(v.max), used: whole(v.used) }) }); return out.sort((a, b) => b.until - a.until) })
export const setCode = (c: Omit<GiftCode, 'used'>) => line(() => update(ref(db, `codes/${c.code}`), { n: whole(c.n), until: whole(c.until), max: whole(c.max), used: 0, item: c.item ?? null, msg: clean(c.msg ?? '').slice(0, 120) || null }))
export const dropCode = (code: string) => line(() => update(ref(db, 'codes'), { [code]: null }))
