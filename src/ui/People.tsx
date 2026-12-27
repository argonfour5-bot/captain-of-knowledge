import { useEffect, useRef, useState } from 'react'
import type { Profile } from '../net/account'
import type { Board, Box, Card, Chat, Msg, Tie } from '../net/social'
import { t, type Key } from '../i18n/ar'
import { live } from '../live'
import { levelOf } from '../levels'
import { EARNED, FREE, ITEMS, SHELVES, emoteOf, emoteText, itemName, price } from '../shop'
import { Captain, Drop, Icon } from './art'
import { Title } from './Account'
import { Dialog } from './Dialog'
import { Lv } from './Level'
import { Thing } from './Shop'
import { Emote, flagUri, hasFlag } from './shopart'
import { big } from './Goals'
import { play, wake } from './sound'

const api = () => import('../net/social')
const ON = 130000
const here = (c: { at: number }) => Date.now() - c.at < ON
/** Arab countries first, then all the others by their Arabic name. */
const ARAB = 'LB SY PS JO IQ SA AE KW QA BH OM YE EG SD LY TN DZ MA MR SO DJ KM'.split(' ')
const REST = 'AF AL AD AO AG AR AM AU AT AZ BS BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI KH CM CA CV CF TD CL CN CO CG CD CR CI HR CU CY CZ DK DM DO EC SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HU IS IN ID IR IE IT JM JP KZ KE KI KP KR XK KG LA LV LS LR LI LT LU MG MW MY MV ML MT MH MU MX FM MD MC MN ME MZ MM NA NR NP NL NZ NI NE NG MK NO PK PW PA PG PY PE PH PL PT RO RU RW KN LC VC WS SM ST SN RS SC SL SG SK SI SB ZA SS ES LK SR SE CH TW TJ TZ TH TL TG TO TT TR TM TV UG UA GB US UY UZ VU VA VE VN ZM ZW'.split(' ')
let lands: Intl.DisplayNames | null = null
export const landName = (cc: string) => { try { return (lands ??= new Intl.DisplayNames(['ar'], { type: 'region' })).of(cc) ?? cc } catch { return cc } }
const LANDS = () => [...ARAB, ...REST.map(c => [c, landName(c)]).sort((a, b) => a[1].localeCompare(b[1], 'ar')).map(x => x[0])]
const ZONES: Record<string, string> = { Beirut: 'LB', Damascus: 'SY', Amman: 'JO', Baghdad: 'IQ', Riyadh: 'SA', Dubai: 'AE', Kuwait: 'KW', Qatar: 'QA', Bahrain: 'BH', Muscat: 'OM', Aden: 'YE', Cairo: 'EG', Khartoum: 'SD', Tripoli: 'LY', Tunis: 'TN', Algiers: 'DZ', Casablanca: 'MA', Gaza: 'PS', Hebron: 'PS', Istanbul: 'TR', Paris: 'FR', Berlin: 'DE', London: 'GB', Sao_Paulo: 'BR', Stockholm: 'SE' }
const guess = () => { try { return ZONES[Intl.DateTimeFormat().resolvedOptions().timeZone.split('/').pop()!] ?? navigator.language.split('-')[1] ?? '' } catch { return '' } }
export const Flag = ({ cc }: { cc: string }) => !cc ? null : hasFlag(cc) ? <img className="ccflag" src={flagUri(cc)} alt={landName(cc)} title={landName(cc)} /> : <i className="ccflag code" title={landName(cc)}>{cc}</i>
const FLAME = 'M12 2C13 7 18 9 18 15A6 6 0 016 15C6 12 8 11 8 8C10 9 10 11 11 11C12 9 11 5 12 2Z'
/** Days or wins in a row. */
export const Flame = ({ n, label }: { n: number; label?: string }) => n < 1 ? null : <span className={`flame${n >= 30 ? ' hot' : ''}`} aria-label={label}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={FLAME} fill="#FF7A3D" /><path d="M12 12C13 14 15 15 15 17.500A3 3 0 019 17.500C9 16 11 15 12 12Z" fill="#FFE45C" /></svg><b>{n}</b></span>
export function ago(at: number) {
  const s = (Date.now() - at) / 1000; if (s < ON / 1000) return t('onNow')
  return s < 3600 ? t('agoMin', { n: Math.max(2, Math.floor(s / 60)) }) : s < 86400 ? t('agoHour', { n: Math.floor(s / 3600) }) : s < 86400 * 30 ? t('agoDay', { n: Math.floor(s / 86400) }) : t('agoLong')
}
const Country = ({ id, value, set }: { id: string; value: string; set: (v: string) => void }) => <label className="field">{t('country')}<select id={id} value={value} onChange={e => set(e.target.value)}><option value="">{t('pickCountry')}</option>{LANDS().map(c => <option key={c} value={c}>{landName(c)}</option>)}</select></label>

