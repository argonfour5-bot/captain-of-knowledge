import { useEffect, useState } from 'react'
import type { Ban, Row } from '../net/account'
import { Judge, Reports, banText } from './Judge'
import { t, type Key } from '../i18n/ar'
import { levelOf } from '../levels'
import { FREE, ITEMS, SHELVES, itemName } from '../shop'
import { Drop } from './art'
import { isBirthday } from './Present'

const WAYS = ['new', 'busy', 'away', 'born', 'ban'] as const
const DAY = 86400000
const AMOUNTS = [50, 100, 250, 500, 1000]
const WORDS: Key[] = ['w_play', 'w_born', 'w_thanks', 'w_back']

/** What goes in the gift. The same form is used for one player and for everybody in the list. */
function GiftForm({ rows, sent, fail }: { rows: Row[]; sent: (n: number, item: string) => void; fail: () => void }) {
  const [n, setN] = useState('100'), [item, setItem] = useState(''), [msg, setMsg] = useState(t(WORDS[0])), [sure, setSure] = useState(false), [busy, setBusy] = useState(false)
  const one = rows.length === 1 ? rows[0] : null, oil = Math.min(100000, +n || 0)
  useEffect(() => setSure(false), [n, item, msg, rows.length])
  const go = async () => { if (!sure) return setSure(true); setBusy(true); try { await (await import('../net/account')).sendGift(rows.map(r => r.id), { n: oil, msg, item: item || undefined }); sent(oil, item) } catch { setBusy(false); setSure(false); fail() } }
  return <div className="giftform">
    <div className="amounts">{AMOUNTS.map(a => <button key={a} aria-pressed={+n === a} onClick={() => setN(`${a}`)}><Drop />{a}</button>)}</div>
    <label className="field">{t('gOil')}<input inputMode="numeric" value={n} onChange={e => setN(e.target.value.replace(/\D/g, '').slice(0, 6))} /></label>
    <label className="field">{t('gItem')}<select value={item} onChange={e => setItem(e.target.value)}><option value="">{t('gNoItem')}</option>{SHELVES.map(s => <optgroup key={s} label={t(`sh_${s}` as Key)}>{ITEMS.filter(i => i.shelf === s && !FREE.includes(i.id) && !one?.own.includes(i.id)).map(i => <option key={i.id} value={i.id}>{itemName(i.id)}</option>)}</optgroup>)}</select></label>
    <label className="field">{t('gMsg')}<textarea rows={2} maxLength={120} value={msg} onChange={e => setMsg(e.target.value)} /></label>
    <div className="words">{WORDS.map(w => <button key={w} onClick={() => setMsg(t(w))}>{t(w)}</button>)}</div>
    <button className={`big${sure ? ' hot' : ''}`} disabled={busy || !rows.length || (!oil && !item)} onClick={go}>{busy ? t('saving') : sure ? t(one ? 'gSureOne' : 'gSureAll', { p: one?.name ?? '', n: rows.length }) : t('gSend')}</button>
  </div>
}
/** Players with an account. This list is read and changed directly on the server, not with "publish". */
export function Players() {
  const [rows, setRows] = useState<Row[] | null>(null), [find, setFind] = useState(''), [way, setWay] = useState<(typeof WAYS)[number]>('new'), [msg, setMsg] = useState<string | null>(null), [open, setOpen] = useState<string | null>(null), [oil, setOil] = useState(''), [bans, setBans] = useState<Record<string, Ban>>({})
  const say = (k: Key, v = {}) => setMsg(t(k, v))
  const load = () => { setMsg(null); import('../net/account').then(a => a.players()).then(setRows, () => say('netFail')); import('../net/social').then(a => a.bans()).then(setBans, () => {}) }
  const setBan = (id: string, b?: Ban) => setBans(all => { const x = { ...all }; if (b) x[id] = b; else delete x[id]; return x })
  useEffect(load, [])
  const patch = (ids: string[], f: (r: Row) => Row) => setRows(all => all!.map(x => (ids.includes(x.id) ? f(x) : x)))
  const act = async (f: (a: typeof import('../net/account')) => Promise<unknown>, then: () => void) => { try { await f(await import('../net/account')); then(); say('saved') } catch { say('saveFail') } }
  const base = (rows ?? []).filter(r => !find || r.name.includes(find) || r.user?.includes(find.toLowerCase().replace('@', '')))
  const shown = way === 'busy' ? [...base].sort((a, b) => b.games - a.games) : way === 'away' ? base.filter(r => Date.now() - r.at > 7 * DAY).sort((a, b) => a.at - b.at) : way === 'ban' ? base.filter(r => bans[r.id]) : way === 'born' ? base.filter(r => isBirthday(r.born)) : base
  const got = (rs: Row[]) => (n: number, item: string) => { patch(rs.map(r => r.id), r => ({ ...r, oil: r.oil + n, own: item && !r.own.includes(item) ? [...r.own, item] : r.own })); setOpen(null); say('gSent', { n: rs.length }) }
  return <><Reports bans={bans} setBan={setBan} /><section><p className="hint">{t('playersHint')}</p>
    <div className="search"><input value={find} placeholder={t('name')} aria-label={t('name')} onChange={e => setFind(e.target.value)} /><button className="ghost" onClick={load}>{t('refresh')}</button></div>
    <div className="seg">{WAYS.map(w => <label key={w}><input type="radio" name="way" checked={way === w} onChange={() => { setWay(w); setOpen(null) }} /><span>{t(`way_${w}`)}</span></label>)}</div>
    {msg && <p className="cta" role="status">{msg}</p>}{!rows && !msg && <p>{t('connecting')}</p>}{rows && !shown.length && <p>{t(rows.length ? 'nobody' : 'noPlayers')}</p>}
    {shown.length > 1 && <details className="all"><summary>{t('gAll', { n: shown.length })}</summary><GiftForm key={msg} rows={shown} sent={got(shown)} fail={() => say('gFail')} /></details>}
    <ul className="people">{shown.map(r => <li key={r.id}>
      <button className="word" aria-expanded={open === r.id} onClick={() => { setMsg(null); setOil(`${r.oil}`); setOpen(open === r.id ? null : r.id) }}>{r.pic && <img className="facepic" src={r.pic} alt="" />}<span><b>{r.name}{bans[r.id] && <em>{t('isBanned')}</em>}{isBirthday(r.born) && <em>{t('bornToday')}</em>}</b>{r.user && <small dir="ltr">@{r.user}</small>}<small>{t('level_')} {levelOf(r.xp).level} · {t('oil')} {r.oil} · {t('games')} {r.games} · {t('wins')} {r.wins}</small></span></button>
      {open === r.id && <div className="person"><h3>{t('gTo', { p: r.name })}</h3><GiftForm rows={[r]} sent={got([r])} fail={() => say('gFail')} />
        <details><summary>{t('setOil')}</summary><form className="oilform" onSubmit={e => { e.preventDefault(); void act(a => a.setOil(r.id, +oil), () => patch([r.id], x => ({ ...x, oil: +oil }))) }}><input inputMode="numeric" aria-label={t('giveOil', { p: r.name })} value={oil} onChange={e => setOil(e.target.value.replace(/\D/g, '').slice(0, 7))} /><button disabled={!oil}>{t('keep')}</button></form></details>
        {r.pic && <button className="ghost" onClick={() => void act(a => a.dropPhoto(r.id), () => patch([r.id], x => ({ ...x, pic: undefined })))}>{t('dropPic')}</button>}
        <details><summary>{bans[r.id] ? banText(bans[r.id]) : t('banShort')}</summary><Judge id={r.id} name={r.name} now={bans[r.id]} changed={b => setBan(r.id, b)} erased={() => { setRows(all => all!.filter(x => x.id !== r.id)); setOpen(null); say('erased') }} /></details></div>}
    </li>)}</ul></section></>
}
