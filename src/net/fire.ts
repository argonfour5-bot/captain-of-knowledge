// The friends room through Firebase: every phone talks to one server, so it works from any network.
// These values only say which project the game belongs to. They are public by design: database.rules.json protects the data.
import { initializeApp } from 'firebase/app'
import { EmailAuthProvider, GoogleAuthProvider, browserLocalPersistence, browserPopupRedirectResolver, indexedDBLocalPersistence, initializeAuth, linkWithCredential, signInAnonymously, signInWithCredential, signInWithEmailAndPassword, signInWithPopup, signOut, updatePassword, type Auth, type User } from 'firebase/auth'
import { get, getDatabase, goOffline, goOnline, onChildAdded, onChildChanged, onChildRemoved, onDisconnect, onValue, ref, remove, serverTimestamp, set, update, type DatabaseReference } from 'firebase/database'
import type { Live } from '../live'
import { inApp } from '../ui/native'
import type { Link } from './link'
import { FIREBASE } from './project'

const app = initializeApp(FIREBASE)
export const db = getDatabase(app)
// Google's window must be ready before the owner taps, or Safari blocks it. Only the sign in page and the owner page load it.
let made: Auth | null = null
export const account = (owner = false) => (made ??= initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: owner ? browserPopupRedirectResolver : undefined }))
goOffline(db)
export const soon = <T>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error('timeout')), ms))])
async function player(): Promise<string> { const auth = account(); await auth.authStateReady(); return (auth.currentUser ?? (await signInAnonymously(auth)).user).uid }

/** Google sign in: its own window on the web, and the phone's account list inside the Android app, where that window is not allowed. */
export async function withGoogle(): Promise<User> {
  const auth = account(true)
  if (!inApp()) return (await signInWithPopup(auth, new GoogleAuthProvider(), browserPopupRedirectResolver)).user
  const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication')
  const token = (await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true })).credential?.idToken
  if (!token) throw new Error('CREDENTIAL_NOT_AVAILABLE')
  return (await signInWithCredential(auth, GoogleAuthProvider.credential(token))).user
}

/** Opens the line to the server only while somebody needs it, and wakes it when the phone comes back to the game. */
let users = 0
// Firebase remembers an interrupted start as "this phone has no quick line" and uses a much slower one from then on.
// Forgetting that before each start gives the quick line a chance every time. The slow one is still the second try.
const quick = () => { try { localStorage.removeItem('firebase:previous_websocket_failure') } catch { /* private mode */ } goOnline(db) }
const up = (ms: number) => new Promise<boolean>(ok => { let off = () => {}; const t = setTimeout(() => { off(); ok(false) }, ms); off = onValue(ref(db, '.info/connected'), s => { if (s.val() === true) { clearTimeout(t); setTimeout(() => off(), 0); ok(true) } }) })
async function online() { if (await up(9000)) return; goOffline(db); goOnline(db); if (!(await up(20000))) throw new Error('timeout') }
const awake = () => { if (users && document.visibilityState === 'visible') { goOffline(db); quick() } }
let hidden = 0
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') hidden = Date.now(); else if (Date.now() - hidden > 25000) awake() })
const hold = () => { if (!users++) quick(); let on = true; return () => { if (on) { on = false; if (!--users) setTimeout(() => { if (!users) goOffline(db) }, 800) } } }

/** Keeps the line open until the returned function is called. */
export const stay = hold
/** Runs one task on the open line. */
export async function line<T>(f: () => Promise<T>): Promise<T> { const release = hold(); try { await online(); return await soon(f(), 15000) } finally { release() } }
const parse = (v: unknown): unknown => { try { return typeof v === 'string' ? JSON.parse(v) : null } catch { return null } }

function hostLink(c: DatabaseReference): Link & { gone: () => void } {
  let over = false
  // Every message to a friend is the full picture, so each kind has one place and the newest replaces the older one.
  const l = {
    send: (o: unknown) => { if (!over) set(ref(db, `${path(c)}/down/${(o as { t: string }).t}`), JSON.stringify(o)).catch(() => {}) },
    close: () => { if (!over) { over = true; off(); remove(c).catch(() => {}) } },
    gone: () => { if (!over) { over = true; off(); l.onClose() } },
    onData: (_: unknown) => {}, onClose: () => {},
  }
  let off = () => {}
  // Starts one step later, when the room has taken the line and is ready to listen.
  setTimeout(() => { if (!over) off = onChildAdded(ref(db, `${path(c)}/up`), s => { const v = parse(s.val()); remove(s.ref).catch(() => {}); if (!over) l.onData(v) }, () => {}) }, 0)
  return l
}
const path = (r: DatabaseReference) => decodeURIComponent(new URL(r.toString()).pathname).slice(1)

