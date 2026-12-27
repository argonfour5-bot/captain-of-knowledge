import { useContext } from 'react'
import { flagOf, lookOf } from '../shop'
import { Pics } from './pic'
import { towerParts } from './towers'
import { Back, Extra, Hat, flagUri, shipParts, type Part } from './shopart'
export const COLORS = ['#FFC45C', '#FF6B57', '#62DDB4', '#AE9BFF', '#4AA8FF', '#FF86CF', '#B5D93A', '#DDE6EA']
export const DEEP = ['#8A5A12', '#8E2A20', '#146B52', '#4B3A9E', '#174F8C', '#8E2A6C', '#53690F', '#53626B']

/** Signs of the captains after the first four: star, hexagon, plus, drop. The map and the screens draw the same path. */
const ring = (n: number, r: number, inner = r) => `M${Array.from({ length: inner === r ? n : n * 2 }, (_, i, k = inner === r ? n : n * 2) => { const q = inner !== r && i % 2 ? inner : r, a = (i / k) * 2 * Math.PI - Math.PI / 2; return `${(q * Math.cos(a)).toFixed(2)} ${(q * Math.sin(a)).toFixed(2)}` }).join('L')}Z`
export const signOf = (c: number, r: number) => { const w = r * 0.42, l = r * 1.1; return c === 4 ? ring(5, r * 1.3, r * 0.6) : c === 5 ? ring(6, r * 1.12) : c === 6 ? `M${-w} ${-l}H${w}V${-w}H${l}V${w}H${w}V${l}H${-w}V${w}H${-l}V${-w}H${-w}Z` : `M0 ${-r * 1.35}Q${r * 1.25} ${r * 0.1} ${r * 0.75} ${r * 0.75}Q0 ${r * 1.35} ${-r * 0.75} ${r * 0.75}Q${-r * 1.25} ${r * 0.1} 0 ${-r * 1.35}Z` }
/** Each captain also has a shape, so colour is never the only sign. */
export function Mark({ c, s = 14, x = 0, y = 0 }: { c: number; s?: number; x?: number; y?: number }) {
  const h = s / 2, p = { fill: COLORS[c], stroke: '#071A21', strokeWidth: 1.6 }
  return <g transform={`translate(${x} ${y})`}>
    {c === 0 && <circle r={h} {...p} />}
    {c === 1 && <path d={`M0 ${-h * 1.1}L${h * 1.1} ${h * 0.9}H${-h * 1.1}Z`} strokeLinejoin="round" {...p} />}
    {c === 2 && <rect x={-h * 0.9} y={-h * 0.9} width={s * 0.9} height={s * 0.9} rx="1.5" {...p} />}
    {c > 3 && <path d={signOf(c, h)} strokeLinejoin="round" {...p} />}
    {c === 3 && <path d={`M0 ${-h * 1.2}L${h * 1.1} 0L0 ${h * 1.2}L${-h * 1.1} 0Z`} strokeLinejoin="round" {...p} />}
  </g>
}
export const Badge = ({ c }: { c: number }) => <svg className="mark" viewBox="-10 -10 20 20" aria-hidden="true"><Mark c={c} s={14} /></svg>

