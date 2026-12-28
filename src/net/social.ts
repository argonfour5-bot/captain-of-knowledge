// People: public cards, friends, short messages, invitations, gifts and the top lists.
// Every rule here (who may write to whom, how often, how much) is checked again by database.rules.json.
import { get, increment, limitToFirst, limitToLast, onValue, orderByChild, orderByKey, push, query, ref, serverTimestamp, startAt, update } from 'firebase/database'
import { mask } from '../live'
import { known, price, tidy } from '../shop'
import { clean } from '../ui/text'
import type { Profile } from './account'
import { account, db, line, stay } from './fire'
import type { Ban } from './account'

export const BOARDS = ['sum', 'best', 'bestw', 'runTop', 'days'] as const
export type Board = (typeof BOARDS)[number]
export const TOP = 50
/** What other players see. There is no mail, no balance and no photo in it. */
export interface Card { id: string; user: string; name: string; captain: number; look: string; cc: string; xp: number; sum: number; best: number; bestw: number; world: number; run: number; runTop: number; days: number; at: number; on: string }
export interface Msg { id: string; mine: boolean; text: string; at: number }
export interface Present { id: string; from: string; n: number; item?: string; v: number; at: number }
export interface Box { asks: { id: string; text?: string; at: number }[]; chats: Record<string, { n: number; text: string; at: number }>; invites: { id: string; code: string; at: number }[]; presents: Present[] }
/** Somebody is here if his phone spoke in the last two minutes. */
export const isOn = (c: { at: number }) => Date.now() - c.at < 130000
export const USER = /^[a-z][a-z0-9_]{2,14}$/
export const cleanUser = (s: string) => s.toLowerCase().replace(/^@/, '').replace(/[^a-z0-9_]/g, '').slice(0, 15)
export const today = () => Math.floor(Date.now() / 86400000)

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0)
const obj = (v: unknown) => (typeof v === 'object' && v ? (v as Record<string, Record<string, unknown>>) : {})
const me = () => { const u = account().currentUser; if (!u || u.isAnonymous) throw new Error('signed out'); return u.uid }
const card = (id: string, v: Record<string, unknown>): Card => ({ id, user: cleanUser(String(v.user ?? '')), name: clean(String(v.name ?? '')).slice(0, 14), captain: num(v.captain) % 8, look: tidy(v.look), cc: /^[A-Z]{2}$/.test(String(v.cc)) ? String(v.cc) : '', xp: num(v.xp), sum: num(v.sum), best: num(v.best), bestw: num(v.bestw), world: num(v.world), run: num(v.run), runTop: num(v.runTop), days: num(v.days), at: num(v.at), on: v.on === 'play' ? 'play' : 'home' })
const pair = (id: string) => { const u = me(); return u < id ? [u, id] : [id, u] }

/** Takes a user name for ever, and the country. The server gives each name to one account only. */
export const claimUser = (user: string, cc: string) => line(async () => {
  const u = me(); if (!USER.test(user)) return 'bad'
  if ((await get(ref(db, `names/${user}`))).exists()) return 'taken'
  try { await update(ref(db), { [`names/${user}`]: u, [`users/${u}/user`]: user, [`users/${u}/cc`]: cc, [`users/${u}/ccAt`]: serverTimestamp(), [`users/${u}/at`]: serverTimestamp() }) } catch (e) { if ((await get(ref(db, `names/${user}`))).exists()) return 'taken'; throw e }
  return 'ok'
})
export const setCountry = (cc: string) => line(() => { const u = me(); return update(ref(db, `users/${u}`), { cc, ccAt: serverTimestamp(), at: serverTimestamp() }) })
const shown = (p: Profile) => ({ user: p.user!, name: p.name, captain: p.captain, look: p.look, cc: p.cc!, xp: p.xp, sum: p.sum, best: p.best, bestw: p.bestw, world: p.life.world ?? 0, run: p.run, runTop: p.runTop, days: p.days })
/** Copies the public part of the account to the card and to the list of the country. */
export const sync = (p: Profile, old?: string) => line(() => { const u = me(), v = shown(p); return update(ref(db), { [`pub/${u}`]: { ...v, at: serverTimestamp(), on: 'home' }, [`land/${v.cc}/${u}`]: v, ...(old && old !== v.cc ? { [`land/${old}/${u}`]: null } : {}) }) })

