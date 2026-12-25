import { useEffect, useMemo, useState } from 'react'
import type { Row } from '../net/account'
import { CATEGORIES, type Category, type Choice, type Estimate } from '../engine/types'
import { KEYS, ar, t, type Key } from '../i18n/ar'
import { COLOR_DEFAULTS, FEATURES, GROUPS, LISTS, RULES, normalize, question, setLive, useLive, type ListName, type Live, type Rule, type SoundKey } from '../live'
import { BANK } from '../questions/ar'
import { Icon } from './art'
import { levelOf } from '../levels'
import { FREE, ITEMS, SHELVES, itemName, price } from '../shop'
import { SOUND_NAMES, play, refreshSea, wake } from './sound'

const TABS = ['notes', 'texts', 'rules', 'questions', 'sounds', 'look', 'shop', 'switches', 'players'] as const
const same = (a: Live, b: Live) => JSON.stringify(a) === JSON.stringify(b)

/** The owner's control panel. `save` is where the changes go; the server decides again who may write there. */
export function Owner({ save, back, local, extra }: { extra?: React.ReactNode; save: (v: Live) => Promise<void>; back: () => void; local: boolean }) {
  const live = useLive(), [saved, setSaved] = useState(live), [before, setBefore] = useState<Live | null>(null)
  const [tab, setTab] = useState<(typeof TABS)[number]>('notes'), [msg, setMsg] = useState<Key | null>(null), [busy, setBusy] = useState(false)
  const put = (p: Partial<Live>) => { setMsg(null); setLive({ ...live, ...p }); refreshSea() }
  const dirty = !same(live, saved)
  const publish = async (v: Live) => { setBusy(true); try { await save(v); setBefore(saved); setSaved(v); setLive(v); setMsg(local ? 'publishedHere' : 'published') } catch { setMsg('saveFail') } setBusy(false) }
  return <main className="owner">
    <header><h1>{t('owner')}</h1><button className="ghost" onClick={() => { setLive(saved); refreshSea(); back() }}>{t('menu')}</button></header>
    <nav className="tabs">{TABS.filter(x => x !== 'players' || !local).map(x => <button key={x} aria-pressed={tab === x} onClick={() => { wake(); setTab(x) }}>{t(`tab_${x}` as Key)}</button>)}</nav>
    {tab === 'notes' && <Notes live={live} put={put} />}
    {tab === 'sounds' && <Sounds live={live} put={put} />}
    {tab === 'rules' && <section><p className="hint">{t('rulesHint')}</p>{Object.entries(GROUPS).map(([g, keys]) => <details key={g} open={g === 'war'}><summary>{t(`g_${g}` as Key)}</summary>{(keys as readonly Rule[]).map(k => <Range key={k} label={t(`r_${k}` as Key)} value={live.rules[k]} lo={RULES[k][1]} hi={RULES[k][2]} def={RULES[k][0]} set={v => put({ rules: { ...live.rules, [k]: v } })} />)}</details>)}</section>}
    {tab === 'questions' && <Questions live={live} put={put} />}
    {tab === 'texts' && <Texts live={live} put={put} />}
    {tab === 'look' && <Look live={live} put={put} />}
    {tab === 'shop' && <Goods live={live} put={put} />}
    {tab === 'players' && <Players />}
    {tab === 'switches' && <section>{FEATURES.map(k => <Switch key={k} label={t(`f_${k}` as Key)} on={live.features[k]} set={v => put({ features: { ...live.features, [k]: v } })} />)}{extra}</section>}
    <footer>
      {msg && <p role="status">{t(msg)}</p>}
      <div className="two"><button className="big" disabled={!dirty || busy} onClick={() => publish(normalize(live))}>{t(busy ? 'saving' : local ? 'publishHere' : 'publish')}</button>
        {dirty ? <button className="ghost" onClick={() => { setLive(saved); refreshSea() }}>{t('discard')}</button> : before ? <button className="ghost" disabled={busy} onClick={() => publish(before)}>{t('undo')}</button> : <button className="ghost" onClick={() => put(normalize({ hidden: live.hidden, extra: live.extra }))}>{t('defaults')}</button>}</div>
    </footer>
  </main>
}
type Part = { live: Live; put: (p: Partial<Live>) => void }

