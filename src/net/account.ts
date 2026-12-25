// The player's account: name, captain, rank and oil, kept on the server so they follow him to every phone.
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { get, increment, limitToLast, orderByChild, query, ref, serverTimestamp, update } from 'firebase/database'
import { live } from '../live'
import { clean } from '../ui/text'
import { levelGift } from '../levels'
import { known, tidy } from '../shop'
import { safePic } from '../ui/pic'
import { account, db, line, soon, withGoogle } from './fire'

/** A gift from the owner, waiting to be seen. Its oil and item are already in the account. */
export interface Note { id: string; n: number; msg: string; item?: string; at: number }
export interface Profile { name: string; captain: number; oil: number; xp: number; games: number; wins: number; at: number; gift?: number; look: string; own: string[]; pic?: string; notes: Note[]; born?: string; bday?: number }
export interface Change { oil?: number; xp?: number; games?: number; wins?: number }
export const MAX_GAIN = 400
const DAY = 72000000 // 20 hours, so the gift can be taken at about the same time every day
const whole = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0)
const here = () => { const u = account().currentUser; if (!u || u.isAnonymous) throw new Error('signed out'); return u }
const mine = () => ref(db, `users/${here().uid}`)
const notes = (v: unknown): Note[] => (typeof v !== 'object' || !v ? [] : Object.entries(v as Record<string, Partial<Note>>).map(([id, x]) => ({ id, n: whole(x?.n), msg: clean(String(x?.msg ?? '')).slice(0, 120), item: known(String(x?.item)) ? String(x.item) : undefined, at: whole(x?.at) })).sort((a, b) => a.at - b.at))
const read = (v: Partial<Profile> & { note?: unknown }): Profile => ({ notes: notes(v.note), born: typeof v.born === 'string' && /^\d\d-\d\d$/.test(v.born) ? v.born : undefined, bday: v.bday, name: String(v.name ?? ''), captain: whole(v.captain) % 4, oil: whole(v.oil), xp: whole(v.xp), games: whole(v.games), wins: whole(v.wins), at: whole(v.at), gift: v.gift, look: tidy(v.look), pic: safePic(v.pic), own: Object.keys(typeof v.own === 'object' && v.own ? v.own : {}).filter(known) })

/** Reads the account, and makes it on the first visit. */
async function open(first: Change & { name: string; captain: number }): Promise<Profile> {
  const u = here()
  return line(async () => {
    const s = await get(mine()); if (s.exists()) return read(s.val())
    const games = Math.min(300, whole(first.games)), name = clean(first.name || u.displayName || '').slice(0, 14).trim() || `قبطان ${100 + Math.floor(Math.random() * 900)}`
    const p = { name, captain: first.captain, oil: live().rules.welcome, xp: Math.min(3000, whole(first.xp)), games, wins: Math.min(games, whole(first.wins)) }
    await update(mine(), { ...p, at: serverTimestamp() }); return { ...p, at: Date.now(), look: '', own: [], notes: [] }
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
export const giftReady = (p: Profile) => live().rules.daily > 0 && (!p.gift || Date.now() - p.gift > DAY)
export const gift = () => line(async () => { const p = read((await get(mine())).val()), oil = p.oil + live().rules.daily; await update(mine(), { oil: increment(live().rules.daily), gift: serverTimestamp(), at: serverTimestamp() }); return { ...p, oil, gift: Date.now() } })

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
export function result(c: Change) { store([...waiting(), { oil: Math.min(MAX_GAIN, whole(c.oil)), xp: Math.min(200, whole(c.xp)), games: c.games ? 1 : 0, wins: c.wins ? 1 : 0 }]); return deliver() }
let busy: Promise<Profile | null> | null = null
export const deliver = () => (busy ??= send().finally(() => { busy = null }))
async function send(): Promise<Profile | null> {
  let last: Profile | null = null
  for (let c = waiting()[0]; c; c = waiting()[0]) {
    try {
      last = await line(async () => {
        const p = read((await get(mine())).val()), xp = p.xp + (c.xp ?? 0), n = { oil: p.oil + Math.min(MAX_GAIN, (c.oil ?? 0) + levelGift(p.xp, xp)), xp, games: p.games + (c.games ?? 0), wins: p.wins + (c.wins ?? 0) }
        await update(mine(), { ...n, oil: increment(n.oil - p.oil), at: serverTimestamp() }); return { ...p, ...n }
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
