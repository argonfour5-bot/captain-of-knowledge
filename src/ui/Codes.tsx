import { useEffect, useState } from 'react'
import type { GiftCode } from '../net/account'
import { t, type Key } from '../i18n/ar'
import { cleanGift } from '../daily'
import { FREE, ITEMS, SHELVES, itemName } from '../shop'
import { Drop } from './art'
import { gameUrl } from './native'

const DAYS = [1, 3, 7, 30]
const auto = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), b => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('')
/** Gift codes for posts: whoever writes the code gets the gift once. */
export function Codes() {
  const [list, setList] = useState<GiftCode[] | null>(null), [msg, setMsg] = useState<string | null>(null), [busy, setBusy] = useState(false), [sure, setSure] = useState<string | null>(null)
  const [code, setCode] = useState(''), [n, setN] = useState('200'), [item, setItem] = useState(''), [days, setDays] = useState(7), [max, setMax] = useState(''), [note, setNote] = useState('')
  const load = () => { import('../net/account').then(a => a.codes()).then(setList, () => setMsg(t('netFail'))) }
  useEffect(load, [])
  const act = async (f: (a: typeof import('../net/account')) => Promise<unknown>, ok: Key) => { setBusy(true); setMsg(null); try { await f(await import('../net/account')); setMsg(t(ok)); load() } catch { setMsg(t('saveFail')) } setBusy(false) }
  const post = (c: GiftCode) => `${t('codePost', { c: c.code })}${c.n ? `\n${t('codeOil', { n: c.n })}` : ''}${c.item ? `\n${itemName(c.item)}` : ''}\n${gameUrl()}#G-${c.code}`
  const taken = !!list?.some(c => c.code === code)
  return <section><p className="hint">{t('codesHint')}</p>
    <form className="person" onSubmit={e => { e.preventDefault(); void act(a => a.setCode({ code, n: Math.min(5000, +n || 0), item: item || undefined, until: Date.now() + days * 86400000, max: +max || 0, msg: note.trim() }), 'codeMade').then(() => setCode('')) }}>
      <label className="field">{t('codeName')}<span className="search"><input dir="ltr" value={code} maxLength={16} placeholder="CAPTAIN" onChange={e => setCode(cleanGift(e.target.value))} /><button type="button" className="ghost" onClick={() => setCode(`CAP${auto()}`)}>{t('codeAuto')}</button></span></label>
      <label className="field">{t('gOil')}<input inputMode="numeric" value={n} onChange={e => setN(e.target.value.replace(/\D/g, '').slice(0, 4))} /></label>
      <label className="field">{t('gItem')}<select value={item} onChange={e => setItem(e.target.value)}><option value="">{t('gNoItem')}</option>{SHELVES.map(s => <optgroup key={s} label={t(`sh_${s}` as Key)}>{ITEMS.filter(i => i.shelf === s && !FREE.includes(i.id)).map(i => <option key={i.id} value={i.id}>{itemName(i.id)}</option>)}</optgroup>)}</select></label>
      <fieldset className="seg"><legend>{t('codeDays')}</legend>{DAYS.map(d => <label key={d}><input type="radio" name="cdays" checked={days === d} onChange={() => setDays(d)} /><span>{d}</span></label>)}</fieldset>
      <label className="field">{t('codeMax')}<input inputMode="numeric" value={max} placeholder={t('codeNoMax')} onChange={e => setMax(e.target.value.replace(/\D/g, '').slice(0, 6))} /></label>
      <label className="field">{t('gMsg')}<input value={note} maxLength={120} onChange={e => setNote(e.target.value)} /></label>
      {taken && <p className="oops">{t('codeTaken')}</p>}
      <button className="big" disabled={busy || taken || code.length < 3 || (!+n && !item)}>{t(busy ? 'saving' : 'codeMake')}</button></form>
    {msg && <p className="cta" role="status">{msg}</p>}{!list && !msg && <p>{t('connecting')}</p>}{list && !list.length && <p>{t('codeNone')}</p>}
    <ul className="people">{list?.map(c => { const old = c.until < Date.now(), full = c.max > 0 && c.used >= c.max; return <li key={c.code}><div className="person"><h3 dir="ltr">{c.code}</h3><p>{c.n > 0 && <><Drop /> {c.n} </>}{c.item && itemName(c.item)}</p><small>{t('codeUses', { n: c.used })}{c.max > 0 && ` / ${c.max}`} · {t(old || full ? 'codeOver' : 'codeUntil', { d: new Date(c.until).toLocaleDateString('ar', { day: 'numeric', month: 'long' }) })}</small>
      <div className="two"><button className="big" onClick={() => { navigator.clipboard?.writeText(post(c)).then(() => setMsg(t('copied')), () => setMsg(post(c))) }}>{t('codeCopy')}</button><button className="ghost" disabled={busy} onClick={() => { if (sure !== c.code) return setSure(c.code); setSure(null); void act(a => a.dropCode(c.code), 'saved') }}>{t(sure === c.code ? 'codeSure' : 'remove')}</button></div></div></li> })}</ul></section>
}
