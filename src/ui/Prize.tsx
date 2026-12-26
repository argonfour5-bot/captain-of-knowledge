import { useEffect, useRef } from 'react'
import { t, type Key } from '../i18n/ar'
import { ITEMS, itemName, lookOf } from '../shop'
import { Captain, Drop } from './art'
import { Thing } from './Shop'
import { Party } from './shopart'
import { buzz, play, wake } from './sound'

export interface Win { title: string; msg?: string; n?: number; item?: string; button?: string; box?: boolean }
const TIER: Record<string, Key> = { a: 'tierA', b: 'tierB', c: 'tierC', d: 'tierD', s: 'tierS' }
const Box = () => <svg className="present" viewBox="0 0 120 110" aria-hidden="true">
  <g className="lid"><path d="M10 38H110V58H10Z" fill="#FF6B57" stroke="#2B1A02" strokeWidth="4" strokeLinejoin="round" /><path d="M52 38H68V58H52Z" fill="#FFE45C" /><path d="M60 38C40 34 30 10 44 8S60 28 60 38C60 28 62 6 76 8S80 34 60 38Z" fill="#FFE45C" stroke="#2B1A02" strokeWidth="4" strokeLinejoin="round" /></g>
  <path d="M17 60H103V104H17Z" fill="#D9503F" stroke="#2B1A02" strokeWidth="4" strokeLinejoin="round" /><path d="M52 60H68V104H52Z" fill="#FFC45C" />
</svg>
/** The big moment: a full screen with light, confetti and what the player just got. Used for the shop and for every gift. */
export function Prize({ win, c, look, close }: { win: Win; c: number; look?: string; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), done = useRef(false), item = ITEMS.find(i => i.id === win.item)
  const tier = item ? TIER[item.id[0]] && item.id[1] === '_' ? item.id[0] : 'a' : 'g', worn = item && (['hat', 'extra', 'back', 'flag'] as string[]).includes(item.shelf)
  useEffect(() => { ref.current?.showModal(); play('unlock'); buzz([40, 50, 90]) }, [])
  const end = () => { if (done.current) return; done.current = true; wake(); play('tap'); close() }
  return <dialog ref={ref} className="prize" onClose={end}><div className={`glory t-${tier}`}>
    <i className="rays" aria-hidden="true" /><Party id="b_confetti" />
    <h2>{win.title}</h2>
    <div className="won">{item ? worn ? <Captain c={c} look={look && lookOf(look)[item.shelf as 'hat'] === item.id ? look : item.id} /> : <Thing item={item} c={c} /> : win.box ? <Box /> : <span className="oildrop"><Drop /></span>}</div>
    {item && <div className="named"><small>{t(TIER[tier])}</small>{item.shelf !== 'title' && <b>{itemName(item.id)}</b>}</div>}
    {!!win.n && <b className="sum"><Drop /><span dir="ltr">+{win.n.toLocaleString('en')}</span></b>}
    {win.msg && <p>{win.msg}</p>}
    <button className="big" autoFocus onClick={end}>{win.button ?? t('great')}</button></div></dialog>
}