/** A number with − and +, a slider and its original value. Typing is checked when the box loses focus. */
function Range({ label, value, lo, hi, def, set, unit = '' }: { label: string; value: number; lo: number; hi: number; def: number; set: (v: number) => void; unit?: string }) {
  const [typed, setTyped] = useState<string | null>(null), step = hi > 400 ? 10 : 1, fit = (v: number) => set(Math.max(lo, Math.min(hi, v)))
  return <div className="range"><label>{label}{value !== def && <button className="link" onClick={() => set(def)}>{t('original')} {def}{unit}</button>}</label>
    <input type="range" aria-label={label} min={lo} max={hi} step={step} value={value} onChange={e => set(+e.target.value)} />
    <span><button aria-label={`${label} −`} onClick={() => fit(value - step)}>−</button><input inputMode="numeric" aria-label={label} value={typed ?? `${value}`} onChange={e => setTyped(e.target.value.replace(/\D/g, ''))} onBlur={() => { if (typed) fit(+typed); setTyped(null) }} /><button aria-label={`${label} +`} onClick={() => fit(value + step)}>+</button></span></div>
}
const Switch = ({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) => <label className="switch"><span>{label}</span><input type="checkbox" role="switch" checked={on} onChange={e => set(e.target.checked)} /><i /></label>

function Notes({ live, put }: Part) {
  return <section>
    <label className="field">{t('notice')}<textarea rows={2} maxLength={140} value={live.notice} placeholder={t('noticeHint')} onChange={e => put({ notice: e.target.value })} /></label>
    {LISTS.map(k => <List key={k} name={k} items={live.lists[k]} set={v => put({ lists: { ...live.lists, [k]: v } })} />)}
  </section>
}
function List({ name, items, set }: { name: ListName; items: string[]; set: (v: string[]) => void }) {
  const [val, setVal] = useState(''), [edit, setEdit] = useState<string | null>(null), max = name === 'blocked' ? 30 : 60
  const add = () => { const v = val.trim(); if (!v) return; set(edit === null ? [...items.filter(x => x !== v), v] : items.map(x => (x === edit ? v : x))); setVal(''); setEdit(null) }
  return <details open={name === 'phrases'}><summary>{t(`l_${name}` as Key)} <b>{items.length}</b></summary>
    <ul>{items.map((x, i) => <li key={x}><button className="word" onClick={() => { setVal(x); setEdit(x) }}>{x}</button>
      <button aria-label={t('up')} disabled={!i} onClick={() => set(items.map((y, j) => (j === i - 1 ? x : j === i ? items[i - 1] : y)))}><Icon d="M12 19V5M6 11l6-6 6 6" /></button>
      <button aria-label={t('remove')} disabled={items.length < 2 && name !== 'blocked'} onClick={() => set(items.filter(y => y !== x))}><Icon d="M6 6l12 12M18 6L6 18" /></button></li>)}</ul>
    <form onSubmit={e => { e.preventDefault(); add() }}><input id={`add-${name}`} value={val} maxLength={max} placeholder={t(name === 'blocked' ? 'addWord' : 'addLine')} aria-label={t('addLine')} onChange={e => setVal(e.target.value)} /><button disabled={!val.trim()}>{t(edit === null ? 'add' : 'change')}</button></form>
  </details>
}
function Sounds({ live, put }: Part) {
  const s = live.sound, set = (p: Partial<Live['sound']>) => put({ sound: { ...s, ...p } }), one = (k: SoundKey, p: Partial<Live['sound']['each'][SoundKey]>) => set({ each: { ...s.each, [k]: { ...s.each[k], ...p } } })
  return <section>
    <Range label={t('master')} value={s.master} lo={0} hi={150} def={100} unit="%" set={master => set({ master })} />
    <Switch label={t('music')} on={s.music} set={music => set({ music })} />
    <Range label={t('musicVol')} value={s.musicVol} lo={0} hi={100} def={40} unit="%" set={musicVol => set({ musicVol })} />
    <fieldset className="seg"><legend>{t('style')}</legend>{(['soft', 'clear', 'arcade'] as const).map(k => <label key={k}><input type="radio" name="style" checked={s.style === k} onChange={() => set({ style: k })} /><span>{t(`s_${k}` as Key)}</span></label>)}</fieldset>
    {SOUND_NAMES.map(k => <details key={k}><summary>{t(`n_${k}` as Key)}{!s.each[k].on && <b>{t('off')}</b>}<button className="try" aria-label={`${t('listen')}: ${t(`n_${k}` as Key)}`} onClick={e => { e.preventDefault(); wake(); play(k, true) }}><Icon d="M7 4l13 8-13 8Z" /></button></summary>
      <Switch label={t('enabled')} on={s.each[k].on} set={on => one(k, { on })} />
      <Range label={t('volume')} value={s.each[k].vol} lo={0} hi={200} def={100} unit="%" set={vol => one(k, { vol })} />
      <Range label={t('pitch')} value={s.each[k].pitch} lo={50} hi={200} def={100} unit="%" set={pitch => one(k, { pitch })} /></details>)}
  </section>
}
/** Every word of the game, and the names of captains and regions. */
function Texts({ live, put }: Part) {
  const [find, setFind] = useState(''), [more, setMore] = useState(30)
  const keys = KEYS.filter(k => !find || ar[k].includes(find) || (live.texts[k] ?? '').includes(find))
  const names = (k: 'captains' | 'regions', title: Key, max: number) => <details><summary>{t(title)}</summary>{live[k].map((n, i) => <input key={i} aria-label={`${t(title)} ${i + 1}`} defaultValue={n} maxLength={max} onBlur={e => { if (e.target.value.trim() !== n) put({ [k]: live[k].map((x, j) => (j === i ? e.target.value : x)) }) }} />)}</details>
  return <section><p className="hint">{t('textsHint')}</p>{names('captains', 'capNames', 14)}{names('regions', 'regNames', 40)}
    <input id="findtext" value={find} placeholder={t('findText')} aria-label={t('findText')} onChange={e => { setFind(e.target.value); setMore(30) }} />
    {keys.slice(0, more).map(k => { const own = live.texts[k], drop = () => { const x = { ...live.texts }; delete x[k]; put({ texts: x }) }; return <div key={k + (own ?? '')} className="line"><textarea rows={ar[k].length > 45 ? 3 : 1} maxLength={300} aria-label={ar[k]} defaultValue={own ?? ar[k]} onBlur={e => { const v = e.target.value.trim(); if (v !== (own ?? ar[k])) { if (!v || v === ar[k]) drop(); else put({ texts: { ...live.texts, [k]: v } }) } }} />{own && <button className="link" onClick={drop}>{t('original')}: {ar[k]}</button>}</div> })}
    {keys.length > more && <button className="ghost" onClick={() => setMore(more + 60)}>{t('more')}</button>}</section>
}
function Look({ live, put }: Part) {
  return <section><p className="hint">{t('lookHint')}</p>{live.colors.map((c, i) => <div key={i} className="paint"><label>{i < 5 ? t(`k${i}` as Key) : t('capColor', { p: live.captains[i - 5] })}<input type="color" value={c} onChange={e => put({ colors: live.colors.map((x, j) => (j === i ? e.target.value : x)) })} /></label>{c !== COLOR_DEFAULTS[i] && <button className="link" onClick={() => put({ colors: live.colors.map((x, j) => (j === i ? COLOR_DEFAULTS[i] : x)) })}>{t('original')}</button>}</div>)}</section>
}
/** What the shop shows. Hiding an item never takes it from the players who bought it. */
function Goods({ live, put }: Part) {
  return <section><p className="hint">{t('shopOwner')}</p>{SHELVES.map(s => { const all = ITEMS.filter(i => i.shelf === s && !FREE.includes(i.id)), off = live.shopOff; return <details key={s}><summary>{t(`sh_${s}` as Key)} <b>{all.filter(i => !off.includes(i.id)).length}</b></summary>{all.map(i => <Switch key={i.id} label={`${itemName(i.id)} · ${price(i.id)}`} on={!off.includes(i.id)} set={v => put({ shopOff: v ? off.filter(x => x !== i.id) : [...off, i.id] })} />)}</details> })}</section>
}
/** Players with an account. This list is read and changed directly on the server, not with "publish". */
function Players() {
  const [rows, setRows] = useState<Row[] | null>(null), [find, setFind] = useState(''), [msg, setMsg] = useState<Key | null>(null), [open, setOpen] = useState<string | null>(null), [oil, setOil] = useState('')
  const load = () => { setMsg(null); import('../net/account').then(a => a.players()).then(setRows, () => setMsg('netFail')) }
  useEffect(load, [])
  const save = async (r: Row) => { try { await (await import('../net/account')).setOil(r.id, +oil); setRows(rows!.map(x => (x.id === r.id ? { ...x, oil: +oil } : x))); setOpen(null); setMsg('saved') } catch { setMsg('saveFail') } }
  const drop = async (r: Row) => { try { await (await import('../net/account')).dropPhoto(r.id); setRows(rows!.map(x => (x.id === r.id ? { ...x, pic: undefined } : x))); setMsg('saved') } catch { setMsg('saveFail') } }
  const shown = rows?.filter(r => !find || r.name.includes(find)) ?? []
  return <section><p className="hint">{t('playersHint')}</p><div className="search"><input value={find} placeholder={t('name')} aria-label={t('name')} onChange={e => setFind(e.target.value)} /><button className="ghost" onClick={load}>{t('refresh')}</button></div>
    {msg && <p role="status">{t(msg)}</p>}{!rows && !msg && <p>{t('connecting')}</p>}{rows && !rows.length && <p>{t('noPlayers')}</p>}
    <ul className="qs">{shown.map(r => <li key={r.id}>{open === r.id ? <form className="oilform" onSubmit={e => { e.preventDefault(); void save(r) }}><input inputMode="numeric" autoFocus aria-label={t('giveOil', { p: r.name })} value={oil} onChange={e => setOil(e.target.value.replace(/\D/g, '').slice(0, 7))} /><button disabled={!oil}>{t('keep')}</button></form> : <button className="word" onClick={() => { setOpen(r.id); setOil(`${r.oil}`) }}><b>{r.name}</b><small>{t('level_')} {levelOf(r.xp).level} · {t('oil')} {r.oil} · {t('games')} {r.games} · {t('wins')} {r.wins}</small></button>}{r.pic && <><img className="facepic" src={r.pic} alt="" /><button onClick={() => void drop(r)}>{t('dropPic')}</button></>}</li>)}</ul></section>
}
type Draft = { id: string; type: 'mcq' | 'est'; cat: Category; diff: number; text: string; right: string; w1: string; w2: string; w3: string; answer: string; unit: string; fact: string; from?: string }
const blank = (): Draft => ({ id: `x-${Date.now().toString(36)}`, type: 'mcq', cat: 'geo', diff: 2, text: '', right: '', w1: '', w2: '', w3: '', answer: '', unit: '', fact: '' })
function Questions({ live, put }: Part) {
  const [find, setFind] = useState(''), [cat, setCat] = useState<Category | ''>(''), [d, setD] = useState<Draft | null>(null), [bad, setBad] = useState(false), [more, setMore] = useState(25)
  const all = useMemo(() => [...[...live.extra].reverse(), ...BANK.mcq, ...BANK.est], [live.extra])
  const shown = all.filter(q => (!cat || q.cat === cat) && (!find || q.text.includes(find)))
  const open = (q: Choice | Estimate) => { const own = q.id.startsWith('x-'); setBad(false); setD({ ...blank(), ...(own ? { id: q.id } : { from: q.id }), type: q.type, cat: q.cat, diff: q.diff, text: q.text, fact: q.fact, ...(q.type === 'mcq' ? { right: q.right, w1: q.wrong[0], w2: q.wrong[1], w3: q.wrong[2] } : { answer: `${q.answer}`, unit: q.unit }) }); scrollTo(0, 0) }
  const keep = () => {
    if (!d) return
    const q = question({ ...d, wrong: [d.w1, d.w2, d.w3], answer: d.answer === '' ? null : +d.answer }); if (!q) return setBad(true)
    put({ extra: [...live.extra.filter(x => x.id !== q.id), q], hidden: d.from && !live.hidden.includes(d.from) ? [...live.hidden, d.from] : live.hidden }); setD(null)
  }
  const F = (k: keyof Draft, label: Key, max: number, numeric = false) => <label className="field">{t(label)}<input value={`${d![k] ?? ''}`} maxLength={max} inputMode={numeric ? 'numeric' : undefined} onChange={e => setD({ ...d!, [k]: numeric ? e.target.value.replace(/\D/g, '') : e.target.value })} /></label>
  const topics = <details><summary>{t('cats')} <b>{CATEGORIES.filter(c => live.cats[c]).length}</b></summary>{CATEGORIES.map(c => <Switch key={c} label={t(c)} on={live.cats[c]} set={v => put({ cats: { ...live.cats, [c]: v } })} />)}</details>
  if (d) return <section className="draftq">
    <div className="seg">{(['mcq', 'est'] as const).map(k => <label key={k}><input type="radio" name="kind" checked={d.type === k} onChange={() => setD({ ...d, type: k })} /><span>{t(`k_${k}` as Key)}</span></label>)}</div>
    <label className="field">{t('qText')}<textarea rows={2} maxLength={160} value={d.text} onChange={e => setD({ ...d, text: e.target.value })} /></label>
    {d.type === 'mcq' ? <>{F('right', 'qRight', 40)}{F('w1', 'qWrong', 40)}{F('w2', 'qWrong', 40)}{F('w3', 'qWrong', 40)}</> : <>{F('answer', 'qAnswer', 8, true)}{F('unit', 'qUnit', 16)}</>}
    {F('fact', 'qFact', 160)}
    <label className="field">{t('qCat')}<select value={d.cat} onChange={e => setD({ ...d, cat: e.target.value as Category })}>{CATEGORIES.map(c => <option key={c} value={c}>{t(c)}</option>)}</select></label>
    <Range label={t('qDiff')} value={d.diff} lo={1} hi={5} def={2} set={diff => setD({ ...d, diff })} />
    {bad && <p className="oops" role="alert">{t('qBad')}</p>}
    <div className="two"><button className="big" onClick={keep}>{t('qSave')}</button><button className="ghost" onClick={() => setD(null)}>{t('cancel')}</button></div></section>
  return <section><button className="big" onClick={() => { setBad(false); setD(blank()) }}>{t('qNew')}</button>{topics}
    <div className="search"><input id="find" value={find} placeholder={t('search')} aria-label={t('search')} onChange={e => { setFind(e.target.value); setMore(25) }} /><select aria-label={t('qCat')} value={cat} onChange={e => { setCat(e.target.value as Category | ''); setMore(25) }}><option value="">{t('all')}</option>{CATEGORIES.map(c => <option key={c} value={c}>{t(c)}</option>)}</select></div>
    <p className="hint">{t('qCount', { n: shown.length, m: live.hidden.length })}</p>
    <ul className="qs">{shown.slice(0, more).map(q => { const own = q.id.startsWith('x-'), off = live.hidden.includes(q.id); return <li key={q.id} className={off ? 'off' : ''}><button className="word" onClick={() => open(q)}><b>{q.text}</b><small>{t(q.cat)} · {q.type === 'mcq' ? q.right : `${q.answer} ${q.unit}`}{own ? ` · ${t('mine')}` : ''}</small></button>
      <button onClick={() => put({ hidden: off ? live.hidden.filter(x => x !== q.id) : [...live.hidden, q.id] })}>{t(off ? 'show' : 'hide')}</button>{own && <button aria-label={t('remove')} onClick={() => put({ extra: live.extra.filter(x => x.id !== q.id), hidden: live.hidden.filter(x => x !== q.id) })}><Icon d="M6 6l12 12M18 6L6 18" /></button>}</li> })}</ul>
    {shown.length > more && <button className="ghost" onClick={() => setMore(more + 50)}>{t('more')}</button>}</section>
}
