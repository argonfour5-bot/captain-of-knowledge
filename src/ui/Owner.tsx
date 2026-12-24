import { useMemo, useState } from 'react'
import { CATEGORIES, type Category, type Choice, type Estimate } from '../engine/types'
import { t, type Key } from '../i18n/ar'
import { FEATURES, LISTS, RULES, normalize, question, setLive, useLive, type ListName, type Live, type Rule, type SoundKey } from '../live'
import { BANK } from '../questions/ar'
import { Icon } from './art'
import { SOUND_NAMES, play, refreshSea, wake } from './sound'

const TABS = ['notes', 'sounds', 'rules', 'questions', 'switches'] as const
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
    <nav className="tabs">{TABS.map(x => <button key={x} aria-pressed={tab === x} onClick={() => { wake(); setTab(x) }}>{t(`tab_${x}` as Key)}</button>)}</nav>
    {tab === 'notes' && <Notes live={live} put={put} />}
    {tab === 'sounds' && <Sounds live={live} put={put} />}
    {tab === 'rules' && <section><p className="hint">{t('rulesHint')}</p>{(Object.keys(RULES) as Rule[]).map(k => <Range key={k} label={t(`r_${k}` as Key)} value={live.rules[k]} lo={RULES[k][1]} hi={RULES[k][2]} def={RULES[k][0]} set={v => put({ rules: { ...live.rules, [k]: v } })} />)}</section>}
    {tab === 'questions' && <Questions live={live} put={put} />}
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
  if (d) return <section className="draftq">
    <div className="seg">{(['mcq', 'est'] as const).map(k => <label key={k}><input type="radio" name="kind" checked={d.type === k} onChange={() => setD({ ...d, type: k })} /><span>{t(`k_${k}` as Key)}</span></label>)}</div>
    <label className="field">{t('qText')}<textarea rows={2} maxLength={160} value={d.text} onChange={e => setD({ ...d, text: e.target.value })} /></label>
    {d.type === 'mcq' ? <>{F('right', 'qRight', 40)}{F('w1', 'qWrong', 40)}{F('w2', 'qWrong', 40)}{F('w3', 'qWrong', 40)}</> : <>{F('answer', 'qAnswer', 8, true)}{F('unit', 'qUnit', 16)}</>}
    {F('fact', 'qFact', 160)}
    <label className="field">{t('qCat')}<select value={d.cat} onChange={e => setD({ ...d, cat: e.target.value as Category })}>{CATEGORIES.map(c => <option key={c} value={c}>{t(c)}</option>)}</select></label>
    <Range label={t('qDiff')} value={d.diff} lo={1} hi={5} def={2} set={diff => setD({ ...d, diff })} />
    {bad && <p className="oops" role="alert">{t('qBad')}</p>}
    <div className="two"><button className="big" onClick={keep}>{t('qSave')}</button><button className="ghost" onClick={() => setD(null)}>{t('cancel')}</button></div></section>
  return <section><button className="big" onClick={() => { setBad(false); setD(blank()) }}>{t('qNew')}</button>
    <div className="search"><input id="find" value={find} placeholder={t('search')} aria-label={t('search')} onChange={e => { setFind(e.target.value); setMore(25) }} /><select aria-label={t('qCat')} value={cat} onChange={e => { setCat(e.target.value as Category | ''); setMore(25) }}><option value="">{t('all')}</option>{CATEGORIES.map(c => <option key={c} value={c}>{t(c)}</option>)}</select></div>
    <p className="hint">{t('qCount', { n: shown.length, m: live.hidden.length })}</p>
    <ul className="qs">{shown.slice(0, more).map(q => { const own = q.id.startsWith('x-'), off = live.hidden.includes(q.id); return <li key={q.id} className={off ? 'off' : ''}><button className="word" onClick={() => open(q)}><b>{q.text}</b><small>{t(q.cat)} · {q.type === 'mcq' ? q.right : `${q.answer} ${q.unit}`}{own ? ` · ${t('mine')}` : ''}</small></button>
      <button onClick={() => put({ hidden: off ? live.hidden.filter(x => x !== q.id) : [...live.hidden, q.id] })}>{t(off ? 'show' : 'hide')}</button>{own && <button aria-label={t('remove')} onClick={() => put({ extra: live.extra.filter(x => x.id !== q.id), hidden: live.hidden.filter(x => x !== q.id) })}><Icon d="M6 6l12 12M18 6L6 18" /></button>}</li> })}</ul>
    {shown.length > more && <button className="ghost" onClick={() => setMore(more + 50)}>{t('more')}</button>}</section>
}