/** The name that belongs to one player only, and his country. Asked once. */
export function Setup({ done, close }: { done: (p: Profile) => void; close?: () => void }) {
  const [user, setUser] = useState(''), [cc, setCc] = useState(() => { const g = guess(); return [...ARAB, ...REST].includes(g) ? g : '' }), [busy, setBusy] = useState(false), [err, setErr] = useState<Key | null>(null)
  const go = async () => { wake(); setBusy(true); setErr(null); try { const a = await api(), r = await a.claimUser(user, cc); if (r === 'ok') { const p = await (await import('../net/account')).again(); play('claim'); return done(p) } setErr(r === 'taken' ? 'userTaken' : 'userBad') } catch { setErr('netFail') } setBusy(false) }
  return <Dialog title={t('userTitle')} close={close ?? (() => {})}><p>{t('userNote')}</p>
    <form className="login" onSubmit={e => { e.preventDefault(); void go() }}><label className="field">{t('userName')}<input id="username" dir="ltr" value={user} maxLength={15} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="captain_7" onChange={e => { setErr(null); setUser(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '').replace(/^[^a-z]+/, '')) }} /></label><small>{t('userRule')}</small>
      <Country id="cc" value={cc} set={setCc} />{err && <p className="oops" role="alert">{t(err)}</p>}<button className="big" disabled={busy || user.length < 3 || !cc}>{t(busy ? 'connecting' : 'userTake')}</button></form></Dialog>
}
/** In "my account": the user name, which stays, and the country, which may change once a month. */
export function Ident({ p, change }: { p: Profile; change: (p: Profile) => void }) {
  const [open, setOpen] = useState(false), [cc, setCc] = useState(p.cc ?? ''), [msg, setMsg] = useState<Key | null>(null), soon = Date.now() - p.ccAt < 2592000000
  if (!p.user) return <section><button className="big" onClick={() => setOpen(true)}>{t('userTitle')}</button>{open && <Setup done={q => { change(q); setOpen(false) }} close={() => setOpen(false)} />}</section>
  const go = async () => { try { await (await api()).setCountry(cc); change(await (await import('../net/account')).again()); setMsg('saved') } catch { setMsg('saveFail') } }
  return <section className="ident"><h2 dir="ltr">@{p.user} <Flag cc={p.cc!} /></h2><p>{t('userStays')}</p>{soon ? <p className="tip">{t('ccSoon')}</p> : <><Country id="mycc" value={cc} set={setCc} /><button className="ghost" disabled={!cc || cc === p.cc} onClick={() => void go()}>{t('keep')}</button></>}{msg && <p role="status">{t(msg)}</p>}</section>
}

/** Today shows the hour, before that the day. */
const when = (at: number) => { const d = new Date(at), now = new Date(); return d.toDateString() === now.toDateString() ? d.toLocaleTimeString('ar', { hour: 'numeric', minute: '2-digit' }) : now.getTime() - at < 172800000 && new Date(now.getTime() - 86400000).toDateString() === d.toDateString() ? t('yesterday') : d.toLocaleDateString('ar', { day: 'numeric', month: 'numeric' }) }
const Row = ({ c, open, side, extra }: { c: Card; open: () => void; side?: React.ReactNode; extra?: React.ReactNode }) => <li className="prow"><button className="pmain" onClick={open}><span className="pface"><Captain c={c.captain} look={c.look} />{here(c) && <i className="ondot" />}</span><span className="pname"><b>{c.name} <Flag cc={c.cc} />{extra}</b><small dir="ltr">@{c.user}</small><small>{here(c) ? t(c.on === 'play' ? 'onPlay' : 'onNow') : ago(c.at)}</small></span></button>{side}</li>

