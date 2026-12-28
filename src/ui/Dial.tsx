import { useEffect } from 'react'
import type { Board } from '../engine/board'
import type { Phase } from '../engine/types'
import { CONFIG } from '../engine/config'
import { t } from '../i18n/ar'
import { COLORS, DEEP } from './art'
import { Badge } from './art'
import { play } from './sound'
import { lookOf } from '../shop'
import { ArrowTail } from './shopart'

/** An arrow of light in the captain's colour. It points left, its tip is at 0,0. */
export const Arrow = ({ c, look }: { c: number; look?: string }) => <g>
  <ArrowTail id={lookOf(look).arrow} c={COLORS[c]} deep={DEEP[c]} />
  <path d="M0 0L14-7L11 0L14 7Z" fill={COLORS[c]} stroke="#071A21" strokeWidth="1.500" strokeLinejoin="round" />
</g>
export const ArrowIn = ({ c, i, look }: { c: number; i: number; look?: string }) => <svg className="arrowin" style={{ animationDelay: `${i * 0.18}s` }} viewBox="-3 -11 62 22" aria-hidden="true"><Arrow c={c} look={look} /></svg>

/** Number answers land on a ship's compass: the closer the guess, the closer the arrow is to the lamp in the middle. */
export function Dial({ m, ph, fmt }: { m: Board; ph: Extract<Phase, { k: 'est' }>; fmt: (n: number) => string }) {
  const P = m.state.players, ans = ph.q.answer!, shots = ph.order!.filter(p => ph.replies![p].value !== null)
  const many = P.length > 4
  const far = Math.max(1, ...shots.map(p => Math.abs(ph.replies![p].value! - ans)))
  useEffect(() => { const a = shots.map((_, i) => setTimeout(() => play('arrow'), 250 + (shots.length - 1 - i) * 550)); return () => a.forEach(clearTimeout) }, [])
  return <div className="dialbox">
    <svg className="dial" viewBox="-165 -122 330 244" role="img" aria-label={`${t('rightIs')} ${fmt(ans)}`}>
      <circle r="118" fill="#071A21" /><circle r="112" fill="#0F3B47" /><circle r="84" fill="#165060" /><circle r="56" fill="#1F6E7E" /><circle r="28" fill="#2F8E9B" />
      {Array.from({ length: 48 }, (_, i) => <path key={i} d={`M0 ${i % 4 ? -106 : -100}V-112`} transform={`rotate(${i * 7.5})`} stroke="#FFC45C" strokeWidth={i % 4 ? 1.2 : 2.6} />)}
      {[0, 45, 90, 135, 180, 225, 270, 315].map(a => <path key={a} d={a % 90 ? 'M0-62L6-9H-6Z' : 'M0-94L9-9H-9Z'} transform={`rotate(${a})`} fill="#EAF4F1" opacity={a % 90 ? 0.12 : 0.2} />)}
      <circle className="lamp" r="15" fill="#FFE9A8" /><circle r="7" fill="#FFC45C" stroke="#8A5A12" strokeWidth="2" />
      {shots.map((p, i) => {
        const d = Math.abs(ph.replies![p].value! - ans), r = d === 0 ? 0 : 20 + (many ? 76 : 84) * Math.sqrt(d / far), a = [-32, 212, 148, 32, 0, 180, -64, 116][p]
        return <g key={p} transform={`rotate(${a}) translate(${r} 0)`}><g className="shot" style={{ animationDelay: `${0.1 + (shots.length - 1 - i) * 0.55}s` }}><g transform={many ? 'scale(.65)' : undefined}><Arrow c={P[p].captain} look={P[p].look} /></g></g></g>
      })}
    </svg>
    <p className="ans"><small>{t('rightIs')}</small>{fmt(ans)} <small>{ph.q.unit}</small></p>
    <ol>{ph.order!.map((p, i) => <li key={p} className={i === 0 && shots.length ? 'best' : ''}><Badge c={P[p].captain} /><span>{P[p].name}</span><strong>{ph.replies![p].value === null ? t('noAnswer') : fmt(ph.replies![p].value!)}</strong>{ph.mode === 'tide' ? shots.includes(p) && <small>{t('shareOf', { n: CONFIG.shares[P.length][i] })}</small> : i === 0 && shots.length > 0 && <small>{t('first')}</small>}</li>)}</ol>
  </div>
}
