import { useEffect, useState } from 'react'
import { t, type Key } from '../i18n/ar'
import { canGoogle, inApp } from './native'
import { Owner } from './Owner'

type Fire = typeof import('../net/fire')
type Who = import('../net/fire').Owner

/** Sign in for the owner. Hiding this screen protects nothing: the database itself refuses a change from any other account. */
export function OwnerGate({ back, known }: { back: () => void; known: () => void }) {
  const [fire, setFire] = useState<Fire | null>(null), [who, setWho] = useState<Who | null | 'wait'>('wait'), [err, setErr] = useState<Key | null>(null), [email, setEmail] = useState(''), [pass, setPass] = useState(''), [busy, setBusy] = useState(false)
  const took = (w: Who | null) => { setWho(w); setPass(''); if (w?.ok) known(); if (w && !w.ok) setErr('notOwner') }
  useEffect(() => { let on = true; import('../net/fire').then(async f => { if (!on) return; setFire(f); const w = await f.ownerNow(); if (on) took(w) }).catch(() => { if (on) { setWho(null); setErr('netFail') } }); return () => { on = false } }, [])
  const run = async (f: () => Promise<Who | null>) => { setBusy(true); setErr(null); try { took(await f()) } catch (e) { const c = String((e as { code?: string }).code ?? ''); if (!/popup-closed|cancell?ed/i.test(c)) setErr(c.includes('CREDENTIAL_NOT') ? 'noGoogle' : c.includes('popup-blocked') ? 'tapAgain' : c.includes('unauthorized-domain') || c.includes('operation-not') ? 'loginOff' : c.includes('credential') || c.includes('password') || c.includes('user-not-found') || c.includes('email') ? 'badLogin' : c.includes('too-many') ? 'tooMany' : 'netFail') } setBusy(false) }
  if (fire && who && who !== 'wait' && who.ok) return <Owner local={false} save={fire.publish} back={back} extra={<Account fire={fire} who={who} out={() => { void fire.ownerOut(); setWho(null); setErr(null) }} />} />
  return <main className="room"><header><h1>{t('owner')}</h1><button className="ghost" onClick={back}>{t('menu')}</button></header>
    {err && <p className="oops" role="alert">{t(err)}</p>}
    {who === 'wait' ? <p className="cta">{t('connecting')}</p> : fire && <>
      {canGoogle() && <section><h2>{t('ownerWeb')}</h2><button className="big" disabled={busy} onClick={() => run(fire.ownerGoogle)}>{t('google')}</button></section>}
      <section><h2>{t(inApp() ? 'ownerApp' : 'ownerPass')}</h2><p>{t('ownerPassNote')}</p>
        <form className="login" onSubmit={e => { e.preventDefault(); void run(() => fire.ownerPassword(email.trim(), pass)) }}>
          <input type="email" id="email" dir="ltr" autoComplete="username" placeholder={t('email')} aria-label={t('email')} value={email} onChange={e => setEmail(e.target.value)} />
          <input type="password" id="pass" dir="ltr" autoComplete="current-password" placeholder={t('pass')} aria-label={t('pass')} value={pass} onChange={e => setPass(e.target.value)} />
          <button className="big" disabled={busy || !email || !pass}>{t('signIn')}</button></form></section></>}
  </main>
}
function Account({ fire, who, out }: { fire: Fire; who: Who; out: () => void }) {
  const [pass, setPass] = useState(''), [msg, setMsg] = useState<Key | null>(null), [busy, setBusy] = useState(false)
  const save = async () => { setBusy(true); try { await fire.ownerSetPassword(pass); setPass(''); setMsg('passSaved') } catch (e) { setMsg(String((e as { code?: string }).code).includes('recent') ? 'passAgain' : 'saveFail') } setBusy(false) }
  return <details><summary>{t('account')}</summary><p className="hint">{t('passNote')}</p>
    <form onSubmit={e => { e.preventDefault(); void save() }}><input type="password" id="newpass" dir="ltr" autoComplete="new-password" minLength={12} placeholder={t(who.hasPassword ? 'passChange' : 'passNew')} aria-label={t('passNew')} value={pass} onChange={e => setPass(e.target.value)} /><button disabled={busy || pass.length < 12}>{t('keep')}</button></form>
    {msg && <p role="status">{t(msg)}</p>}<button className="ghost" onClick={out}>{t('signOut')}</button></details>
}
