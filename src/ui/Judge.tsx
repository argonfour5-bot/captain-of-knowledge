import { useEffect, useState } from 'react'
import type { Ban } from '../net/account'
import type { Card, Report } from '../net/social'
import { t } from '../i18n/ar'
import { emoteOf } from '../shop'
import { Dialog } from './Dialog'
import { Emote } from './shopart'
import { wake } from './sound'

const api = () => import('../net/social')
const day = (at: number) => new Date(at).toLocaleDateString('ar', { day: 'numeric', month: 'long', year: 'numeric' })
export const banText = (b: Ban) => (b.until ? t('banUntil', { n: day(b.until) }) : t('banEver'))

/** Close an account for some days or for ever, open it again, or wipe it. */
export function Judge({ id, name, now, changed, erased }: { id: string; name: string; now?: Ban; changed: (b?: Ban) => void; erased?: () => void }) {
  const [days, setDays] = useState(7), [why, setWhy] = useState(''), [sure, setSure] = useState<'ban' | 'erase' | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState(false)
  const act = async (f: (a: Awaited<ReturnType<typeof api>>) => Promise<void>) => { wake(); setBusy(true); setErr(false); try { await f(await api()) } catch { setErr(true) } setBusy(false); setSure(null) }
  return <div className="judge">{err && <p className="oops" role="alert">{t('saveFail')}</p>}
    {now ? <><p className="oops">{banText(now)}{now.why && `: ${now.why}`}</p><button className="big" disabled={busy} onClick={() => void act(async a => { await a.unban(id); changed() })}>{t('banOff')}</button></> : <>
      <div className="seg">{[1, 7, 30, 0].map(n => <label key={n}><input type="radio" name={`ban${id}`} checked={days === n} onChange={() => { setDays(n); setSure(null) }} /><span>{t(n ? (n === 1 ? 'banDay' : 'banDays') : 'banAlways', { n })}</span></label>)}</div>
      <label className="field">{t('banWhy')}<input value={why} maxLength={100} onChange={e => setWhy(e.target.value)} /></label>
      <button className={`big${sure === 'ban' ? ' hot' : ''}`} disabled={busy} onClick={() => (sure === 'ban' ? void act(async a => changed(await a.ban(id, days, why))) : setSure('ban'))}>{t(sure === 'ban' ? 'banSure' : 'ban', { p: name })}</button></>}
    {erased && (sure === 'erase' ? <><p className="oops">{t('eraseWarn', { p: name })}</p><div className="two"><button className="big hot" disabled={busy} onClick={() => void act(async a => { if (!now) await a.ban(id, 0, why); await a.erase(id); erased() })}>{t('eraseSure')}</button><button className="ghost" onClick={() => setSure(null)}>{t('cancel')}</button></div></> : <button className="link" disabled={busy} onClick={() => setSure('erase')}>{t('wipe')}</button>)}</div>
}
/** The reported conversation, as both players saw it. */
function Read({ r, tag, close }: { r: Report; tag: (id: string) => string; close: () => void }) {
  const [list, setList] = useState<{ id: string; from: string; text: string; at: number }[] | null>(null), [err, setErr] = useState(false)
  useEffect(() => { api().then(a => a.readTalk(r.from, r.about)).then(setList, () => setErr(true)) }, [])
  return <Dialog title={t('readTalk')} close={close}><p className="tip">{t('readKey', { p: tag(r.about) })}</p>{err && <p className="oops">{t('netFail')}</p>}{!list && !err && <p>{t('connecting')}</p>}{list && !list.length && <p>{t('readNone')}</p>}
    <div className="msgs evidence">{list?.map(m => { const f = emoteOf(m.text); return <div key={m.id} className={m.from === r.about ? 'mine' : ''}><small>{tag(m.from)} · {new Date(m.at).toLocaleString('ar', { day: 'numeric', month: 'numeric', hour: 'numeric', minute: '2-digit' })}</small><span className={f ? 'face' : ''} dir="auto">{f ? <Emote id={f} /> : m.text}</span></div> })}</div></Dialog>
}
/** What players reported: read the conversation, decide, and close the report. */
export function Reports({ bans, setBan }: { bans: Record<string, Ban>; setBan: (id: string, b?: Ban) => void }) {
  const [list, setList] = useState<Report[] | null>(null), [who, setWho] = useState<Record<string, Card>>({}), [err, setErr] = useState(false), [read, setRead] = useState<Report | null>(null), [open, setOpen] = useState('')
  const load = () => { setErr(false); api().then(async a => { const r = await a.reports(); setList(r); const c = await a.cardsOf([...new Set(r.flatMap(x => [x.from, x.about]))].slice(0, 60)); setWho(Object.fromEntries(c.map(x => [x.id, x]))) }).catch(() => setErr(true)) }
  useEffect(load, [])
  const tag = (id: string) => (who[id] ? `${who[id].name} @${who[id].user}` : t('noCard', { n: id.slice(0, 6) }))
  return <section className="reports"><h2>{t('reports')}{!!list?.length && <i className="count">{list.length}</i>}</h2>{err && <p className="oops">{t('netFail')}</p>}{list && !list.length && <p>{t('noReports')}</p>}
    <ul className="people">{list?.map(r => <li key={r.id}><p><b>{tag(r.about)}</b>{bans[r.about] && <em> · {t('isBanned')}</em>}<br />{r.text}</p><small>{t('reportBy', { p: tag(r.from) })} · {day(r.at)}</small>
      <div className="two"><button className="ghost" onClick={() => setRead(r)}>{t('readTalk')}</button><button className="ghost" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? '' : r.id)}>{t(bans[r.about] ? 'banOff' : 'banShort')}</button></div>
      {open === r.id && <Judge id={r.about} name={who[r.about]?.name ?? ''} now={bans[r.about]} changed={b => { setBan(r.about, b); setOpen('') }} />}
      <button className="link" onClick={() => void api().then(a => a.dropReport(r.id)).then(() => setList(l => l!.filter(x => x.id !== r.id)), () => setErr(true))}>{t('reportDone')}</button></li>)}</ul>{read && <Read r={read} tag={tag} close={() => setRead(null)} />}</section>
}
/** What a player sees when his account is closed. */
export function Closed({ ban, out }: { ban: Ban; out: () => void }) {
  return <main className="room closed"><h1>{t('closedTitle')}</h1><p className="oops">{banText(ban)}</p>{ban.why && <p>{t('closedWhy', { n: ban.why })}</p>}<p>{t('closedNote')}</p><button className="ghost" onClick={out}>{t('signOut')}</button></main>
}
