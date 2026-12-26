import { useState } from 'react'
import { t } from '../i18n/ar'
import { HARD, MIN_TOPICS, skipped, topics, useLive, type Hard } from '../live'
import { CAT_ICON, Icon } from './art'
import { play, wake } from './sound'

/** The player chooses what he is asked about. At least three topics stay on, so a match never runs out of questions. */
export function Topics({ off, set, open }: { off: string[]; set: (off: string[]) => void; open?: boolean }) {
  useLive()
  const all = topics(), no = skipped(off) as string[], n = all.length - no.length, [few, setFew] = useState(false)
  const flip = (c: string) => {
    wake(); const on = !no.includes(c)
    if (on && n <= MIN_TOPICS) { play('wrong'); return setFew(true) }
    play('tap'); setFew(false); set(on ? [...no, c] : no.filter(x => x !== c))
  }
  return <details className="topics" open={open}><summary><Icon d="M4 6h16M4 12h16M4 18h16M8 4v4M15 10v4M10 16v4" />{t('topics')}<b>{no.length ? t('outOf', { n, m: all.length }) : t('allTopics')}</b></summary>
    <p>{t('topicsHint')}</p>
    <div>{all.map(c => <button type="button" key={c} aria-pressed={!no.includes(c)} onClick={() => flip(c)}><Icon d={CAT_ICON[c]} />{t(c)}</button>)}</div>
    {few && <p className="oops" role="alert">{t('fewTopics', { n: MIN_TOPICS })}</p>}
    {no.length > 0 && <button type="button" className="link" onClick={() => { play('tap'); setFew(false); set([]) }}>{t('allBack')}</button>}
  </details>
}
/** How hard the questions are. It counts for everybody in the match. */
export const Hardness = ({ value, set }: { value: Hard; set: (h: Hard) => void }) => <fieldset className="seg"><legend>{t('hardness')}</legend>{HARD.map(h => <label key={h}><input type="radio" name="hard" checked={value === h} onChange={() => { wake(); play('tap'); set(h) }} /><span>{t(`hq_${h}`)}</span></label>)}</fieldset>