export async function openRoom(code: string, onLink: (l: Link) => void): Promise<() => void> {
  const uid = await soon(player(), 60000), release = hold()
  try {
    await online(); const room = ref(db, `rooms/${code}`)
    try { const old = localStorage.getItem('cok-room'); if (old && old !== code) await soon(remove(ref(db, `rooms/${old}`)), 4000).catch(() => {}) } catch { /* private mode */ }
    await soon(set(room, { host: uid, at: serverTimestamp() }).catch(e => { throw new Error(String(e?.code).includes('PERMISSION') ? 'taken' : 'network') }), 15000)
    try { localStorage.setItem('cok-room', code) } catch { /* private mode */ }
    const links = new Map<string, ReturnType<typeof hostLink>>(), away = ref(db, `rooms/${code}/off`)
    // The room stays when the host leaves the game for a moment, for example to send the code. Friends wait inside it.
    const a = onValue(ref(db, '.info/connected'), s => { if (s.val() === true) { onDisconnect(away).set(serverTimestamp()).catch(() => {}); remove(away).catch(() => {}) } })
    const b = onChildAdded(ref(db, `rooms/${code}/c`), s => { const l = hostLink(s.ref); links.set(s.key!, l); onLink(l) })
    const c = onChildRemoved(ref(db, `rooms/${code}/c`), s => { links.get(s.key!)?.gone(); links.delete(s.key!) })
    return () => { a(); b(); c(); onDisconnect(away).cancel().catch(() => {}); try { localStorage.removeItem('cok-room') } catch { /* private mode */ } remove(room).catch(() => {}).finally(release) }
  } catch (e) { release(); throw e }
}
export function dialer(code: string) {
  let release: (() => void) | null = null, last: Link | null = null
  return {
    stop: () => { last?.close(); setTimeout(() => { release?.(); release = null }, 700) },
    dial: async (): Promise<Link> => {
      const uid = await soon(player(), 60000); release ??= hold(); await online()
      if (!(await soon(get(ref(db, `rooms/${code}/host`)), 15000)).exists()) throw new Error('none')
      const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => (n % 36).toString(36)).join(''), base = `rooms/${code}/c/${id}`, me = ref(db, base)
      let n = 0, over = false
      const offs: (() => void)[] = [], end = () => { if (!over) { over = true; offs.forEach(f => f()); l.onClose() } }
      const l: Link = {
        send: o => { if (!over) set(ref(db, `${base}/up/${n++}`), JSON.stringify(o)).catch(() => {}) },
        close: () => { if (!over) { over = true; offs.forEach(f => f()); onDisconnect(me).cancel().catch(() => {}); remove(me).catch(() => {}) } },
        onData: () => {}, onClose: () => {},
      }
      // First enter, then ask to be removed on a lost line: the rules let a player remove only a line that is already his.
      await soon(set(me, { u: uid }), 15000)
      await soon(onDisconnect(me).remove(), 15000)
      const got = (s: { val: () => unknown }) => { if (!over) l.onData(parse(s.val())) }
      // The caller sets onData right after this returns, so listening starts one step later.
      setTimeout(() => { if (!over) offs.push(onChildAdded(ref(db, `${base}/down`), got, end), onChildChanged(ref(db, `${base}/down`), got, end), onValue(ref(db, `${base}/u`), s => { if (!s.exists()) end() }, end)) }, 0)
      last = l; return l
    },
  }
}

// ---- The owner ----
export type Owner = { ok: boolean; name: string; hasPassword: boolean }
async function check(u: User | null): Promise<Owner | null> {
  if (!u || u.isAnonymous) return null
  const release = hold()
  try { await online(); return { ok: (await soon(get(ref(db, `admins/${u.uid}`)), 15000)).val() === true, name: u.email ?? '', hasPassword: u.providerData.some(p => p.providerId === 'password') } } finally { release() }
}
export const ownerNow = async () => { const auth = account(true); await auth.authStateReady(); return check(auth.currentUser) }
export const ownerGoogle = async () => check(await withGoogle())
export const ownerPassword = async (email: string, pass: string) => check((await signInWithEmailAndPassword(account(true), email, pass)).user)
export const ownerOut = () => signOut(account(true))
/** A password for the same account, to open the panel inside the Android app, where Google's window is not allowed. */
export async function ownerSetPassword(pass: string) {
  const u = account(true).currentUser; if (!u?.email) throw new Error('signed out')
  if (u.providerData.some(p => p.providerId === 'password')) await updatePassword(u, pass); else await linkWithCredential(u, EmailAuthProvider.credential(u.email, pass))
}
/** The shop prices are also saved as plain numbers, because the database rules check every purchase against them. */
export async function publish(v: Live) {
  const release = hold()
  try { await online(); await soon(update(ref(db), { 'config/live': JSON.stringify(v), 'config/prices': { a: v.rules.priceA, b: v.rules.priceB, c: v.rules.priceC, d: v.rules.priceD, f: v.rules.priceF, i: v.prices } }), 15000) } finally { release() }
}
