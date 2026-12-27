import { useState } from 'react'
import { t, type Key } from '../i18n/ar'
import { useLive } from '../live'
import type { Profile } from '../net/account'
import { goalText, whereFrom } from '../goals'
import { EARNED, FREE, ITEMS, SHELVES, flagOf, itemName, lookOf, lookText, price, stepPrice, type Item, type Look, type Shelf } from '../shop'
import { Captain, Drop, ShipPic, TowerPic } from './art'
import { ArrowIn } from './Dial'
import { Emote, Party, flagUri } from './shopart'
import type { Win } from './Prize'
import { play, wake } from './sound'

/** So that أ and ا, or ة and ه, find the same country. */
const plain = (s: string) => s.trim().toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u0652]/g, '')
export function Thing({ item, c }: { item: Item; c: number }) {
  const f = flagOf(item.id)
  if (f) return <img className="flagpic" src={flagUri(f)} alt="" loading="lazy" decoding="async" />
  if (item.shelf === 'emote') return <Emote id={item.id} />
  if (item.shelf === 'tower') return <TowerPic c={c} look={item.id} />
  if (item.shelf === 'sail') return <ShipPic c={c} look={item.id} />
  if (item.shelf === 'arrow') return <ArrowIn c={c} i={0} look={item.id} />
  if (item.shelf === 'title') return <em className="title">{itemName(item.id)}</em>
  if (item.shelf === 'win') return <span className="mini"><Party id={item.id} /></span>
  return <Captain c={c} look={item.id} />
}
/** Everything here costs earned oil, never money, and nothing changes the match. */
export function Shop({ me, captain, took, win, sign, back }: { win: (w: Win) => void; me: Profile | null; captain: number; took: (p: Profile) => void; sign?: () => void; back: () => void }) {
  const set = useLive(), [shelf, setShelf] = useState<Shelf>('hat'), [pick, setPick] = useState<Item | null>(null), [sure, setSure] = useState(false), [busy, setBusy] = useState(false), [msg, setMsg] = useState<Key | null>(null), [find, setFind] = useState('')
  const own = new Set([...FREE, ...(me?.own ?? [])]), worn = lookOf(me?.look)
  const list = ITEMS.filter(i => i.shelf === shelf && (own.has(i.id) || !set.shopOff.includes(i.id)) && (shelf !== 'flag' || !find.trim() || plain(itemName(i.id)).includes(plain(find))))
  const trying: Look = pick && pick.shelf !== 'emote' ? { ...worn, [pick.shelf]: pick.id } : worn, look = lookText(trying)
  const mine = !!pick && own.has(pick.id), on = !!pick && pick.shelf !== 'emote' && worn[pick.shelf] === pick.id, cost = pick ? price(pick.id) : 0, left = (me?.oil ?? 0) - cost
  const run = async (f: (a: typeof import('../net/account')) => Promise<Profile>, ok: Key) => { wake(); setBusy(true); setMsg(null); setSure(false); try { took(await f(await import('../net/account'))); if (ok === 'bought') win({ title: t('gotItem'), item: pick!.id, msg: t(pick!.shelf === 'emote' ? 'emoteHow' : pick!.shelf === 'tower' ? 'towerNow' : 'wornNow') }); else { play('claim'); setMsg(ok) } } catch { setMsg('buyFail') } setBusy(false) }
  const wear = (l: Look) => run(a => a.wear(lookText(l)), 'saved')
  const buy = () => { const p = pick!; if (!sure) { play('tap'); return setSure(true) } void run(a => a.buy(p.id, cost, p.shelf === 'emote' ? undefined : lookText({ ...worn, [p.shelf]: p.id })), 'bought') }
  return <main className="room shop"><header><h1>{t('shop')}</h1>{me && <strong className="purse"><Drop />{me.oil.toLocaleString('en')}</strong>}<button className="ghost" onClick={back}>{t('menu')}</button></header>
    <section className="stage"><Captain c={captain} look={look} /><div>{pick?.shelf === 'emote' ? <Emote key={pick.id} id={pick.id} /> : shelf === 'tower' ? <TowerPic key={trying.tower ?? ''} c={captain} look={look} /> : <><ShipPic c={captain} look={look} /><ArrowIn key={trying.arrow ?? ''} c={captain} i={0} look={look} /></>}{trying.title && <em className="title">{itemName(trying.title)}</em>}</div>{pick?.shelf === 'win' && <Party key={pick.id} id={pick.id} />}</section>
    <nav className="shelves">{SHELVES.map(s => <button key={s} aria-pressed={shelf === s} onClick={() => { wake(); play('tap'); setShelf(s); setPick(null); setSure(false); setMsg(null) }}>{t(`sh_${s}` as Key)}</button>)}</nav>
    {shelf === 'flag' && <input className="flagfind" type="search" value={find} maxLength={30} placeholder={t('findFlag')} aria-label={t('findFlag')} onChange={e => setFind(e.target.value)} />}{shelf === 'flag' && !list.length && <p>{t('noFlag')}</p>}
    <ul className={`goods g-${shelf}`}>{list.map(i => <li key={i.id}><button aria-pressed={pick?.id === i.id} onClick={() => { play('tap'); setPick(i); setSure(false); setMsg(null) }}><Thing item={i} c={captain} />{shelf !== 'title' && <b>{itemName(i.id)}</b>}<small>{own.has(i.id) ? t(i.shelf !== 'emote' && worn[i.shelf] === i.id ? 'wearing' : 'owned') : EARNED.includes(i.id) ? t('tierS') : <><Drop />{price(i.id)}{price(i.id) < stepPrice(i.id) && <s>{stepPrice(i.id)}</s>}</>}</small></button></li>)}</ul>
    <div className="till">{msg ? <p role="status">{t(msg)}</p> : <p>{!pick ? t('shopNote') : !me ? t(sign ? 'shopSign' : 'shopTry') : mine ? itemName(pick.id) : EARNED.includes(pick.id) ? (w => (w ? t('earnGoal', { n: t(goalText(w.k), { n: w.n.toLocaleString('en') }) }) : t('earnOnly')))(whereFrom(pick.id)) : sure ? t('sureBuy', { n: left }) : left < 0 ? t('needOil', { n: -left }) : itemName(pick.id)}</p>}
      {pick && !me && sign && <button className="big" onClick={sign}>{t('signIn')}</button>}
      {pick && me && !mine && !EARNED.includes(pick.id) && <button className="big" disabled={busy || left < 0} onClick={buy}>{busy ? t('connecting') : <>{t(sure ? 'yesBuy' : 'buy')} <Drop />{cost}</>}</button>}
      {pick && me && mine && pick.shelf !== 'emote' && <button className={on ? 'ghost' : 'big'} disabled={busy} onClick={() => void wear({ ...worn, [pick.shelf]: on ? undefined : pick.id })}>{t(on ? 'takeOff' : 'wear')}</button>}
      {pick && mine && pick.shelf === 'emote' && !msg && <p className="tip">{t('emoteHow')}</p>}</div>
  </main>
}
