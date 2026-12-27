import { useEffect, useState } from 'react'
import type { Profile } from '../net/account'
import { t, type Key } from '../i18n/ar'
import { WEEK, cleanGift, dayOil, drop, kept, streak, taskOil, taskState, taskText } from '../daily'
import { live } from '../live'
import { itemName } from '../shop'
import { waitingGoals } from '../goals'
import { Goals } from './Goals'
import { Dialog } from './Dialog'
import { Captain, Drop, Icon } from './art'
import { gameUrl } from './native'
import type { Win } from './Prize'
import { play, wake } from './sound'

type Api = typeof import('../net/account')
type Part = { me: Profile; took: (p: Profile) => void; win: (w: Win) => void; close: () => void }
const TICK = 'M5 13l5 5L19 7'
const ICON = { goal: 'M7 4h10v5a5 5 0 01-10 0ZM7 5H3c0 4 2 6 4 6M17 5h4c0 4-2 6-4 6M12 14v4M8 21h8M9 18h6v3H9Z', day: 'M4 10h16v10H4ZM12 10v10M3 7h18v3H3ZM12 7C8 7 7 3 9 3s3 3 3 4c0-1 1-4 3-4s1 4-3 4', task: 'M9 5h11M9 12h11M9 19h11M3 5l1.500 1.500L7 4M3 12l1.500 1.500L7 11M3 19l1.500 1.500L7 18', code: 'M4 7h16v4a2 2 0 000 4v3H4v-3a2 2 0 000-4ZM10 7v11', pal: 'M9 11a4 4 0 100-8 4 4 0 000 8ZM2 20c0-4 3-6 7-6s7 2 7 6M19 8v6M16 11h6' }

