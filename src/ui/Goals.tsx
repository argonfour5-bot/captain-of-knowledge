import { useState } from 'react'
import type { Profile } from '../net/account'
import { t } from '../i18n/ar'
import { COUNT, DAYS, ROAD, SERIES, collected, daysReady, goalText, roadReady, stateOf, type GoalKey } from '../goals'
import { ITEMS, itemName } from '../shop'
import { Dialog } from './Dialog'
import { Captain, Drop, Icon } from './art'
import { Thing } from './Shop'
import type { Win } from './Prize'
import { play, wake } from './sound'

const TICK = 'M5 13l5 5L19 7'
export const big = (n: number) => n.toLocaleString('en')
/** A medal in the colour of its difficulty. */
export const Medal = ({ tier, off }: { tier: number; off?: boolean }) => <svg className={`medal m${tier}${off ? ' off' : ''}`} viewBox="0 0 40 44" aria-hidden="true"><path d="M11 24L6 42L15 38L20 43L25 38L34 42L29 24Z" fill="#071A21" opacity=".55" /><circle cx="20" cy="17" r="15" fill="currentColor" stroke="#071A21" strokeWidth="2.500" /><path d="M20 7L23 13.700L30 14.400L24.700 19.200L26.200 26.300L20 22.600L13.800 26.300L15.300 19.200L10 14.400L17 13.700Z" fill="#fff" stroke="#071A21" strokeWidth="1.200" strokeLinejoin="round" /></svg>
const Gift = ({ id, c }: { id: string; c: number }) => { const i = ITEMS.find(x => x.id === id)!; return <span className="goods1">{i.shelf === 'hat' || i.shelf === 'back' || i.shelf === 'extra' ? <Captain c={c} look={id} /> : i.shelf === 'title' ? null : <Thing item={i} c={c} />}<em>{itemName(id)}</em></span> }

