import { useEffect, useMemo, useState } from 'react'
import { CATEGORIES, type Category, type Choice, type Estimate } from '../engine/types'
import { KEYS, ar, t, type Key } from '../i18n/ar'
import { COLOR_DEFAULTS, FEATURES, GROUPS, LISTS, RULES, normalize, question, setLive, useLive, type ListName, type Live, type Rule, type SoundKey } from '../live'
import { BANK } from '../questions/ar'
import { Drop, Icon } from './art'
import { Players } from './Players'
import { taskText, today } from '../daily'
import { TASKS, taskById, threeOf, type Task } from '../tasks'
import { Codes } from './Codes'
import { EARNED, FREE, ITEMS, SHELVES, itemName, stepPrice } from '../shop'
import { Flagged } from './FlagQ'
import { SOUND_NAMES, play, refreshSea, setPlace, wake } from './sound'

const TABS = ['notes', 'texts', 'rules', 'questions', 'sounds', 'look', 'shop', 'tasks', 'switches', 'players', 'codes'] as const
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
    <nav className="tabs">{TABS.filter(x => (x !== 'players' && x !== 'codes') || !local).map(x => <button key={x} aria-pressed={tab === x} onClick={() => { wake(); setTab(x) }}>{t(`tab_${x}` as Key)}</button>)}</nav>
    {tab === 'notes' && <Notes live={live} put={put} />}
    {tab === 'sounds' && <Sounds live={live} put={put} />}
    {tab === 'rules' && <section><p className="hint">{t('rulesHint')}</p>{Object.entries(GROUPS).map(([g, keys]) => <details key={g} open={g === 'war'}><summary>{t(`g_${g}` as Key)}</summary>{(keys as readonly Rule[]).map(k => <Range key={k} label={t(`r_${k}` as Key)} value={live.rules[k]} lo={RULES[k][1]} hi={RULES[k][2]} def={RULES[k][0]} set={v => put({ rules: { ...live.rules, [k]: v } })} />)}</details>)}</section>}
    {tab === 'questions' && <Questions live={live} put={put} local={local} />}
    {tab === 'texts' && <Texts live={live} put={put} />}
    {tab === 'look' && <Look live={live} put={put} />}
    {tab === 'shop' && <Goods live={live} put={put} />}
    {tab === 'tasks' && <Plan live={live} put={put} />}
    {tab === 'players' && <Players />}{tab === 'codes' && <Codes />}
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
  const [hear, setHear] = useState<'menu' | 'match'>('menu'); useEffect(() => () => setPlace('menu'), [])
  return <section>
    <Range label={t('master')} value={s.master} lo={0} hi={150} def={100} unit="%" set={master => set({ master })} />
    <fieldset className="seg"><legend>{t('hear')}</legend>{(['menu', 'match'] as const).map(k => <label key={k}><input type="radio" name="hear" checked={hear === k} onChange={() => { wake(); setHear(k); setPlace(k) }} /><span>{t(k === 'menu' ? 'hearMenu' : 'hearSea')}</span></label>)}</fieldset>
    <Switch label={t('menuMusic')} on={s.menu} set={menu => set({ menu })} />
    <Range label={t('menuVol')} value={s.menuVol} lo={0} hi={100} def={45} unit="%" set={menuVol => set({ menuVol })} />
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
  return <section><p className="hint">{t('shopOwner')}</p>{SHELVES.map(s => { const all = ITEMS.filter(i => i.shelf === s && !FREE.includes(i.id)), off = live.shopOff; return <details key={s}><summary>{t(`sh_${s}` as Key)} <b>{all.filter(i => !off.includes(i.id)).length}</b></summary>{all.map(i => { const own = live.prices[i.id], step = stepPrice(i.id, live.rules), set = (v?: number) => { const x = { ...live.prices }; if (v && v !== step) x[i.id] = v; else delete x[i.id]; put({ prices: x }) }; return <div key={i.id} className={`ware${own ? ' own' : ''}`}><Switch label={itemName(i.id)} on={!off.includes(i.id)} set={v => put({ shopOff: v ? off.filter(x => x !== i.id) : [...off, i.id] })} />{!EARNED.includes(i.id) && <span><Drop /><input key={own ?? step} inputMode="numeric" aria-label={t('ownPrice', { n: itemName(i.id) })} defaultValue={own ?? step} onFocus={e => e.target.select()} onBlur={e => { const v = Math.min(100000, +e.target.value.replace(/\D/g, '')); if (v !== (own ?? step)) set(v) }} />{own && <button className="link" onClick={() => set()}>{t('stepPrice', { n: step })}</button>}</span>}</div> })}</details> })}</section>
}
/** The three tasks of each day: today and the six days after it. */
function Plan({ live, put }: Part) {
  const now = today(), [day, setDay] = useState(now), [pick, setPick] = useState<string[] | null>(null), p = live.tasks, own = p.plan[day], ids = pick ?? threeOf(day, p).map(x => x.id)
  const save = (x?: string[]) => { const plan = Object.fromEntries(Object.entries(p.plan).filter(([d]) => +d >= now - 1 && +d !== day)); if (x) plan[day] = x; put({ tasks: { ...p, plan } }) }
  // Two or fewer are only a draft on this page. The third one makes the choice count.
  const toggle = (id: string) => { const x = ids.includes(id) ? ids.filter(i => i !== id) : [...ids, id]; if (x.length === 3) { setPick(null); save(x) } else setPick(x) }
  const mixUp = () => { const out: Task[] = []; for (const tier of [0, 1, 2]) { const pool = TASKS.filter(x => x.tier === tier && !p.off.includes(x.id) && !ids.includes(x.id) && !out.some(o => o.k === x.k)), all = pool.length ? pool : TASKS.filter(x => !out.some(o => o.k === x.k)); out.push(all[Math.floor(Math.random() * all.length)]) } setPick(null); save(out.map(x => x.id)) }
  const name = (d: number) => (d === now ? t('planToday') : d === now + 1 ? t('planTomorrow') : new Date(Date.now() + (d - now) * 86400000).toLocaleDateString('ar', { weekday: 'long', day: 'numeric' }))
  const tag = (x: Task) => <em className={`m${x.tier * 2}`}>{t(`diff${x.tier}`)}</em>
  return <section className="plan"><p className="hint">{t('planHint')}</p>
    <nav className="days">{Array.from({ length: 7 }, (_, i) => now + i).map(d => <button key={d} aria-pressed={d === day} onClick={() => { setDay(d); setPick(null) }}><b>{name(d)}</b><small>{t(p.plan[d] ? 'planOwn' : 'planAuto')}</small></button>)}</nav>
    <h2>{t('planNow')}</h2><ul className="three">{ids.map(id => { const x = taskById(id)!; return <li key={id}><span>{t(...taskText(x))} {tag(x)}</span><button aria-label={t('remove')} onClick={() => toggle(id)}><Icon d="M6 6l12 12M18 6L6 18" /></button></li> })}</ul>
    {ids.length < 3 ? <p className="cta" role="status">{t('planLeft', { n: 3 - ids.length })}</p> : <p className="hint">{t('planSwap')}{day === now && ` ${t('planPaid')}`}</p>}
    <div className="two"><button className="ghost" onClick={mixUp}>{t('planMix')}</button><button className="ghost" disabled={!own && !pick} onClick={() => { setPick(null); save() }}>{t('planBack')}</button></div>
    <h2>{t('planAll')} ({TASKS.length})</h2><ul className="tasklist">{TASKS.map(x => { const on = ids.includes(x.id); return <li key={x.id}><button aria-pressed={on} disabled={!on && ids.length > 2} onClick={() => toggle(x.id)}><span>{t(...taskText(x))}</span>{tag(x)}</button></li> })}</ul>
    <details><summary>{t('planChance')} <b>{TASKS.length - p.off.length}</b></summary><p className="hint">{t('planChanceHint')}</p>{TASKS.map(x => <Switch key={x.id} label={t(...taskText(x))} on={!p.off.includes(x.id)} set={v => put({ tasks: { ...p, off: v ? p.off.filter(i => i !== x.id) : [...p.off, x.id] } })} />)}</details>
    <Range label={t('r_task')} value={live.rules.task} lo={RULES.task[1]} hi={RULES.task[2]} def={RULES.task[0]} set={v => put({ rules: { ...live.rules, task: v } })} /></section>
}
type Draft = { id: string; type: 'mcq' | 'est'; cat: Category; diff: number; text: string; right: string; w1: string; w2: string; w3: string; answer: string; unit: string; fact: string; from?: string }
const blank = (): Draft => ({ id: `x-${Date.now().toString(36)}`, type: 'mcq', cat: 'geo', diff: 2, text: '', right: '', w1: '', w2: '', w3: '', answer: '', unit: '', fact: '' })
function Questions({ live, put, local }: Part & { local: boolean }) {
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
  return <section><button className="big" onClick={() => { setBad(false); setD(blank()) }}>{t('qNew')}</button>{!local && <Flagged live={live} put={put} open={open} />}{topics}
    <div className="search"><input id="find" value={find} placeholder={t('search')} aria-label={t('search')} onChange={e => { setFind(e.target.value); setMore(25) }} /><select aria-label={t('qCat')} value={cat} onChange={e => { setCat(e.target.value as Category | ''); setMore(25) }}><option value="">{t('all')}</option>{CATEGORIES.map(c => <option key={c} value={c}>{t(c)}</option>)}</select></div>
    <p className="hint">{t('qCount', { n: shown.length, m: live.hidden.length })}</p>
    <ul className="qs">{shown.slice(0, more).map(q => { const own = q.id.startsWith('x-'), off = live.hidden.includes(q.id); return <li key={q.id} className={off ? 'off' : ''}><button className="word" onClick={() => open(q)}><b>{q.text}</b><small>{t(q.cat)} · {q.type === 'mcq' ? q.right : `${q.answer} ${q.unit}`}{own ? ` · ${t('mine')}` : ''}</small></button>
      <button onClick={() => put({ hidden: off ? live.hidden.filter(x => x !== q.id) : [...live.hidden, q.id] })}>{t(off ? 'show' : 'hide')}</button>{own && <button aria-label={t('remove')} onClick={() => put({ extra: live.extra.filter(x => x.id !== q.id), hidden: live.hidden.filter(x => x !== q.id) })}><Icon d="M6 6l12 12M18 6L6 18" /></button>}</li> })}</ul>
    {shown.length > more && <button className="ghost" onClick={() => setMore(more + 50)}>{t('more')}</button>}</section>
}