/** Seven gifts in a row. Each day gives more, and the seventh brings a badge that is never sold. */
function Streak({ me, took, win, close }: Part) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState(false), s = streak(me)
  const go = async () => {
    wake(); setBusy(true); setErr(false)
    try { const badge = s.next === 7 && !me.own.includes(WEEK), n = dayOil(s.next); took(await (await import('../net/account')).gift()); close(); win({ title: t('dayDone', { n: s.next }), n, item: badge ? WEEK : undefined, msg: s.next < 7 ? t('dayNext', { n: dayOil(s.next + 1) }) : t('weekDone') }) } catch { setErr(true); setBusy(false) }
  }
  return <Dialog title={t('streak')} close={close}><p>{t('streakNote')}</p>
    <ol className="days">{[1, 2, 3, 4, 5, 6, 7].map(d => <li key={d} className={d <= s.had ? 'got' : s.ready && d === s.next ? 'now' : ''}><small>{t('dayN', { n: d })}</small>{d === 7 && <Captain c={me.captain} look={WEEK} />}{d <= s.had ? <Icon d={TICK} /> : <Drop />}<b>{dayOil(d)}</b>{d === 7 && <em>{itemName(WEEK)}</em>}</li>)}</ol>
    {err && <p className="oops" role="alert">{t('giftLater')}</p>}
    <button className="big" disabled={!s.ready || busy} onClick={go}>{t(busy ? 'connecting' : s.ready ? 'takeDay' : 'comeBack', { n: s.next })}</button></Dialog>
}
function Tasks({ me, took, win, close }: Part) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState(false), s = taskState(me)
  const take = async (slots: number[]) => { wake(); setBusy(true); setErr(false); try { took(await (await import('../net/account')).claimTasks(slots)); const n = slots.reduce((a, i) => a + taskOil(i), 0); if (slots.includes(3)) { close(); win({ title: t('tasksDone'), n, msg: t('tasksTomorrow') }) } else play('taken') } catch { setErr(true) } setBusy(false) }
  return <Dialog title={t('tasks')} close={close}><p>{t('tasksNote')}</p>
    <ul className="tasks">{s.list.map((x, i) => <li key={x.id} className={x.got ? 'got' : ''}><b>{t(...taskText(x))}</b><span className="bar"><i style={{ width: `${x.have / x.n * 100}%` }} /></span><small>{t('outOf', { n: x.k === 'pts' ? x.have * 100 : x.have, m: x.k === 'pts' ? x.n * 100 : x.n })}</small><strong><Drop />{taskOil(i)}</strong>{x.got && <Icon d={TICK} />}</li>)}
      <li className={`all${s.allGot ? ' got' : ''}`}><b>{t('tasksAll')}</b><strong><Drop />{taskOil(3)}</strong>{s.allGot && <Icon d={TICK} />}</li></ul>
    {err && <p className="oops" role="alert">{t('giftLater')}</p>}
    <button className="big" disabled={busy || !s.slots.length} onClick={() => void take(s.slots)}>{t(busy ? 'connecting' : s.slots.length ? 'takeTasks' : s.allGot ? 'tasksTomorrow' : 'tasksPlay', { n: s.slots.reduce((a, i) => a + taskOil(i), 0) })}</button></Dialog>
}
function Code({ took, win, close }: Part) {
  const [val, setVal] = useState(kept('G')), [busy, setBusy] = useState(false), [err, setErr] = useState<Key | null>(null)
  const go = async () => {
    wake(); setBusy(true); setErr(null)
    try { const r = await (await import('../net/account')).redeem(val); drop('G'); if ('bad' in r) { setErr(r.bad as Key); play('wrong') } else { took(r.p); close(); win({ title: t('codeOk'), n: r.n, item: r.item, msg: r.msg, box: true }) } } catch { setErr('giftLater') }
    setBusy(false)
  }
  return <Dialog title={t('code')} close={close}><p>{t('codeNote')}</p><form className="codeform" onSubmit={e => { e.preventDefault(); void go() }}><input id="giftcode" className="code" dir="ltr" value={val} maxLength={16} autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-label={t('code')} placeholder="CAPTAIN" onChange={e => { setErr(null); setVal(cleanGift(e.target.value)) }} /><button className="big" disabled={busy || val.length < 3}>{t(busy ? 'connecting' : 'codeGo')}</button></form>{err && <p className="oops" role="alert">{t(err)}</p>}</Dialog>
}
function Invite({ me, took, close }: Part) {
  const [ref, setRef] = useState(me.ref ?? ''), [err, setErr] = useState(false), [copied, setCopied] = useState(false), n = live().rules.pal
  useEffect(() => { if (ref) return; let on = true; import('../net/account').then((a: Api) => a.myRef()).then(p => { if (on) { took(p); setRef(p.ref!) } }, () => { if (on) setErr(true) }); return () => { on = false } }, [])
  const link = `${gameUrl()}#I-${ref}`, text = `${t('palText', { n })}\n${link}`
  return <Dialog title={t('pal')} close={close}><p>{t('palNote', { n })}</p><ol className="steps"><li>{t('pal1')}</li><li>{t('pal2')}</li><li>{t('pal3', { n })}</li></ol>
    {err ? <p className="oops" role="alert">{t('netFail')}</p> : !ref ? <p className="cta">{t('connecting')}</p> : <><a className="big" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">{t('palWhats')}</a><button className="ghost" onClick={() => { play('tap'); if (navigator.share) void navigator.share({ text }).catch(() => {}); else navigator.clipboard?.writeText(text).then(() => setCopied(true), () => {}) }}>{t(copied ? 'copied' : 'palShare')}</button></>}
    <p className="tip">{t('palCount', { n: me.pals })}</p></Dialog>
}
const PAGES = { goal: Goals, day: Streak, task: Tasks, code: Code, pal: Invite }
export type Open = keyof typeof PAGES
/** Five round buttons on the first page. A dot says that something is waiting. */
export function Quick({ me, took, win, sign, open, setOpen }: { me: Profile | null; took: (p: Profile) => void; win: (w: Win) => void; sign?: () => void; open: Open | null; setOpen: (o: Open | null) => void }) {
  const r = live().rules, s = me && taskState(me), day = me && streak(me), Page = open && me ? PAGES[open] : null
  const list: [Open, Key, boolean, string][] = [['goal', 'goals', !!me && waitingGoals(me) > 0, me && waitingGoals(me) ? `${waitingGoals(me)}` : ''], ['day', 'streakShort', !!day?.ready, day ? `${day.had}/7` : ''], ['task', 'tasks', !!s?.slots.length, s ? `${s.done}/3` : ''], ['code', 'code', !!kept('G'), ''], ['pal', 'palShort', false, '']]
  const on = { goal: true, day: r.daily > 0, task: r.task > 0, code: true, pal: r.pal > 0 }
  if (!me && !sign) return null
  return <><nav className="quick4">{list.filter(x => on[x[0]]).map(([k, name, dot, n]) => <button key={k} onClick={() => { wake(); play('tap'); if (me) setOpen(k); else sign?.() }}><span className={`q-${k}`}><Icon d={ICON[k]} />{dot && <i className="dot" />}</span><b>{t(name)}</b>{n && <small dir="ltr">{n}</small>}</button>)}</nav>
    {Page && me && <Page me={me} took={took} win={win} close={() => setOpen(null)} />}</>
}