/** "I am here", and everything that waits for me, on one short line. */
export const beat = (on: 'home' | 'play') => line(async () => { const u = me(); await update(ref(db, `pub/${u}`), { at: serverTimestamp(), on }); return readBox((await get(ref(db, `box/${u}`))).val()) })
function readBox(raw: unknown): Box {
  const b = obj(raw), rows = (k: string) => Object.entries(obj(b[k]))
  return {
    asks: rows('r').filter(([, x]) => x?.no !== true).map(([id, x]) => ({ id, at: num(x.at), text: x.m ? mask(clean(String(x.m))) : undefined })).sort((p, q) => q.at - p.at),
    chats: Object.fromEntries(rows('c').map(([id, x]) => [id, { n: num(x.n), at: num(x.at), text: String(x.t ?? '') }])),
    invites: rows('i').map(([id, x]) => ({ id, code: String(x.c ?? '').replace(/[^A-Z0-9]/g, ''), at: num(x.at) })).filter(x => x.code.length === 5 && Date.now() - x.at < 300000).sort((p, q) => q.at - p.at),
    presents: rows('g').map(([id, x]) => ({ id, from: String(x.f ?? ''), n: num(x.n), v: num(x.v), at: num(x.at), item: known(String(x.item)) ? String(x.item) : undefined })).sort((p, q) => p.at - q.at),
  }
}
const cards = async (ids: string[]) => (await Promise.all(ids.map(async id => { const s = await get(ref(db, `pub/${id}`)); return s.exists() ? card(id, s.val()) : null }))).filter((c): c is Card => !!c)
export const cardsOf = (ids: string[]) => line(() => cards(ids))
export const friends = () => line(async () => { const u = me(), s = await get(ref(db, `friends/${u}`)); return (await cards(Object.keys(obj(s.val())).slice(0, 200))).sort((a, b) => +isOn(b) - +isOn(a) || b.at - a.at) })
/** Finds players whose user name starts with these letters. */
export const find = (text: string) => line(async () => {
  const q = cleanUser(text); if (q.length < 2) return []
  const s = await get(query(ref(db, 'names'), orderByKey(), startAt(q), limitToFirst(10))), ids: string[] = []; s.forEach(c => { if (c.key!.startsWith(q)) ids.push(c.val()) })
  return cards(ids.filter(id => id !== me()))
})
export type Tie = 'none' | 'friend' | 'asked' | 'asksMe' | 'blocked'
export const tie = (id: string) => line(async (): Promise<Tie> => {
  const u = me(), has = async (p: string) => (await get(ref(db, p))).exists()
  if (await has(`block/${u}/${id}`)) return 'blocked'; if (await has(`friends/${u}/${id}`)) return 'friend'; if (await has(`box/${u}/r/${id}`)) return 'asksMe'
  return (await get(ref(db, `box/${id}/r/${u}`))).exists() ? 'asked' : 'none'
})
/** A request to be friends. It may carry one message, the only one before the other side says yes. */
export const ask = (id: string, text: string) => line(() => { const m = mask(clean(text)); return update(ref(db, `box/${id}/r/${me()}`), { at: serverTimestamp(), ...(m ? { m } : {}) }) })
export const accept = (id: string) => line(() => { const u = me(); return update(ref(db), { [`friends/${u}/${id}`]: true, [`friends/${id}/${u}`]: true, [`box/${u}/r/${id}`]: null }) })
export const refuse = (id: string) => line(() => update(ref(db, `box/${me()}/r/${id}`), { no: true }))
export const unfriend = (id: string) => line(() => { const u = me(); return update(ref(db), { [`friends/${u}/${id}`]: null, [`friends/${id}/${u}`]: null }) })
export const block = (id: string) => line(() => { const u = me(); return update(ref(db), { [`block/${u}/${id}`]: true, [`friends/${u}/${id}`]: null, [`friends/${id}/${u}`]: null, [`box/${u}/c/${id}`]: null, [`box/${u}/i/${id}`]: null }) })
export const unblock = (id: string) => line(() => update(ref(db, `block/${me()}`), { [id]: null }))
export const report = (id: string, text: string) => line(() => { const u = me(); return update(ref(db, `report/${u}_${id}`), { f: u, u: id, t: clean(text) || '-', at: serverTimestamp() }) })