interface Acts { me: Profile; took: (p: Profile) => void; call: (id: string) => void }
/** One player: numbers, and what I may do with him. */
export function CardView({ c, me, took, call, write, changed, close, start }: Acts & { start?: 'report'; c: Card; write?: () => void; changed?: () => void; close: () => void }) {
  const [tie, setTie] = useState<Tie | null>(null), [text, setText] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState<Key | null>(null), [more, setMore] = useState<'gift' | 'report' | 'block' | null>(start ?? null), mine = c.user === me.user
  useEffect(() => { let on = true; if (!mine) api().then(a => a.tie(c.id)).then(x => { if (on) setTie(x) }, () => { if (on) setMsg('netFail') }); return () => { on = false } }, [])
  const act = async (f: (a: typeof import('../net/social')) => Promise<unknown>, next: Tie, ok: Key) => { wake(); setBusy(true); setMsg(null); try { await f(await api()); setTie(next); setMsg(ok); setMore(null); play('tap'); changed?.() } catch { setMsg('saveFail') } setBusy(false) }
  return <Dialog title={c.name} close={close}>
    <div className="pwho"><span className="pface"><Captain c={c.captain} look={c.look} />{here(c) && <i className="ondot" />}</span><div><b dir="ltr">@{c.user}</b><span><Lv n={levelOf(c.xp).level} /> <Title look={c.look} /></span><span><Flag cc={c.cc} /> {landName(c.cc)}</span><small>{here(c) ? t(c.on === 'play' ? 'onPlay' : 'onNow') : t('lastSeen', { n: ago(c.at) })}</small></div></div>
    <dl className="nums">{([['b_sum', big(c.sum)], ['b_best', big(c.best)], ['b_world', big(c.world)], ['b_bestw', big(c.bestw)], ['b_run', big(c.run)], ['b_runTop', big(c.runTop)], ['b_days', big(c.days)]] as const).map(([k, v]) => <div key={k}><dt>{t(k)}</dt><dd>{v}</dd></div>)}</dl>
    {msg && <p className="cta" role="status">{t(msg)}</p>}
    {!mine && tie === null && !msg && <p>{t('connecting')}</p>}
    {tie === 'none' && <form className="login" onSubmit={e => { e.preventDefault(); void act(a => a.ask(c.id, text), 'asked', 'askSent') }}><label className="field">{t('askMsg')}<input id="askmsg" value={text} maxLength={100} autoComplete="off" onChange={e => setText(e.target.value)} /></label><small>{t('askOnce')}</small><button className="big" disabled={busy}>{t('addFriend')}</button></form>}
    {tie === 'asked' && msg !== 'askSent' && <p className="cta">{t('askWait')}</p>}
    {tie === 'asksMe' && <button className="big" disabled={busy} onClick={() => void act(a => a.accept(c.id), 'friend', 'nowFriends')}>{t('accept')}</button>}
    {tie === 'friend' && <><div className="two">{write && live().features.messages && <button className="big" onClick={write}>{t('write')}</button>}<button className="big hot" onClick={() => { close(); call(c.id) }}>{t('callPlay')}</button></div><button className="ghost" onClick={() => setMore(more === 'gift' ? null : 'gift')}>{t('sendGift')}</button></>}
    {more === 'gift' && <Give c={c} me={me} took={took} />}
    {tie === 'blocked' && <button className="ghost" disabled={busy} onClick={() => void act(a => a.unblock(c.id), 'none', 'saved')}>{t('unblock')}</button>}
    {!mine && tie && tie !== 'blocked' && <div className="foot">{tie === 'friend' && <button className="link" disabled={busy} onClick={() => void act(a => a.unfriend(c.id), 'none', 'saved')}>{t('unfriend')}</button>}<button className="link" onClick={() => setMore('block')}>{t('block')}</button><button className="link" onClick={() => setMore('report')}>{t('report')}</button></div>}
    {more === 'block' && <div className="two"><button className="big hot" disabled={busy} onClick={() => void act(a => a.block(c.id), 'blocked', 'saved')}>{t('blockSure')}</button><button className="ghost" onClick={() => setMore(null)}>{t('cancel')}</button></div>}
    {more === 'report' && <form className="login" onSubmit={e => { e.preventDefault(); void act(a => a.report(c.id, text), tie!, 'reported') }}><label className="field">{t('reportWhy')}<input id="why" value={text} maxLength={100} onChange={e => setText(e.target.value)} /></label><small>{t('reportSee')}</small><button className="big" disabled={busy || !text.trim()}>{t('report')}</button></form>}
  </Dialog>
}
/** A gift from my own oil: oil, or a thing from the shop. */
function Give({ c, me, took }: { c: Card; me: Profile; took: (p: Profile) => void }) {
  const [n, setN] = useState(25), [item, setItem] = useState(''), [sure, setSure] = useState(false), [busy, setBusy] = useState(false), [msg, setMsg] = useState<Key | null>(null), thing = ITEMS.find(i => i.id === item), cost = item ? price(item) : n
  const go = async () => { if (!sure) return setSure(true); wake(); setBusy(true); setMsg(null); try { await (await api()).give(c.id, item ? { item } : { n }); took({ ...me, oil: me.oil - cost }); play('taken'); setMsg('giftGone') } catch { setMsg('giftNot') } setSure(false); setBusy(false) }
  return <section className="giving"><p>{t('youHave')} <Drop /> <b>{big(me.oil)}</b></p>
    <div className="amounts">{[10, 25, 50, 100, 250].map(a => <button key={a} aria-pressed={!item && n === a} onClick={() => { setN(a); setItem(''); setSure(false) }}><Drop />{a}</button>)}</div>
    <label className="field">{t('orThing')}<select id="gthing" value={item} onChange={e => { setItem(e.target.value); setSure(false) }}><option value="">{t('gNoItem')}</option>{SHELVES.map(s => <optgroup key={s} label={t(`sh_${s}` as Key)}>{ITEMS.filter(i => i.shelf === s && !FREE.includes(i.id) && !EARNED.includes(i.id) && !live().shopOff.includes(i.id)).map(i => <option key={i.id} value={i.id}>{itemName(i.id)} · {price(i.id)}</option>)}</optgroup>)}</select></label>
    {thing && <div className="thing1"><Thing item={thing} c={c.captain} /></div>}
    {msg && <p role="status">{t(msg)}</p>}<button className={`big${sure ? ' hot' : ''}`} disabled={busy || cost > me.oil} onClick={() => void go()}>{cost > me.oil ? t('needOil', { n: cost - me.oil }) : <>{t(sure ? 'giveSure' : 'give', { p: c.name })} <Drop />{cost}</>}</button></section>
}

