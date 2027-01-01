import { Pics, shrink } from './pic'
import { Born } from './Present'
import { useEffect, useState } from 'react'
import { t, type Key } from '../i18n/ar'
import { live } from '../live'
import { Ident } from './People'
import type { Profile } from '../net/account'
import { ar } from '../i18n/ar'
import { Badge, COLORS, Captain, Drop } from './art'
import { itemName, lookOf } from '../shop'
import { levelOf } from '../levels'
import { Lv, Road } from './Level'
import { canGoogle, inApp } from './native'
import { play, wake } from './sound'

type Api = typeof import('../net/account')
export type First = { name: string; captain: number; xp: number; games: number; wins: number }
const errOf = (e: unknown): Key | null => {
  const c = `${(e as { code?: string }).code ?? ''} ${(e as Error).message ?? ''}`
  if (/popup-closed|cancell?ed/i.test(c)) return null
  return /popup-blocked/.test(c) ? 'tapAgain' : /CREDENTIAL_NOT/.test(c) ? 'noGoogle' : /unauthorized-domain|operation-not/.test(c) ? 'loginOff' : /email-already/.test(c) ? 'mailUsed' : /weak-password/.test(c) ? 'weak' : /invalid-email/.test(c) ? 'badMail' : /credential|wrong-password|user-not-found/.test(c) ? 'badLogin' : /too-many/.test(c) ? 'tooMany' : 'netFail'
}
/** The real cause in a few letters, so a photo of the screen is enough to find a fault. */
const whyOf = (e: unknown) => String((e as { code?: string })?.code || (e as Error)?.message || '').replace(/[^\w .:/[\]-]/g, '').slice(0, 70)
/** Sign in. Google on the web; mail and password everywhere, because Google refuses its window inside apps. */
export function SignIn({ first, done, guest, back }: { first: First; done: (p: Profile) => void; guest?: () => void; back?: () => void }) {
  const [api, setApi] = useState<Api | null>(null), [mail, setMail] = useState(''), [pass, setPass] = useState(''), [make, setMake] = useState(false), [err, setErr] = useState<Key | null>(null), [note, setNote] = useState<Key | null>(null), [busy, setBusy] = useState(true), [why, setWhy] = useState('')
  const load = () => { setBusy(true); setErr(null); import('../net/account').then(async a => { setApi(a); const p = await a.current(first, true); if (p) done(p) }).catch(e => { setWhy(whyOf(e)); setErr(e?.message === 'banned' ? 'errBanned' : 'netFail') }).finally(() => setBusy(false)) }
  useEffect(load, [])
  const run = async (f: () => Promise<Profile>) => { wake(); setBusy(true); setErr(null); setNote(null); try { done(await f()) } catch (e) { setWhy(whyOf(e)); setErr((e as Error)?.message === 'banned' ? 'errBanned' : errOf(e)) } setBusy(false) }
  const forgot = async () => { if (!mail) return setErr('badMail'); setErr(null); try { await api!.reset(mail.trim()) } catch (e) { const k = errOf(e); if (k !== 'badLogin') { setWhy(whyOf(e)); return setErr(k) } } setNote('resetSent') }
  return <main className="room sign"><header><h1>{t('title')}</h1>{back && <button className="ghost" onClick={back}>{t('menu')}</button>}</header>
    <div className="faces" aria-hidden="true">{[0, 1, 2, 3].map(c => <Captain key={c} c={c} />)}</div>
    <h2>{t('signTitle')}</h2><p>{t('signNote')}</p>
    {err && <p className="oops" role="alert">{t(err)}{err === 'netFail' && why && <><br /><small dir="ltr">{why}</small></>}</p>}{note && <p className="cta" role="status">{t(note)}</p>}
    {!api && !busy && <button className="big" onClick={load}>{t('retry')}</button>}
    {canGoogle() && <button className="big" disabled={busy || !api} onClick={() => run(() => api!.google(first))}>{t(busy && !api ? 'connecting' : 'google')}</button>}
    <details open={!canGoogle()}><summary>{t('byMail')}</summary><form className="login" onSubmit={e => { e.preventDefault(); void run(() => api!.email(first, mail.trim(), pass, make)) }}>
      <input type="email" id="email" dir="ltr" autoComplete="username" placeholder={t('email')} aria-label={t('email')} value={mail} onChange={e => setMail(e.target.value)} />
      <input type="password" id="pass" dir="ltr" autoComplete={make ? 'new-password' : 'current-password'} minLength={make ? 8 : undefined} placeholder={t(make ? 'passEight' : 'pass')} aria-label={t('pass')} value={pass} onChange={e => setPass(e.target.value)} />
      <button className="big" disabled={busy || !api || !mail || !pass || (make && pass.length < 8)}>{t(make ? 'makeAccount' : 'signIn')}</button>
      <div className="foot"><button type="button" className="link" onClick={() => { setMake(!make); setErr(null) }}>{t(make ? 'haveAccount' : 'noAccount')}</button>{!make && <button type="button" className="link" disabled={!api} onClick={forgot}>{t('forgot')}</button>}</div></form></details>
    {guest && <button className="link" onClick={guest}>{t('asGuest')}</button>}
  </main>
}
/** Name, captain and balance. */
export function Me({ p, rank, change, back, out, shop }: { shop?: () => void; p: Profile; rank: string; change: (p: Profile) => void; back: () => void; out: () => void }) {
  const [api, setApi] = useState<Api | null>(null), [name, setName] = useState(p.name), [cap, setCap] = useState(p.captain), [msg, setMsg] = useState<Key | null>(null), [busy, setBusy] = useState(false), [pass, setPass] = useState('')
  useEffect(() => { import('../net/account').then(setApi, () => setMsg('netFail')) }, [])
  const id = api?.who()
  const save = async () => { setBusy(true); try { change(await api!.rename(name, cap)); setMsg('saved') } catch { setMsg('saveFail') } setBusy(false) }
  const pic = async (f: File | null) => {
    setBusy(true); setMsg(null); let small: string | null = null
    try { small = f && await shrink(f) } catch { setBusy(false); return setMsg('picBad') }
    try { change(await api!.photo(small)); setMsg('saved') } catch { setMsg('saveFail') } setBusy(false)
  }
  const word = async () => { setBusy(true); try { await (await import('../net/fire')).ownerSetPassword(pass); setPass(''); setMsg('passSaved') } catch (e) { setMsg(String((e as { code?: string }).code).includes('recent') ? 'passAgain' : 'saveFail') } setBusy(false) }
  return <main className="room me"><header><h1>{t('myAccount')}</h1><button className="ghost" onClick={back}>{t('menu')}</button></header>
    <section className="tank"><Drop /><b>{p.oil.toLocaleString('en')}</b><span>{t('oilBalance')}</span></section>{shop && <button className="big" onClick={shop}>{t('shop')}</button>}<p>{t('tankNote')}</p>
    <section className="grade"><div><Lv n={levelOf(p.xp).level} /><b>{t('level_')} {levelOf(p.xp).level}</b><span>{rank}</span></div><Road xp={p.xp} note /><p>{t('levelHow', { n: live().rules.lvOil, m: live().rules.lvBig })}</p></section>
    <section><dl><div><dt>{t('rank')}</dt><dd>{rank}</dd></div><div><dt>{t('games')}</dt><dd>{p.games}</dd></div><div><dt>{t('wins')}</dt><dd>{p.wins}</dd></div></dl></section>
    {(live().features.photos || p.pic) && <section className="mypic"><h2>{t('picture')}</h2><Pics.Provider value={p.pic ? { [p.captain]: p.pic } : {}}><Captain c={p.captain} look={p.look} /></Pics.Provider>
      <div>{live().features.photos && <label className={`big${busy || !api ? ' wait' : ''}`}><input type="file" id="mypic" accept="image/*" disabled={busy || !api} onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void pic(f) }} />{t(p.pic ? 'newPic' : 'addPic')}</label>}{p.pic && <button className="ghost" disabled={busy || !api} onClick={() => void pic(null)}>{t('dropPic')}</button>}</div><p>{t('picNote')}</p></section>}
    <section><label className="field">{t('name')}<input id="myname" value={name} maxLength={14} autoComplete="off" onChange={e => setName(e.target.value.replace(/[<>&"'`\\]/g, ''))} /></label>
      <fieldset className="crew"><legend>{t('captain')}</legend>{ar.captains.map((n, c) => <label key={c}><input type="radio" name="mycap" checked={cap === c} onChange={() => setCap(c)} /><span style={{ '--c': COLORS[c] } as React.CSSProperties}><Captain c={c} look={p.look} /><b><Badge c={c} />{n}</b></span></label>)}</fieldset>
      <button className="big" disabled={busy || !api || !name.trim() || (name === p.name && cap === p.captain)} onClick={save}>{t('keep')}</button></section>
    {live().features.social && <Ident p={p} change={change} />}
    {live().rules.birth > 0 && <Born p={p} busy={busy || !api} save={v => void (async () => { setBusy(true); try { change(await api!.setBorn(v)); setMsg('saved') } catch { setMsg('saveFail') } setBusy(false) })()} />}
    {msg && <p className="cta" role="status">{t(msg)}</p>}
    <section><p dir="ltr">{id?.mail}</p>{id && !inApp() && <details><summary>{t(id.password ? 'passChange' : 'passForApp')}</summary><p>{t('passNote')}</p><form className="login" onSubmit={e => { e.preventDefault(); void word() }}><input type="password" id="newpass" dir="ltr" autoComplete="new-password" placeholder={t('passNew')} aria-label={t('passNew')} value={pass} onChange={e => setPass(e.target.value)} /><button className="big" disabled={busy || pass.length < 12}>{t('keep')}</button></form></details>}
      <button className="ghost" onClick={() => { void api?.leave(); out() }}>{t('signOut')}</button></section>
  </main>
}
export const Title = ({ look }: { look?: string }) => { const id = lookOf(look).title; return id ? <em className="title">{itemName(id)}</em> : null }
export const bets = () => { const r = live().rules; return [...new Set([r.betA, r.betB, r.betC])].sort((a, b) => a - b) }
/** Choice of how much oil goes on the match. */
export function Stake({ value, oil, set, name }: { value: number; oil: number; set: (n: number) => void; name: string }) {
  return <fieldset className="seg"><legend>{t('betTitle')}</legend>{[0, ...bets()].map(n => <label key={n}><input type="radio" name={name} checked={value === n} disabled={n > oil} onChange={() => { play('tap'); set(n) }} /><span>{n ? <><Drop />{n}</> : t('noBet')}</span></label>)}</fieldset>
}
