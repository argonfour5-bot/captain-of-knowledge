import { useEffect, useState } from 'react'
import { BANK } from '../questions/ar'
import type { Choice, Estimate } from '../engine/types'
import { t, type Key } from '../i18n/ar'
import type { Live } from '../live'
import { Dialog } from './Dialog'
import { play, wake } from './sound'

const WHY = [1, 2, 3, 4] as const
/** One tap tells the owner what is wrong with a question. The match goes on behind it. */
export function FlagQ({ q, signed, close }: { q: { id: string; text: string }; signed: boolean; close: () => void }) {
  const [state, setState] = useState<'ask' | 'busy' | 'sent' | 'fail'>('ask')
  const send = async (n: number) => { wake(); play('tap'); setState('busy'); try { await (await import('../net/social')).flagQuestion(q.id, n); setState('sent'); setTimeout(close, 1300) } catch { setState('fail') } }
  return <Dialog title={t('flagQ')} close={close}><p>{q.text}</p>
    {!signed ? <p className="cta">{t('flagSign')}</p> : state === 'sent' ? <p className="cta" role="status">{t('flagSent')}</p> : <><div className="whys">{WHY.map(n => <button key={n} className="ghost" disabled={state === 'busy'} onClick={() => void send(n)}>{t(`why${n}` as Key)}</button>)}</div>{state === 'fail' && <p className="oops" role="alert">{t('netFail')}</p>}</>}</Dialog>
}
type Found = { id: string; n: number; why: Record<number, number> }
/** For the owner: the questions players complained about, the most reported first. */
export function Flagged({ live, put, open }: { live: Live; put: (p: Partial<Live>) => void; open: (q: Choice | Estimate) => void }) {
  const [list, setList] = useState<Found[] | null>(null), [err, setErr] = useState(false)
  useEffect(() => { import('../net/social').then(a => a.flagged()).then(setList, () => setErr(true)) }, [])
  const all = [...live.extra, ...BANK.mcq, ...BANK.est], drop = (id: string) => { setErr(false); void import('../net/social').then(a => a.unflag(id)).then(() => setList(l => l!.filter(x => x.id !== id)), () => setErr(true)) }
  return <details open={!!list?.length}><summary>{t('flags')} <b>{list?.length ?? ''}</b></summary>{err && <p className="oops">{t('netFail')}</p>}{list && !list.length && <p className="hint">{t('flagsNone')}</p>}
    <ul className="qs flags">{list?.map(f => { const q = all.find(x => x.id === f.id), off = live.hidden.includes(f.id); return <li key={f.id} className={off ? 'off' : ''}><button className="word" disabled={!q} onClick={() => q && open(q)}><b>{q?.text ?? f.id}</b><small>{q && (q.type === 'mcq' ? q.right : `${q.answer} ${q.unit}`)} · {WHY.filter(n => f.why[n]).map(n => `${t(`why${n}` as Key)} (${f.why[n]})`).join('، ')}</small></button>
      <button onClick={() => put({ hidden: off ? live.hidden.filter(x => x !== f.id) : [...live.hidden, f.id] })}>{t(off ? 'show' : 'hide')}</button><button onClick={() => drop(f.id)}>{t('reportDone')}</button></li> })}</ul></details>
}