/** A conversation of two friends: words and emotes, nothing else. */
function Talk({ c, faces, back, card, tell }: { tell: () => void; c: Card; faces: string[]; back: () => void; card: () => void }) {
  const [list, setList] = useState<Msg[] | null>(null), [fire, setFire] = useState(0), [text, setText] = useState(''), [err, setErr] = useState<Key | null>(null), [show, setShow] = useState(false), line = useRef<{ stop: () => void; send: (s: string) => Promise<void> } | null>(null), end = useRef<HTMLDivElement>(null), last = useRef(0)
  useEffect(() => { let on = true; api().then(a => { if (on) line.current = a.chat(c.id, (l, f) => { setList(l); setFire(f) }, () => setErr('netFail')) }, () => setErr('netFail')); return () => { on = false; line.current?.stop() } }, [])
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); const m = list?.[list.length - 1]; if (m && !m.mine && last.current) play('chat'); last.current = list?.length ?? 0 }, [list?.[list.length - 1]?.id])
  const send = async (s: string) => { if (!s.trim() || !line.current) return; wake(); setErr(null); setText(''); setShow(false); try { await line.current.send(s) } catch { setErr('msgFail'); if (!emoteOf(s)) setText(s) } }
  return <main className="room talk"><header><button className="icon" aria-label={t('back')} onClick={back}><Icon d="M9 5l7 7-7 7" /></button><button className="pmain" onClick={card}><span className="pface"><Captain c={c.captain} look={c.look} />{here(c) && <i className="ondot" />}</span><span className="pname"><b>{c.name} <Flame n={fire} label={t('chatFire', { n: fire })} /></b><small>{here(c) ? t(c.on === 'play' ? 'onPlay' : 'onNow') : ago(c.at)}</small></span></button><button className="icon" aria-label={t('report')} title={t('report')} onClick={tell}><Icon d="M5 21V4h11l-2 4 2 4H5" /></button></header>
    <div className="msgs" role="log">{!list && !err && <p>{t('connecting')}</p>}{list && !list.length && <p>{t('talkEmpty')}</p>}{list?.map((m, i) => { const f = emoteOf(m.text), d = new Date(m.at), p = list[i - 1], fresh = !p || new Date(p.at).toDateString() !== d.toDateString(); return <div key={m.id} className={m.mine ? 'mine' : ''}>{fresh && <time>{d.toLocaleDateString('ar', { day: 'numeric', month: 'long' })}</time>}<span className={f ? 'face' : ''} dir="auto">{f ? <Emote id={f} /> : m.text}</span></div> })}<div ref={end} /></div>
    <footer>{err && <p className="oops" role="alert">{t(err)}</p>}{fire === 0 && <p className="tip">{t('fireHow')}</p>}
      {show && <div className="facebar">{faces.map(f => <button key={f} aria-label={itemName(f)} onClick={() => void send(emoteText(f))}><Emote id={f} /></button>)}</div>}
      <form onSubmit={e => { e.preventDefault(); void send(text) }}><button type="button" className="icon" aria-label={t('sh_emote')} aria-expanded={show} onClick={() => setShow(!show)}><Drop /></button><input id="msg" value={text} maxLength={200} autoComplete="off" placeholder={t('writeHere')} aria-label={t('writeHere')} onChange={e => setText(e.target.value)} /><button className="big" disabled={!text.trim()}>{t('send')}</button></form></footer>
  </main>
}