const SKIN = ['#E9B48C', '#C98A5E', '#F0C6A0', '#A9714A', '#EDBE98', '#8D5A3B', '#D9A074', '#F3CDAA']
function Cap({ c }: { c: number }) {
  return <g>
    <path d="M22 34C20 18 34 12 50 12S80 18 78 34C70 40 30 40 22 34Z" fill="#F4F1E6" />
    <path d="M24 33C32 39 68 39 76 33L77 42C66 48 34 48 23 42Z" fill={COLORS[c]} />
    <path d="M27 44C38 50 62 50 73 44C70 53 30 53 27 44Z" fill="#0B2F3A" />
    <path d="M50 20l3 9h-6Z" fill={DEEP[c]} /><circle cx="50" cy="19" r="2.6" fill={COLORS[c]} />
  </g>
}
export function Captain({ c, look }: { c: number; look?: string }) {
  const l = lookOf(look), f = flagOf(l.flag), pic = useContext(Pics)[c]
  const flag = f && <g><rect x="2" y="75" width="35" height="24" rx="4" fill="#fff" /><image x="3.500" y="76.500" width="32" height="21" preserveAspectRatio="none" href={flagUri(f)} /></g>
  // A player's own photo takes the place of the drawn face. The hat he bought stays on top.
  if (pic) return <svg className="cap" viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill={DEEP[c]} /><image width="100" height="100" preserveAspectRatio="xMidYMid slice" href={pic} />{l.hat && <g transform="translate(29 1) scale(.42)"><Hat id={l.hat} /></g>}<rect x="2.500" y="2.500" width="95" height="95" rx="18" fill="none" stroke={COLORS[c]} strokeWidth="5" />{flag}</svg>
  return <svg className="cap" viewBox="0 0 100 100" aria-hidden="true">
    <rect width="100" height="100" fill={DEEP[c]} />
    {l.back ? <Back id={l.back} /> : <circle cx="50" cy="46" r="38" fill={COLORS[c]} opacity=".22" />}
    {c === 0 && <path d="M20 58C16 28 34 20 50 20S84 28 80 58C82 78 74 92 68 96H32C26 92 18 78 20 58Z" fill="#17505E" />}
    {c === 2 && <g fill="#3A2018"><circle cx="24" cy="54" r="12" /><circle cx="76" cy="54" r="12" /><circle cx="21" cy="68" r="11" /><circle cx="79" cy="68" r="11" /><circle cx="29" cy="42" r="11" /><circle cx="71" cy="42" r="11" /></g>}
    {c === 4 && <path d="M22 60C16 26 36 20 50 20S84 26 78 60C80 76 88 84 90 96C80 98 74 92 72 84H28C26 92 20 98 10 96C12 84 20 76 22 60Z" fill="#5B2E1A" />}
    {c === 6 && <path d="M20 58C16 28 34 20 50 20S84 28 80 58C82 78 74 92 68 96H32C26 92 18 78 20 58Z" fill="#7A3FC4" />}
    <path d="M12 104C14 84 32 80 50 80S86 84 88 104Z" fill="#0B2F3A" />
    <path d="M38 80L50 92L62 80L58 76H42Z" fill={COLORS[c]} />
    <rect x="42" y="68" width="16" height="15" rx="6" fill={SKIN[c]} />
    <path d="M28 48C28 34 72 34 72 48V58C72 72 62 79 50 79S28 72 28 58Z" fill={SKIN[c]} />
    {c === 1 && <path d="M28 54C31 60 38 62 50 62S69 60 72 54V62C72 78 62 88 50 88S28 78 28 62Z" fill="#2B2320" />}
    {c === 5 && <path d="M27 52C24 40 28 36 33 36L32 54ZM73 52C76 40 72 36 67 36L68 54Z" fill="#17110E" />}
    {c === 7 && <><path d="M28 54C31 60 38 62 50 62S69 60 72 54V62C74 84 60 94 50 96C40 94 26 84 28 62Z" fill="#E9EEF0" /><path d="M27 52C24 42 28 38 33 38L32 54ZM73 52C76 42 72 38 67 38L68 54Z" fill="#E9EEF0" /></>}
    {c === 3 && <path d="M27 50C26 42 30 38 34 38L32 54ZM73 50C74 42 70 38 66 38L68 54Z" fill="#1D1715" />}
    <g fill="#1B1412"><circle cx="41" cy="57" r="3" /><circle cx="59" cy="57" r="3" /></g>
    <g fill="none" stroke="#1B1412" strokeWidth="2.2" strokeLinecap="round"><path d="M36 50q5-3 9 0M55 50q5-3 9 0" />{c !== 1 && <path d="M43 68q7 6 14 0" />}</g>
    {c === 5 && <path d="M38 66Q44 60 50 64Q56 60 62 66Q56 69 50 66.500Q44 69 38 66Z" fill="#17110E" />}
    {c === 4 && <g fill="none" stroke="#1B1412" strokeWidth="1.800" strokeLinecap="round"><path d="M36 55l-4-2M64 55l4-2" /></g>}
    {c === 7 && <g stroke="#17110E" strokeWidth="2.200"><path d="M29 46L73 60" /><path d="M52 51Q60 48 66 53Q66 63 59 64Q52 62 52 51Z" fill="#17110E" /></g>}
    {c === 1 && <path d="M43 69q7 5 14 0" fill="none" stroke="#F4D9C4" strokeWidth="2.4" strokeLinecap="round" />}
    {c === 3 && <g fill="none" stroke="#F4F1E6" strokeWidth="2.2"><circle cx="41" cy="57" r="7.5" /><circle cx="59" cy="57" r="7.5" /><path d="M48.500 57h3" /></g>}
    {c === 0 && <path d="M26 50C28 72 34 82 50 84C66 82 72 72 74 50L80 62C80 86 64 94 50 94S20 86 20 62Z" fill="#1E6374" />}
    {c === 6 && <path d="M26 50C28 72 34 82 50 84C66 82 72 72 74 50L80 62C80 86 64 94 50 94S20 86 20 62Z" fill="#9A5FE0" />}
    {l.hat ? <Hat id={l.hat} /> : <Cap c={c} />}{l.extra && <Extra id={l.extra} />}
    {flag}
  </svg>
}
/** A little ship for each captain, with the sail and flag from the shop. */
const tone = (v: string | null | undefined, c: number) => (v === 'C' ? COLORS[c] : v === 'D' ? DEEP[c] : v ?? undefined)
export function Ship({ c, look }: { c: number; look?: string }) {
  const l = lookOf(look), f = flagOf(l.flag)
  return <g strokeLinejoin="round"><ellipse cx="0" cy="11" rx="17" ry="3.500" fill="#071A21" opacity=".45" />
    {shipParts(c, l.sail, !!f).map(([d, fill, stroke, w]: Part, i) => <path key={i} d={d} fill={fill ? tone(fill, c) : 'none'} stroke={tone(stroke, c)} strokeWidth={w} />)}
    {f && <image x="1" y="-31" width="15" height="10" preserveAspectRatio="none" href={flagUri(f)} />}</g>
}
export const ShipPic = ({ c, look }: { c: number; look?: string }) => <svg className="shippic" viewBox="-20 -34 40 50" aria-hidden="true"><Ship c={c} look={look} /></svg>
export const TowerPic = ({ c, look }: { c: number; look?: string }) => <svg className="towerpic" viewBox="-17 -32 34 45" aria-hidden="true"><ellipse cy="9.500" rx="15" ry="3" fill="#071A2166" />{towerParts(c, lookOf(look).tower).map(([d, f, s, w], i) => <path key={i} d={d} fill={f === 'C' ? COLORS[c] : f === 'D' ? DEEP[c] : f ?? 'none'} stroke={s === 'C' ? COLORS[c] : s === 'D' ? DEEP[c] : s} strokeWidth={w} strokeLinejoin="round" strokeLinecap="round" />)}</svg>
export function Lighthouse({ lit }: { lit: boolean }) {
  return <g>
    <path d="M-5 10L-3.400-8H3.400L5 10Z" fill={lit ? '#F7F3E8' : '#3F646C'} />
    <path d="M-4.500 5L-4.100 0H4.100L4.500 5Z" fill={lit ? '#D9503F' : '#2F525A'} />
    <rect x="-3.500" y="-14" width="7" height="6" rx="1" fill={lit ? '#FFE9A8' : '#16343D'} />
    <path d="M-5-14L0-19L5-14Z" fill={lit ? '#D9503F' : '#2F525A'} />
    <path d="M-5-8H5" stroke={lit ? '#0B2F3A' : '#16343D'} strokeWidth="1.800" />
  </g>
}
export const CAT_ICON: Record<string, string> = {
  geo: 'M12 3a9 9 0 100 18 9 9 0 000-18ZM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', hist: 'M4 20h16M5 9h14L12 4ZM7 9v8M12 9v8M17 9v8M5 17h14',
  sci: 'M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3M7.500 15h9', sport: 'M12 3a9 9 0 100 18 9 9 0 000-18ZM5.500 6c4 3 4 9 0 12M18.500 6c-4 3-4 9 0 12',
  lang: 'M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2ZM12 6v14', food: 'M3 12h18a9 9 0 01-18 0ZM8 8c-1-2 1-2 0-4M13 8c-1-2 1-2 0-4',
  tech: 'M7 7h10v10H7ZM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4', art: 'M12 3a9 9 0 100 18c2 0 2-2 1-3s0-3 2-3h3c2 0 3-2 3-4 0-5-4-8-9-8ZM8 10h.01M12 7h.01M16 10h.01',
  tv: 'M3 6h18v12H3ZM8 21h8M8 2l4 4 4-4', song: 'M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0ZM20 16a3 3 0 11-6 0 3 3 0 016 0Z', game: 'M7 8h10a5 5 0 015 5c0 3-1 5-3 5s-2-3-4-3H9c-2 0-2 3-4 3s-3-2-3-5a5 5 0 015-5ZM7 11v3M5.500 12.500h3M16 11h.01M18 13h.01',
  car: 'M3 16v-4l2-5h12l4 5v4ZM3 12h18M7 19a2 2 0 100-4 2 2 0 000 4ZM17 19a2 2 0 100-4 2 2 0 000 4Z', animal: 'M12 12c3 0 5 3 5 5s-2 3-5 3-5-1-5-3 2-5 5-5ZM6 11a2 2 0 100-4 2 2 0 000 4ZM18 11a2 2 0 100-4 2 2 0 000 4ZM10 8a2 2 0 100-4 2 2 0 000 4ZM15 8a2 2 0 100-4 2 2 0 000 4Z',
  lead: 'M12 12a4 4 0 100-8 4 4 0 000 8ZM4 21c0-5 4-7 8-7s8 2 8 7ZM12 14v5', gen: 'M12 3a9 9 0 100 18 9 9 0 000-18ZM9 9c0-4 6-4 6 0 0 2-3 2-3 5M12 17h.01',
}
export const HELP_ICON = { spyglass: 'M4 14l10-6 3 5-10 6ZM14 8l4-3 3 6-4 2M7 19l-2-6', hourglass: 'M6 3h12M6 21h12M7 3c0 6 10 6 10 18M17 3c0 6-10 6-10 18' }
export const Icon = ({ d }: { d: string }) => <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
export const Drop = () => <svg className="drop" viewBox="0 0 16 20" aria-hidden="true"><path d="M8 1C11 6 15 9 15 13A7 6.500 0 011 13C1 9 5 6 8 1Z" fill="#FFC45C" /></svg>