/** An open conversation. The line stays open while it is on the screen. */
export function chat(id: string, got: (list: Msg[], fire: number) => void, fail: () => void) {
  const u = me(), [a, b] = pair(id), base = `chat/${a}/${b}`, side = u === a ? 'a' : 'b', other = side === 'a' ? 'b' : 'a'; let list: Msg[] = [], s: Record<string, number> = {}, off: (() => void)[] = [], over = false
  const fire = () => ((s.d ?? 0) >= today() - 1 ? s.n ?? 0 : 0), tell = () => { if (!over) got(list, fire()) }, release = stay()
  off.push(onValue(query(ref(db, `${base}/m`), orderByKey(), limitToLast(60)), x => { list = []; x.forEach(c => { const v = c.val(); list.push({ id: c.key!, mine: v.f === u, text: mask(clean3(String(v.t ?? ''))), at: num(v.at) }) }); update(ref(db, `box/${u}/c`), { [id]: null }).catch(() => {}); tell() }, fail),
    onValue(ref(db, `${base}/s`), x => { s = x.val() ?? {}; tell() }, () => {}))
  return {
    stop: () => { over = true; off.forEach(f => f()); off = []; release() },
    /** One message, its place in the other box, and the day count of the two. */
    send: async (raw: string) => {
      const text = mask(clean3(raw)); if (!text) return
      const D = today(), key = push(ref(db, `${base}/m`)).key!, w: Record<string, unknown> = { [`${base}/m/${key}`]: { f: u, t: text, at: serverTimestamp() }, [`${base}/l/${u}`]: { at: serverTimestamp(), k: key }, [`box/${id}/c/${u}`]: { n: increment(1), at: serverTimestamp(), t: text.slice(0, 60) }, [`talks/${u}/${id}`]: { at: serverTimestamp(), t: text.slice(0, 60), m: true }, [`talks/${id}/${u}`]: { at: serverTimestamp(), t: text.slice(0, 60), m: false } }
      if (s[side] !== D) { w[`${base}/s/${side}`] = D; if (s[other] === D && s.d !== D) { w[`${base}/s/n`] = s.d === D - 1 ? (s.n ?? 0) + 1 : 1; w[`${base}/s/d`] = D } }
      await update(ref(db), w)
    },
  }
}
const clean3 = (s: string) => { const t = s.normalize('NFC').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/(https?:\/\/|www\.)\S+/gi, '').replace(/\s+/g, ' ').trim(); return [...t].slice(0, 200).join('').slice(0, 300) }
export interface Chat { card: Card; at: number; text: string; mine: boolean }
/** Everybody I ever wrote with, the newest first. Friends from before this list existed are found by their last message. */
export const talks = (pals: string[]) => line(async (): Promise<Chat[]> => {
  const u = me(), got = Object.entries(obj((await get(ref(db, `talks/${u}`))).val())).map(([id, x]) => ({ id, at: num(x.at), text: String(x.t ?? ''), mine: x.m === true }))
  const old = await Promise.all(pals.filter(id => !got.some(x => x.id === id)).slice(0, 60).map(async id => { const [a, b] = pair(id), s = await get(query(ref(db, `chat/${a}/${b}/m`), orderByKey(), limitToLast(1))); const x: typeof got = []; s.forEach(c => { const v = c.val(); x.push({ id, at: num(v.at), text: String(v.t ?? ''), mine: v.f === u }) }); return x }))
  const all = [...got, ...old.flat()].sort((p, q) => q.at - p.at).slice(0, 100), who = new Map((await cards(all.map(x => x.id))).map(c => [c.id, c]))
  return all.flatMap(x => { const c = who.get(x.id); return c ? [{ card: c, at: x.at, text: mask(clean3(x.text)), mine: x.mine }] : [] })
})
/** Days two friends wrote to each other without a break, for the list. */
export const fires = (ids: string[]) => line(async () => Object.fromEntries(await Promise.all(ids.map(async id => { const [a, b] = pair(id), v = ((await get(ref(db, `chat/${a}/${b}/s`))).val() ?? {}) as Record<string, number>; return [id, (v.d ?? 0) >= today() - 1 ? num(v.n) : 0] as const }))))

