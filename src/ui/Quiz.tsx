import { useEffect, useMemo, useRef, useState } from 'react'
import type { Profile } from '../net/account'
import { t } from '../i18n/ar'
import { QUIZ_MS, TEN, keepRun, quizDay, quizNo, quizOf, quizOil, quizPoints, quizRun, quizSum, type QuizItem, type QuizRun } from '../quiz'
import { CAT_ICON, Drop, Icon } from './art'
import { gameUrl } from './native'
import { buzz, play, wake } from './sound'

/** Ten questions, the same for everybody today. */
export function Quiz({ me, took, sign, back, flag }: { me: Profile | null; took: (p: Profile) => void; sign?: () => void; back: () => void; flag?: (q: { id: string; text: string }) => void }) {
  const [day] = useState(quizDay), list = useMemo(() => quizOf(day), [day]), [run, setRun] = useState<QuizRun>(() => quizRun(day)), [open, setOpen] = useState(false)
  const keep = (r: QuizRun) => { keepRun(r); setRun(r) }
  const [at, setAt] = useState(run.got.length)
  return <main className="room quiz"><header><h1>{t('quiz')} <small dir="ltr">#{quizNo(day)}</small></h1><button className="ghost" onClick={back}>{t('menu')}</button></header>
    {at >= TEN ? <Result run={run} keep={keep} me={me} took={took} sign={sign} /> : !open ? <section className="intro"><p>{t('quizNote')}</p><ul><li>{t('quiz1')}</li><li>{t('quiz2')}</li><li>{t('quiz3')}</li></ul>{run.got.length > 0 && <Marks got={run.got} />}<button className="big hot" onClick={() => { wake(); play('bell'); setOpen(true) }}>{t(run.got.length ? 'quizGoOn' : 'quizGo')}</button></section>
      : <One key={at} n={at} item={list[at]} got={run.got} start={() => { const got = [...run.got]; got[at] = 0; keep({ ...run, got }) }} done={p => { const got = [...run.got]; got[at] = p; keep({ ...run, got }) }} next={() => setAt(at + 1)} flag={flag} />}
  </main>
}
const Marks = ({ got, now }: { got: number[]; now?: number }) => <p className="marks" role="img" aria-label={t('outOf', { n: got.filter(x => x > 0).length, m: TEN })}>{Array.from({ length: TEN }, (_, i) => <i key={i} className={i === now ? 'now' : i >= got.length ? '' : got[i] > 0 ? 'ok' : 'no'} />)}</p>

function One({ n, item, got, start, done, next, flag }: { n: number; item: QuizItem; got: number[]; start: () => void; done: (p: number) => void; next: () => void; flag?: (q: { id: string; text: string }) => void }) {
  const { q, options } = item, from = useRef(performance.now()), [mine, setMine] = useState<string | null>(null), [over, setOver] = useState(false), [left, setLeft] = useState(QUIZ_MS), end = useRef(false)
  const finish = (o: string | null) => {
    if (end.current) return; end.current = true; const ok = o === q.right
    setMine(o); setOver(true); done(quizPoints(ok, from.current + QUIZ_MS - performance.now())); play(o === null ? 'timeup' : ok ? 'right' : 'wrong'); buzz(ok ? 30 : [60, 40, 60])
  }
  useEffect(() => { start(); const i = setInterval(() => { if (end.current) return; const l = from.current + QUIZ_MS - performance.now(); setLeft(Math.max(0, l)); if (l <= 0) finish(null) }, 200); return () => clearInterval(i) }, [])
  const sec = Math.ceil(left / 1000)
  useEffect(() => { if (!over && sec > 0 && sec <= 5) play('tick') }, [sec])
  return <section className="sheet"><Marks got={over ? got : got.slice(0, n)} now={over ? undefined : n} />
    <header><span className="chip"><Icon d={CAT_ICON[q.cat]} />{t(q.cat)}</span><span className="who">{t('quizOf', { n: n + 1, m: TEN })}</span></header>
    <div className={`timer${left < 5000 && !over ? ' low' : ''}`} role="timer"><i style={{ transform: `scaleX(${over ? 0 : left / QUIZ_MS})` }} /><b>{over ? '' : sec}</b></div>
    <h2>{q.text}</h2>
    <div className="opts">{options.map(o => { const s = over ? (o === q.right ? 'right' : o === mine ? 'wrong' : 'dull') : ''; return <button key={o} className={s} disabled={over} onClick={() => { wake(); finish(o) }}><span>{o}</span><em>{s === 'right' && <Icon d="M5 13l5 5L19 7" />}{s === 'wrong' && <Icon d="M6 6l12 12M18 6L6 18" />}</em></button> })}</div>
    {over && <><div className="fact"><p><b>{t(mine === null ? 'late' : mine === q.right ? 'yes' : 'no')}. </b>{q.fact}</p><button onClick={() => { play('tap'); next() }}>{t('next')}</button></div>{flag && <button className="link flag" onClick={() => flag(q)}>{t('flagQ')}</button>}</>}
  </section>
}
function Result({ run, keep, me, took, sign }: { run: QuizRun; keep: (r: QuizRun) => void; me: Profile | null; took: (p: Profile) => void; sign?: () => void }) {
  const { right, points } = quizSum(run), oil = quizOil(right), had = !!me && me.quiz >= run.day, [busy, setBusy] = useState(false), [err, setErr] = useState(false), [copied, setCopied] = useState(false)
  const [left, setLeft] = useState(() => (run.day + 1) * 86400000 - Date.now()); useEffect(() => { const i = setInterval(() => setLeft((run.day + 1) * 86400000 - Date.now()), 20000); return () => clearInterval(i) }, [])
  const text = `${t('quizShare', { n: quizNo(run.day) })}\n${run.got.map(x => (x > 0 ? '🟩' : '🟥')).join('')}\n${t('quizScore', { n: right, m: TEN, p: points })}\n${gameUrl()}#quiz`
  const take = async () => { wake(); setBusy(true); setErr(false); try { took(await (await import('../net/account')).payQuiz(run.day, oil)); keep({ ...run, paid: true }); play('taken') } catch { setErr(true) } setBusy(false) }
  const hours = Math.max(0, Math.floor(left / 3600000)), mins = Math.max(0, Math.floor(left / 60000) % 60)
  return <section className="intro done"><Marks got={run.got} /><h2>{t(right === TEN ? 'quizAll' : right > 6 ? 'quizGood' : right > 3 ? 'quizMid' : 'quizLow')}</h2><strong>{right}<small>/{TEN}</small></strong><p>{t('quizPts', { n: points })}</p>
    {oil > 0 && (me ? had || run.paid ? <p className="gain"><Drop />{t('quizPaid')}</p> : <button className="big" disabled={busy} onClick={() => void take()}>{busy ? t('connecting') : <>{t('quizTake', { n: oil })} <Drop /></>}</button> : sign && <button className="ghost" onClick={sign}>{t('quizSign', { n: oil })}</button>)}
    {err && <p className="oops" role="alert">{t('giftLater')}</p>}
    <a className="big hot" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">{t('quizSend')}</a>
    <button className="ghost" onClick={() => { play('tap'); if (navigator.share) void navigator.share({ text }).catch(() => {}); else navigator.clipboard?.writeText(text).then(() => setCopied(true), () => {}) }}>{t(copied ? 'copied' : 'palShare')}</button>
    <p className="tip">{t('quizNext', { h: hours, m: mins })}</p></section>
}