export function Goals({ me, took, win, close }: { me: Profile; took: (p: Profile) => void; win: (w: Win) => void; close: () => void }) {
  const states = SERIES.map(s => stateOf(me, s)), some = states.some(x => x.ready), [tab, setTab] = useState<'road' | 'ach' | 'days'>(daysReady(me) ? 'days' : some && !roadReady(me) ? 'ach' : 'road'), [busy, setBusy] = useState(false), [err, setErr] = useState(false)
  const take = async (k: GoalKey, n: number, oil: number, item?: string) => {
    wake(); setBusy(true); setErr(false)
    try { took(await (await import('../net/account')).claimGoal(k)); win({ title: t('goalDone'), n: oil, item, msg: t(goalText(k), { n: big(n) }) }) } catch { setErr(true) }
    setBusy(false)
  }
  const next = ROAD[Math.min(me.road, ROAD.length - 1)], from = me.road ? ROAD[me.road - 1][0] : 0, end = me.road >= ROAD.length
  const list = [...states].sort((a, b) => +b.ready - +a.ready || +a.full - +b.full)
  return <Dialog title={t('goals')} close={close}>
    <div className="seg two2" role="tablist">{(['road', 'ach', 'days'] as const).map(k => <button key={k} role="tab" aria-selected={tab === k} onClick={() => { play('tap'); setTab(k) }}>{t(k === 'road' ? 'road' : k === 'ach' ? 'achs' : 'daysTab')}{(k === 'road' ? roadReady(me) : k === 'ach' ? some : daysReady(me)) && <i className="dot" />}</button>)}</div>
    {err && <p className="oops" role="alert">{t('giftLater')}</p>}
    {tab === 'road' ? <>
      <div className="total"><small>{t('sumAll')}</small><b dir="ltr">{big(me.sum)}</b><span className="bar"><i style={{ width: `${end ? 100 : Math.max(0, Math.min(100, (me.sum - from) / (next[0] - from) * 100))}%` }} /></span><p>{end ? t('roadEnd') : roadReady(me) ? t('roadReady') : t('roadLeft', { n: big(next[0] - me.sum) })}</p></div>
      <ol className="sroad">{[...ROAD.slice(me.road), ...ROAD.slice(0, me.road).reverse()].map(([at, oil, item]) => { const i = ROAD.findIndex(r => r[0] === at), got = i < me.road, now = i === me.road && roadReady(me); return <li key={at} className={`${got ? 'got' : now ? 'now' : ''}${item ? ' rich' : ''}`}><b dir="ltr">{big(at)}</b><span className="gives"><strong><Drop />{big(oil)}</strong>{item && <Gift id={item} c={me.captain} />}</span>{got ? <Icon d={TICK} /> : now ? <button className="take" disabled={busy} onClick={() => void take('sum', at, oil, item)}>{t('take')}</button> : <span />}</li> })}</ol>
    </> : tab === 'days' ? <>
      <div className="total"><small>{t('b_days')}</small><b>{me.days}</b><p>{t('daysBest', { n: me.daysTop })}</p></div><p>{t('daysHow')}</p>
      <ol className="sroad">{DAYS.map(([at, oil, item], i) => { const got = i < me.dayGot, now = i === me.dayGot && daysReady(me); return <li key={at} className={`${got ? 'got' : now ? 'now' : ''}${item ? ' rich' : ''}`}><b>{t(at < 11 ? 'dayFew' : 'dayCount', { n: at })}</b><span className="gives"><strong><Drop />{big(oil)}</strong>{item && <Gift id={item} c={me.captain} />}</span>{got ? <Icon d={TICK} /> : now ? <button className="take" disabled={busy} onClick={() => void take('days', at, oil, item)}>{t('take')}</button> : <span />}</li> })}</ol>
    </> : <>
      <p>{t('achNote', { n: collected(me), m: COUNT })}</p>
      <ul className="tasks achs">{list.map(x => <li key={x.s.k} className={x.full ? 'got' : x.ready ? 'now' : ''}><Medal tier={x.tier} off={!x.full && !x.ready} />
        <div><b>{t(goalText(x.s.k), { n: big(x.need) })}</b><span className="bar"><i style={{ width: `${Math.min(100, x.have / x.need * 100)}%` }} /></span>
          <small><em className={`m${x.tier}`}>{t(`tier${x.tier}` as 'tier0')}</em>{t('outOf', { n: big(Math.min(x.have, x.need)), m: big(x.need) })}<span className="pips" aria-label={t('levelsOf', { n: x.level, m: x.s.at.length })}>{x.s.at.map((_, i) => <i key={i} className={i < x.level ? 'on' : ''} />)}</span></small>
          {x.item && !x.full && <Gift id={x.item} c={me.captain} />}</div>
        {x.full ? <Icon d={TICK} /> : <div className="pay"><strong><Drop />{x.oil}</strong>{x.ready && <button className="take" disabled={busy} onClick={() => void take(x.s.k, x.need, x.oil, x.item)}>{t('take')}</button>}</div>}</li>)}</ul></>}
  </Dialog>
}
/** On the last page: the running total, what is next, and every goal this match reached. */
export function Feats({ sum, road, news, run = 0, lost = 0 }: { sum: number; road: number; run?: number; lost?: number; news: { k: GoalKey; n: number }[] }) {
  const next = ROAD.slice(road).find(r => r[0] > sum)
  return <section className="feats" role="status"><p>{t('sumAll')} <b dir="ltr">{big(sum)}</b>{next && <small>{t('roadLeft', { n: big(next[0] - sum) })}</small>}</p>
    {run > 1 ? <p className="run">{t('runNow', { n: run })}</p> : lost > 1 && <small>{t('runEnd', { n: lost })}</small>}{!!news.length && <><ul>{news.map(x => <li key={x.k}><Medal tier={x.k === 'sum' ? 5 : (s => s.from + s.at.indexOf(x.n))(SERIES.find(s => s.k === x.k)!)} />{t(goalText(x.k), { n: big(x.n) })}</li>)}</ul><small>{t('goWait')}</small></>}</section>
}