export const invite = (id: string, code: string) => line(() => update(ref(db, `box/${id}/i/${me()}`), { c: code, at: serverTimestamp() }))
export const dropInvite = (id: string) => line(() => update(ref(db, `box/${me()}/i`), { [id]: null }))
const fresh = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join('')
/** Oil or a thing from the shop, paid by me. It waits in the friend's box until he opens it. */
export const give = (to: string, g: { n?: number; item?: string }) => line(async () => {
  const u = me(), id = fresh(), v = g.item ? price(g.item) : 0, n = g.item ? 0 : num(g.n), cost = n + v
  await update(ref(db), { [`users/${u}/oil`]: increment(-cost), [`users/${u}/sent`]: id, [`users/${u}/at`]: serverTimestamp(), [`box/${to}/g/${id}`]: { f: u, n, v, at: serverTimestamp(), ...(g.item ? { item: g.item } : {}) } }); return cost
})
/** Opens a gift. A thing that I already own comes as its price in oil. */
export const openPresent = (g: Present, own: string[]) => line(async () => {
  const u = me(), had = !!g.item && own.includes(g.item), n = g.n + (had ? g.v : 0)
  await update(ref(db), { [`box/${u}/g/${g.id}`]: null, [`users/${u}/claim`]: g.id, [`users/${u}/at`]: serverTimestamp(), ...(n ? { [`users/${u}/oil`]: increment(n) } : {}), ...(g.item && !had ? { [`users/${u}/own/${g.item}`]: true } : {}) }); return { n, item: had ? undefined : g.item }
})
/** The best players of the world, or of one country. */
export const top = (by: Board, cc?: string) => line(async () => { const s = await get(query(ref(db, cc ? `land/${cc}` : 'pub'), orderByChild(by), limitToLast(TOP))), out: Card[] = []; s.forEach(c => { out.push(card(c.key!, c.val())) }); return out.reverse().filter(c => c[by] > 0) })
export interface Report { id: string; from: string; about: string; text: string; at: number }
export const reports = () => line(async () => { const s = await get(ref(db, 'report')), out: Report[] = []; s.forEach(c => { const v = c.val(); out.push({ id: c.key!, from: String(v.f), about: String(v.u), text: String(v.t), at: num(v.at) }) }); return out.sort((a, b) => b.at - a.at) })
export const dropReport = (id: string) => line(() => update(ref(db, 'report'), { [id]: null }))

// ---- The owner as a judge ----
/** The conversation behind a report. The server opens it to the owner only while the report exists. */
export const readTalk = (x: string, y: string) => line(async () => { const [a, b] = x < y ? [x, y] : [y, x], s = await get(query(ref(db, `chat/${a}/${b}/m`), orderByKey(), limitToLast(100))), out: { id: string; from: string; text: string; at: number }[] = []; s.forEach(c => { const v = c.val(); out.push({ id: c.key!, from: String(v.f), text: clean3(String(v.t ?? '')), at: num(v.at) }) }); return out })
export const bans = () => line(async () => Object.fromEntries(Object.entries(obj((await get(ref(db, 'ban'))).val())).filter(([, v]) => v.until === 0 || num(v.until) > Date.now()).map(([id, v]): [string, Ban] => [id, { until: num(v.until), why: String(v.why ?? '') }])))
const landOf = async (id: string) => { const v = (await get(ref(db, `users/${id}`))).val() as Record<string, unknown> | null; return { cc: v?.cc as string | undefined, user: v?.user as string | undefined } }
/** Closes an account: `days` 0 means for ever. His card leaves the top lists until he is back. */
export const ban = (id: string, days: number, why: string) => line(async () => { const { cc } = await landOf(id), until = days ? Date.now() + days * 86400000 : 0; await update(ref(db), { [`ban/${id}`]: { at: serverTimestamp(), until, why: clean(why) }, [`pub/${id}`]: null, ...(cc ? { [`land/${cc}/${id}`]: null } : {}) }); return { until, why } as Ban })
export const unban = (id: string) => line(() => update(ref(db, 'ban'), { [id]: null }))
/** Wipes everything the game knows about a player. There is no way back. */
export const erase = (id: string) => line(async () => {
  const { cc, user } = await landOf(id), keys = async (p: string) => Object.keys(obj((await get(ref(db, p))).val())), others = [...new Set([...(await keys(`friends/${id}`)), ...(await keys(`talks/${id}`))])]
  const w: Record<string, null> = { [`users/${id}`]: null, [`pub/${id}`]: null, [`box/${id}`]: null, [`talks/${id}`]: null }
  if (cc) w[`land/${cc}/${id}`] = null; if (user) w[`names/${user}`] = null
  for (const o of others) { const [a, b] = id < o ? [id, o] : [o, id]; w[`friends/${id}/${o}`] = null; w[`friends/${o}/${id}`] = null; w[`talks/${o}/${id}`] = null; w[`chat/${a}/${b}`] = null; for (const k of ['c', 'i', 'r']) w[`box/${o}/${k}/${id}`] = null }
  await update(ref(db), w)
})

// ---- Questions that players complain about ----
export const flagQuestion = (id: string, why: number) => line(() => update(ref(db, `qflag/${id}/${me()}`), { r: why, at: serverTimestamp() }))
export const flagged = () => line(async () => Object.entries(obj((await get(ref(db, 'qflag'))).val())).map(([id, v]) => { const why: Record<number, number> = {}; let n = 0; for (const x of Object.values(obj(v))) { const r = num((x as { r?: unknown }).r); why[r] = (why[r] ?? 0) + 1; n++ } return { id, n, why } }).sort((a, b) => b.n - a.n).slice(0, 200))
export const unflag = (id: string) => line(() => update(ref(db, 'qflag'), { [id]: null }))