/** Friends, search and requests. */
export function People({ me, took, call, box, faces, back, seen }: Acts & { box: Box; faces: string[]; back: () => void; seen: (b: Box) => void }) {
  const [tab, setTab] = useState<'talks' | 'pals' | 'find' | 'asks'>(!live().features.messages ? 'pals' : 'talks'), [rows, setRows] = useState<Chat[] | null>(null), [tell, setTell] = useState(false), [list, setList] = useState<Card[] | null>(null), [fires, setFires] = useState<Record<string, number>>({}), [asks, setAsks] = useState<Card[]>([]), [q, setQ] = useState(''), [hits, setHits] = useState<Card[] | null>(null), [err, setErr] = useState(false), [open, setOpen] = useState<Card | null>(null), [talk, setTalk] = useState<Card | null>(null), [busy, setBusy] = useState(false)
  const load = () => { api().then(async a => { const f = await a.friends(); setList(f); setErr(false); const ids = f.map(x => x.id); setRows(await a.talks(ids)); setFires(await a.fires(ids)) }).catch(() => setErr(true)) }
  useEffect(() => { load(); const i = setInterval(() => { if (document.visibilityState === 'visible') load() }, 45000); return () => clearInterval(i) }, [])
  const ids = box.asks.map(x => x.id).join()
  useEffect(() => { if (!ids) return setAsks([]); api().then(a => a.cardsOf(ids.split(','))).then(setAsks, () => {}) }, [ids])
  // A new message moves its conversation to the top at once.
  const news = Object.entries(box.chats).map(([id, x]) => id + x.at).join()
  useEffect(() => { if (news && list) load() }, [news])
  const search = async () => { wake(); setBusy(true); setHits(null); try { setHits(await (await api()).find(q)) } catch { setErr(true) } setBusy(false) }
  const answer = async (id: string, yes: boolean) => { wake(); setBusy(true); try { const a = await api(); await (yes ? a.accept(id) : a.refuse(id)); seen({ ...box, asks: box.asks.filter(x => x.id !== id) }); if (yes) { play('join'); load() } } catch { setErr(true) } setBusy(false) }
  const write = (c: Card) => { play('tap'); setOpen(null); setTell(false); setTalk(c); const chats = { ...box.chats }; delete chats[c.id]; seen({ ...box, chats }) }
  const order = [...(list ?? [])].sort((a, b) => +!!box.chats[b.id] - +!!box.chats[a.id])
  const view = open && <CardView key={open.id + tell} start={tell ? 'report' : undefined} c={open} me={me} took={took} call={call} write={() => write(open)} changed={load} close={() => { setOpen(null); setTell(false) }} />
  if (talk) return <><Talk key={talk.id} c={talk} faces={faces} card={() => setOpen(talk)} tell={() => { setTell(true); setOpen(talk) }} back={() => { setTalk(null); const chats = { ...box.chats }; delete chats[talk.id]; seen({ ...box, chats }); load() }} />{view}</>
  return <main className="room pals"><header><h1>{t('myFriends')}</h1><button className="ghost" onClick={back}>{t('menu')}</button></header>
    <p className="mineuser">{t('yourUser')} <b dir="ltr">@{me.user}</b></p>
    <div className="seg two2" role="tablist">{(['talks', 'pals', 'find', 'asks'] as const).filter(k => k !== 'talks' || live().features.messages).map(k => <button key={k} role="tab" aria-selected={tab === k} onClick={() => { play('tap'); setTab(k) }}>{t(`pt_${k}`)}{((k === 'asks' && box.asks.length > 0) || (k === 'talks' && Object.keys(box.chats).length > 0)) && <i className="dot new" />}</button>)}</div>
    {err && <p className="oops" role="alert">{t('netFail')} <button className="link" onClick={load}>{t('retry')}</button></p>}
    {tab === 'talks' && (!rows ? !err && <p>{t('connecting')}</p> : !rows.length ? <p className="cta">{t('noTalks')}</p> : <ul className="plist tlist">{rows.map(({ card: c, at, text, mine }) => { const n = box.chats[c.id]?.n ?? 0; return <li key={c.id}><button className={`pmain${n ? ' fresh' : ''}`} onClick={() => write(c)}><span className="pface"><Captain c={c.captain} look={c.look} />{here(c) && <i className="ondot" />}</span><span className="pname"><b>{c.name} <Flame n={fires[c.id] ?? 0} /></b><small dir="auto">{mine && `${t('you')}: `}{emoteOf(text) ? t('emoteWord', { n: itemName(emoteOf(text)!) }) : text}</small></span><span className="twhen"><time>{when(at)}</time>{n > 0 && <i className="count green">{Math.min(99, n)}</i>}</span></button></li> })}</ul>)}
    {tab === 'pals' && (!list ? !err && <p>{t('connecting')}</p> : !list.length ? <p className="cta">{t('noFriends')}</p> : <ul className="plist">{order.map(c => { const m = box.chats[c.id]; return <Row key={c.id} c={c} open={() => setOpen(c)} extra={<Flame n={fires[c.id] ?? 0} />} side={<span className="pside">{live().features.messages && <button className="icon" aria-label={t('write')} onClick={() => write(c)}><Icon d="M4 5h16v11H10l-5 4v-4H4ZM8 9h8M8 12h5" />{m && <i className="count">{Math.min(99, m.n)}</i>}</button>}{here(c) && c.on !== 'play' && <button className="take" onClick={() => call(c.id)}>{t('callShort')}</button>}</span>} /> })}</ul>)}
    {tab === 'find' && <><form className="search" onSubmit={e => { e.preventDefault(); void search() }}><input id="finduser" dir="ltr" value={q} maxLength={16} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="@username" aria-label={t('userName')} onChange={e => setQ(e.target.value)} /><button className="big" disabled={busy || q.replace('@', '').length < 2}>{t('searchGo')}</button></form>{busy && <p>{t('connecting')}</p>}{hits && (hits.length ? <ul className="plist">{hits.map(c => <Row key={c.id} c={c} open={() => setOpen(c)} />)}</ul> : <p className="cta">{t('noHits')}</p>)}</>}
    {tab === 'asks' && (!box.asks.length ? <p className="cta">{t('noAsks')}</p> : <ul className="plist">{asks.map(c => { const x = box.asks.find(k => k.id === c.id); return x && <Row key={c.id} c={c} open={() => setOpen(c)} side={<div className="askbox">{x.text && <p dir="auto">«{x.text}»</p>}<div className="two"><button className="big" disabled={busy} onClick={() => void answer(c.id, true)}>{t('accept')}</button><button className="ghost" disabled={busy} onClick={() => void answer(c.id, false)}>{t('refuse')}</button></div></div>} /> })}</ul>)}
    {view}
  </main>
}
/** In a room: friends who are here now, each with one button. */
export function CallPals({ code }: { code: string }) {
  const [list, setList] = useState<Card[] | null>(null), [sent, setSent] = useState<string[]>([])
  useEffect(() => { const f = () => api().then(a => a.friends()).then(l => setList(l.filter(here)), () => {}); f(); const i = setInterval(f, 30000); return () => clearInterval(i) }, [])
  if (!list) return null
  return <section className="callpals"><h2>{t('palsHere')}</h2>{!list.length ? <p>{t('palsNone')}</p> : <ul className="plist">{list.map(c => <Row key={c.id} c={c} open={() => {}} side={<button className="take" disabled={sent.includes(c.id)} onClick={() => { play('tap'); setSent(s => [...s, c.id]); api().then(a => a.invite(c.id, code)).catch(() => setSent(s => s.filter(x => x !== c.id))) }}>{t(sent.includes(c.id) ? 'called' : 'callShort')}</button>} />)}</ul>}</section>
}
/** Somebody calls me to his room. */
export function Called({ id, join, drop }: { id: string; join: () => void; drop: () => void }) {
  const [c, setC] = useState<Card | null>(null)
  useEffect(() => { api().then(a => a.cardsOf([id])).then(l => { if (l[0]) { setC(l[0]); play('ring') } else drop() }, () => {}) }, [])
  return c && <Dialog title={t('calledTitle')} close={drop}><div className="pwho"><Captain c={c.captain} look={c.look} /><div><b>{t('calledBy', { p: c.name })}</b><small dir="ltr">@{c.user}</small></div></div><div className="two"><button className="big hot" onClick={join}>{t('join')}</button><button className="ghost" onClick={drop}>{t('notNow')}</button></div></Dialog>
}

