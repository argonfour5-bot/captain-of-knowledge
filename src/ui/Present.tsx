import { useEffect, useRef, useState } from 'react'
import type { Note, Profile } from '../net/account'
import { t } from '../i18n/ar'
import { live } from '../live'
import { ITEMS, itemName } from '../shop'
import { Drop } from './art'
import { Thing } from './Shop'
import { play, wake } from './sound'

const Box = () => <svg className="present" viewBox="0 0 120 110" aria-hidden="true">
  <g className="lid"><path d="M10 38H110V58H10Z" fill="#FF6B57" stroke="#2B1A02" strokeWidth="4" strokeLinejoin="round" /><path d="M52 38H68V58H52Z" fill="#FFE45C" /><path d="M60 38C40 34 30 10 44 8S60 28 60 38C60 28 62 6 76 8S80 34 60 38Z" fill="#FFE45C" stroke="#2B1A02" strokeWidth="4" strokeLinejoin="round" /></g>
  <path d="M17 60H103V104H17Z" fill="#D9503F" stroke="#2B1A02" strokeWidth="4" strokeLinejoin="round" /><path d="M52 60H68V104H52Z" fill="#FFC45C" />
</svg>
/** A gift from the owner. The oil and the item are already in the account; this is the moment the player sees them. */
export function Present({ note, me, took }: { note: Note; me: Profile; took: (p: Profile) => void }) {
  const ref = useRef<HTMLDialogElement>(null), done = useRef(false), item = ITEMS.find(i => i.id === note.item)
  useEffect(() => { ref.current?.showModal(); play('win') }, [])
  const take = () => {
    if (done.current) return
    done.current = true; wake(); play('taken'); const left = { ...me, notes: me.notes.filter(n => n.id !== note.id) }; took(left)
    void import('../net/account').then(a => a.seen(note.id)).catch(() => { /* it is shown again next time */ })
  }
  return <dialog ref={ref} onClose={take}><div className="inner gifted"><Box /><h2>{t('giftCame')}</h2>{note.msg && <p>{note.msg}</p>}
    {note.n > 0 && <b className="sum"><Drop /><span dir="ltr">+{note.n.toLocaleString("en")}</span></b>}{item && <div className="won"><Thing item={item} c={me.captain} /><b>{itemName(item.id)}</b></div>}
    <button className="big" autoFocus onClick={take}>{t('thanks')}</button></div></dialog>
}
const two = (n: number) => `${n}`.padStart(2, '0')
export function isBirthday(born: string | undefined, d = new Date()) {
  const leap = new Date(d.getFullYear(), 1, 29).getMonth() === 1
  return !!born && (born === '02-29' && !leap ? '02-28' : born) === `${two(d.getMonth() + 1)}-${two(d.getDate())}`
}
/** Once a year, on the day the player wrote in his account. The server checks that a year has passed. */
export function Birthday({ me, took }: { me: Profile; took: (p: Profile) => void }) {
  const [state, setState] = useState<'ask' | 'busy' | 'later'>('ask'), n = live().rules.birth
  if (!n || !isBirthday(me.born) || (me.bday && Date.now() - me.bday < 28512000000)) return null
  const go = async () => { wake(); setState('busy'); try { took(await (await import('../net/account')).birthday()); play('win') } catch { setState('later') } }
  return <button className="gift bday" disabled={state !== 'ask'} onClick={go}><Drop />{t(state === 'later' ? 'giftLater' : 'bdayGift', { p: me.name, n })}</button>
}
/** Day and month only. The year is never asked. */
export function Born({ p, busy, save }: { p: Profile; busy: boolean; save: (v: string | null) => void }) {
  const [m0, d0] = (p.born ?? '-').split('-'), [m, setM] = useState(m0), [d, setD] = useState(d0), most = m === '02' ? 29 : ['04', '06', '09', '11'].includes(m) ? 30 : 31, day = d && +d > most ? '' : d
  const pick = (id: string, label: string, v: string, max: number, set: (v: string) => void) => <label className="field">{label}<select id={id} value={v} onChange={e => set(e.target.value)}><option value="">؟</option>{Array.from({ length: max }, (_, i) => <option key={i} value={two(i + 1)}>{i + 1}</option>)}</select></label>
  return <section className="born"><h2>{t('born')}</h2><p>{t('bornNote')}</p><div>{pick('bday', t('day'), day, most, setD)}{pick('bmonth', t('month'), m, 12, setM)}<button className="big" disabled={busy || !m || !day || `${m}-${day}` === p.born} onClick={() => save(`${m}-${day}`)}>{t('keep')}</button></div>
    {p.born && <button className="link" disabled={busy} onClick={() => { setM(''); setD(''); save(null) }}>{t('bornDrop')}</button>}</section>
}
