import { t, type Key } from '../i18n/ar'
import { levelGift, levelOf, nextRank, rankAt } from '../levels'
import { Drop } from './art'

export const rankOf = (xp: number) => t(`r${rankAt(levelOf(xp).level)}` as Key)
export const Lv = ({ n }: { n?: number }) => (n ? <i className="lv" aria-label={`${t('level_')} ${n}`}>{n}</i> : null)
/** The road to the next level. */
export function Road({ xp, note }: { xp: number; note?: boolean }) {
  const l = levelOf(xp), left = l.need - l.have, next = nextRank(l.level)
  return <span className="road"><span className="bar" role="progressbar" aria-valuenow={l.have} aria-valuemax={l.need} aria-label={`${t('level_')} ${l.level}`}><i style={{ width: `${Math.min(100, l.have / l.need * 100)}%` }} /></span>
    {note && <span className="roadnote">{left > 0 ? t('toNext', { n: left, m: l.level + 1 }) : t('topLevel')}{next && ` ${t('toRank', { r: t(`r${rankAt(next)}` as Key), m: next })}`}</span>}</span>
}
/** Shown after a match: what was earned, and the new level if there is one. */
export function Climb({ from, to, oil }: { from: number; to: number; oil: boolean }) {
  const a = levelOf(from), b = levelOf(to), up = b.level > a.level, gift = oil ? levelGift(from, to) : 0
  return <section className={`climb${up ? ' up' : ''}`}><Lv n={b.level} /><div><b>{up ? t('levelUp', { n: b.level }) : `${t('level_')} ${b.level}`}{up && rankAt(b.level) > rankAt(a.level) && ` · ${rankOf(to)}`}</b><Road xp={to} /></div><strong>{gift > 0 ? <><Drop />+{gift}</> : `+${to - from}`}</strong></section>
}
