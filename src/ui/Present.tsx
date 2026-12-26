import { useState } from 'react'
import type { Profile } from '../net/account'
import { t } from '../i18n/ar'
import { live } from '../live'
import { Drop } from './art'
import { play, wake } from './sound'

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