export function Harbor({ c, look }: { c: number; look?: string }) {
  return <svg className="harbor" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs>
      <linearGradient id="hs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#071A21" /><stop offset="1" stopColor="#1A5563" /></linearGradient>
      <linearGradient id="hb" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stopColor="#FFE9A8" stopOpacity=".85" /><stop offset="1" stopColor="#FFC45C" stopOpacity="0" /></linearGradient>
    </defs>
    <rect width="400" height="300" fill="url(#hs)" />
    {[[40, 40], [92, 74], [150, 30], [206, 62], [262, 24], [352, 38], [24, 104], [180, 104], [376, 92]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 1.300 : 2} fill="#EAF4F1" opacity=".75" />)}
    <path className="beam" d="M306 87L-30 20V150Z" fill="url(#hb)" />
    <path d="M0 176C60 160 90 182 150 170S250 158 400 176V300H0Z" fill="#134653" />
    <path d="M236 196C250 160 284 150 312 152S386 166 400 192V214H226Z" fill="#0A2730" /><path d="M250 190C268 166 290 160 312 160S372 172 392 192Z" fill="#2C7A62" />
    <path d="M290 164L297 98H317L324 164Z" fill="#F7F3E8" /><path d="M292 146L294.500 124H319.500L322 146Z" fill="#D9503F" />
    <rect x="297" y="76" width="20" height="20" rx="2" fill="#FFE9A8" /><path d="M290 76L307 58L324 76Z" fill="#D9503F" /><path d="M289 98H325" stroke="#0A2730" strokeWidth="6" strokeLinecap="round" />
    <path d="M0 204C50 192 90 214 150 202S260 194 400 208V300H0Z" fill="#0F3B47" />
    <g className="bob"><g transform="translate(118 200) scale(3.100)"><Ship c={c} look={look} /></g></g>
    <path d="M0 236C60 222 110 246 180 232S310 226 400 240V300H0Z" fill="#0B2F3A" /><path d="M0 264C70 254 130 274 210 262S330 256 400 268V300H0Z" fill="#092730" />
  </svg>
}