const KINDS: Board[] = ['sum', 'best', 'bestw', 'runTop', 'days']
/** The best fifty of the world, or of one country. */
export function Tops({ me, took, call, back }: Acts & { back: () => void }) {
  const [by, setBy] = useState<Board>('sum'), [cc, setCc] = useState(''), [list, setList] = useState<Card[] | null>(null), [err, setErr] = useState(false), [open, setOpen] = useState<Card | null>(null), mine = by === 'runTop' ? me.runTop : me[by]
  useEffect(() => { let on = true; setList(null); setErr(false); api().then(a => a.top(by, cc || undefined)).then(l => { if (on) setList(l) }, () => { if (on) setErr(true) }); return () => { on = false } }, [by, cc])
  const pos = list?.findIndex(c => c.user === me.user) ?? -1
  return <main className="room tops"><header><h1>{t('tops')}</h1><button className="ghost" onClick={back}>{t('menu')}</button></header>
    <div className="seg two2" role="tablist"><button role="tab" aria-selected={!cc} onClick={() => { play('tap'); setCc('') }}>{t('allWorld')}</button><button role="tab" aria-selected={cc === me.cc} onClick={() => { play('tap'); setCc(me.cc!) }}><Flag cc={me.cc!} /> {landName(me.cc!)}</button></div>
    <label className="field">{t('otherLand')}<select id="topcc" value={cc} onChange={e => setCc(e.target.value)}><option value="">{t('allWorld')}</option>{LANDS().map(c => <option key={c} value={c}>{landName(c)}</option>)}</select></label>
    <nav className="shelves">{KINDS.map(k => <button key={k} aria-pressed={by === k} onClick={() => { play('tap'); setBy(k) }}>{t(`t_${k}`)}</button>)}</nav>
    {err ? <p className="oops" role="alert">{t('netFail')}</p> : !list ? <p>{t('connecting')}</p> : !list.length ? <p className="cta">{t('topEmpty')}</p> : <ol className="toplist">{list.map((c, i) => <li key={c.id} className={`${c.user === me.user ? 'self ' : ''}n${i + 1}`}><button onClick={() => { play('tap'); setOpen(c) }}><i>{i + 1}</i><Captain c={c.captain} look={c.look} /><span className="pname"><b>{c.name} <Flag cc={c.cc} /></b><small dir="ltr">@{c.user}</small></span><strong>{big(c[by])}{by === 'bestw' && <small>{t('worldTimes', { n: c.world })}</small>}</strong></button></li>)}</ol>}
    {list && pos < 0 && <p className="tip">{mine > 0 ? t('notInTop', { n: big(mine) }) : t('noTopYet')}</p>}<p className="tip">{t('topNote')}</p>
    {open && <CardView key={open.id} c={open} me={me} took={took} call={call} close={() => setOpen(null)} />}
  </main>
}
