// Drawings of everything in the shop. All are our own, except the country flags (country-flag-icons, MIT).
import { RAW } from './flags'

export const hasFlag = (f: string) => f in RAW
const uris = new Map<string, string>()
export function flagUri(f: string) { let u = uris.get(f); if (!u) { u = `data:image/svg+xml,${encodeURIComponent((RAW[f] ?? '').replace('<svg ', '<svg width="90" height="60" preserveAspectRatio="none" '))}`; uris.set(f, u) } return u }
const pics = new Map<string, HTMLImageElement>()
export function flagPic(f: string) { let i = pics.get(f); if (!i) { i = new Image(90, 60); i.src = flagUri(f); pics.set(f, i) } return i.complete && i.naturalWidth ? i : null }

const K = '#0B2F3A', W = '#F4F1E6', G = '#FFC45C', GD = '#B5761B', R = '#E2503F'
const star = (x: number, y: number, r: number) => `M${Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; return `${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}` }).join('L')}Z`

export function Back({ id }: { id: string }) {
  switch (id) {
    case 'a_dawn': return <><rect width="100" height="100" fill="#F2875B" /><rect y="58" width="100" height="42" fill="#C24E5B" /><circle cx="50" cy="58" r="36" fill="#FFD27A" /><path d="M0 66H100M0 76H100M0 87H100" stroke="#8E3350" strokeWidth="4" /></>
    case 'a_palm': return <><rect width="100" height="100" fill="#3FB7A6" /><circle cx="78" cy="22" r="13" fill="#FFE9A8" /><g fill="none" stroke="#14695E" strokeWidth="5" strokeLinecap="round"><path d="M10 100C14 70 12 50 18 32M18 32C8 24 2 28-4 36M18 32C14 20 6 16-2 16M18 32C24 18 34 18 40 24M18 32C28 28 34 34 36 44" /></g></>
    case 'b_stars': return <><rect width="100" height="100" fill="#1B2350" /><g fill="#FFE9A8">{[[14, 16, 6], [84, 12, 8], [90, 50, 5], [10, 52, 7], [30, 6, 3], [66, 7, 3.5], [92, 82, 6], [8, 84, 4]].map(([x, y, r]) => <path key={x} d={star(x, y, r)} />)}</g></>
    case 'b_waves': return <><rect width="100" height="100" fill="#0E6E8C" /><g fill="none" stroke="#7FD3D8" strokeWidth="5">{[8, 28, 48, 68, 88].map((y, i) => <path key={y} opacity={1 - i * 0.12} d={`M-10 ${y}q10-10 20 0t20 0 20 0 20 0 20 0 20 0`} />)}</g></>
    case 'c_aurora': return <><rect width="100" height="100" fill="#0E1B3D" /><path d="M-5 60C20 10 40 50 60 14S95 30 108 0V34C90 60 78 34 60 54S20 50-5 92Z" fill="#45E0A8" opacity=".85" /><path d="M-5 40C15 0 40 30 58 0H80C60 30 40 40 25 36S5 50-5 66Z" fill="#9C7BFF" opacity=".8" /></>
    case 's_storm': return <><rect width="100" height="100" fill="#1A1238" /><path d="M-6 26Q6 4 26 12Q38-6 56 8Q76-2 84 16Q108 14 106 36H-6Z" fill="#4B3A7E" /><path d="M-6 30Q14 18 30 26Q50 14 66 26Q86 18 106 32V38H-6Z" fill="#6B57A8" /><g className="bolts"><path d="M18 34L6 62H15L4 96L30 54H20L30 34Z" fill="#FFE45C" stroke="#FF8A3D" strokeWidth="1.500" /><path d="M84 34L74 58H83L76 92L98 52H88L96 34Z" fill="#FFF3A8" stroke="#FFC45C" strokeWidth="1.500" /></g><path d="M-6 92Q8 82 22 92T50 92 78 92 106 92V104H-6Z" fill="#2C6FA8" /></>
    case 's_galaxy': return <><rect width="100" height="100" fill="#120B33" /><g transform="rotate(-24 50 50)"><ellipse cx="50" cy="50" rx="62" ry="26" fill="#5B2FA8" opacity=".75" /><ellipse cx="50" cy="50" rx="48" ry="17" fill="#C45CD9" opacity=".7" /><ellipse cx="50" cy="50" rx="30" ry="10" fill="#FFD9F2" opacity=".9" /><path d="M-10 38C20 18 70 18 108 44M-8 62C30 84 78 82 110 58" fill="none" stroke="#7FD3D8" strokeWidth="3" opacity=".8" /></g><g fill="#fff">{[[10, 14, 5], [86, 12, 6], [93, 78, 5], [8, 84, 6], [28, 8, 3], [72, 92, 3.5], [95, 40, 3]].map(([x, y, r]) => <path key={x} d={star(x, y, r)} />)}</g></>
    case 'd_rays': return <><rect width="100" height="100" fill="#D98E1F" /><g fill="#FFD978">{Array.from({ length: 12 }, (_, i) => <path key={i} d="M50 50L42-40H58Z" transform={`rotate(${i * 30} 50 50)`} />)}</g><circle cx="50" cy="50" r="34" fill="#FFF0BF" opacity=".55" /></>
  }
  return null
}
export function Hat({ id }: { id: string }) {
  switch (id) {
    case 's_laurel': return <g stroke="#7A5210" strokeWidth="1.600" strokeLinejoin="round"><path d="M50 40Q22 42 14 14M50 40Q78 42 86 14" fill="none" stroke={GD} strokeWidth="4" strokeLinecap="round" />{[[16, 18, -75], [17, 29, -50], [24, 37, -25], [34, 42, -8], [24, 17, -20], [29, 28, 0], [38, 34, 10]].map(([x, y, a]) => <g key={a} fill={G}><path d="M0-9Q6-2 0 8Q-6-2 0-9Z" transform={`translate(${x} ${y}) rotate(${a})`} /><path d="M0-9Q6-2 0 8Q-6-2 0-9Z" transform={`translate(${100 - x} ${y}) rotate(${-a})`} /></g>)}<path d={star(50, 36, 10)} fill="#FFF0BF" /></g>
    case 's_flame': return <g strokeLinejoin="round"><path d="M22 43C10 26 24 22 20 6C32 12 34 20 36 22C36 8 46 6 50-8C54 6 64 8 64 22C66 20 68 12 80 6C76 22 90 26 78 43Q50 52 22 43Z" fill="#FF6B3C" stroke="#7A2618" strokeWidth="2.500" /><path d="M31 41C24 32 31 28 30 21C38 26 40 32 42 32C42 24 48 20 50 11C52 20 58 24 58 32C60 32 62 26 70 21C69 28 76 32 69 41Q50 47 31 41Z" fill="#FFC45C" /><path d="M43 41Q42 33 50 27Q58 33 57 41Q50 44 43 41Z" fill="#FFF6D8" /></g>
    case 'a_bandana': return <g><path d="M75 36L90 30L86 42L94 50L76 45Z" fill="#B7372A" /><path d="M24 46C21 22 36 13 50 13S79 22 76 46C62 38 38 38 24 46Z" fill={R} /><g fill={W}><circle cx="36" cy="28" r="3" /><circle cx="50" cy="21" r="3" /><circle cx="64" cy="28" r="3" /><circle cx="50" cy="33" r="3" /></g></g>
    case 'a_beanie': return <g><circle cx="50" cy="10" r="8" fill={W} /><path d="M25 40C22 20 36 12 50 12S78 20 75 40Z" fill="#3C7DC4" /><path d="M28 27H72" stroke={W} strokeWidth="5" /><rect x="22" y="35" width="56" height="12" rx="6" fill="#2A5C94" /></g>
    case 'b_straw': return <g><ellipse cx="50" cy="39" rx="42" ry="9" fill="#E8B955" /><path d="M29 38C29 18 38 12 50 12S71 18 71 38Q50 46 29 38Z" fill="#F5D27B" /><path d="M29 31Q50 39 71 31V38Q50 46 29 38Z" fill={R} /></g>
    case 'b_party': return <g><path d="M50-2L73 40Q50 49 27 40Z" fill="#8E5BE0" /><path d="M42 13L60 17M36 25L67 30M30 36L72 39" stroke={G} strokeWidth="4" /><path d={star(50, 2, 8)} fill={G} /></g>
    case 'b_chef': return <g><path d="M30 34C12 32 16 10 32 13C36 0 64 0 68 13C84 10 88 32 70 34Z" fill="#fff" /><path d="M29 30H71V44Q50 50 29 44Z" fill="#E4EAE6" /><path d="M40 20V32M50 17V32M60 20V32" stroke="#C5D2CD" strokeWidth="2.5" /></g>
    case 'c_tricorn': return <g><path d="M30 34C28 14 40 8 50 8S72 14 70 34Z" fill="#26313B" /><path d="M6 34C20 40 26 22 50 27S80 40 94 34C88 52 66 45 50 45S12 52 6 34Z" fill="#1A232B" stroke={G} strokeWidth="3" strokeLinejoin="round" /><path d={star(50, 35, 7)} fill={G} /></g>
    case 'c_diver': return <g><path d="M50 14A38 38 0 0188 52C88 74 76 88 50 88S12 74 12 52A38 38 0 0150 14ZM50 30C34 30 26 38 26 54S36 78 50 78 74 70 74 54 66 30 50 30Z" fill="#C98A3A" fillRule="evenodd" /><ellipse cx="50" cy="54" rx="24" ry="24" fill="#A9E3E8" opacity=".22" /><path d="M50 30C34 30 26 38 26 54S36 78 50 78 74 70 74 54 66 30 50 30Z" fill="none" stroke="#8A5A12" strokeWidth="3" /><rect x="41" y="7" width="18" height="10" rx="3" fill="#8A5A12" /><path d="M35 42Q40 36 47 36" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".8" /></g>
    case 'd_crown': return <g><path d="M22 42L17 12L34 25L50 5L66 25L83 12L78 42Q50 51 22 42Z" fill={G} stroke={GD} strokeWidth="2.5" strokeLinejoin="round" /><circle cx="50" cy="31" r="5" fill={R} /><circle cx="33" cy="33" r="3.500" fill="#3FB7A6" /><circle cx="67" cy="33" r="3.500" fill="#3FB7A6" /><g fill="#FFF0BF"><circle cx="17" cy="11" r="4" /><circle cx="50" cy="5" r="4.500" /><circle cx="83" cy="11" r="4" /></g></g>
  }
  return null
}
export function Extra({ id }: { id: string }) {
  switch (id) {
    case 'a_shades': return <g><path d="M26 53H74" stroke="#111A1F" strokeWidth="4" /><path d="M29 51H48V57C48 66 31 66 29 57ZM52 51H71V57C69 66 52 66 52 57Z" fill="#111A1F" /><path d="M33 54L38 62M56 54L61 62" stroke="#7FD3D8" strokeWidth="2.500" /></g>
    case 'a_rose': return <g><path d="M74 54Q82 58 86 50" stroke="#2C7A62" strokeWidth="4" fill="none" /><g fill="#F0628A">{[0, 72, 144, 216, 288].map(a => <circle key={a} cx="77" cy="38" r="6.500" transform={`rotate(${a} 77 45)`} />)}</g><circle cx="77" cy="45" r="5" fill={G} /></g>
    case 'b_monocle': return <g fill="none"><circle cx="59" cy="57" r="10" fill="#A9E3E8" fillOpacity=".3" stroke={G} strokeWidth="3.500" /><path d="M68 62Q76 76 70 90" stroke={G} strokeWidth="2" /></g>
    case 's_phoenix': return <g className="phoenix"><path d="M80 84Q70 98 58 100Q70 90 74 80ZM84 86Q82 100 74 108Q78 96 78 84Z" fill="#FF6B3C" /><path className="wing" d="M78 74Q104 66 104 34Q96 46 90 44Q96 32 90 24Q84 42 76 46Q72 60 78 74Z" fill="#FF8A3D" stroke="#B0301C" strokeWidth="1.500" strokeLinejoin="round" /><path className="wing" d="M80 70Q95 62 96 46Q90 54 86 52Q80 58 80 70Z" fill="#FFE45C" /><ellipse cx="77" cy="75" rx="10" ry="14" fill={G} stroke="#B0301C" strokeWidth="1.500" transform="rotate(12 77 75)" /><circle cx="72" cy="58" r="8.500" fill={G} stroke="#B0301C" strokeWidth="1.500" /><path d="M72 50Q66 40 72 34Q73 42 78 40Q82 46 76 51Z" fill="#FF6B3C" /><path d="M64 56L55 61L65 63Z" fill="#7A2618" /><circle cx="70" cy="57" r="2.600" fill="#fff" /><circle cx="69.500" cy="57" r="1.400" fill="#111" /></g>
    case 's_world': return <g><path d="M66 78L62 98L73 92L80 100L84 80Z" fill="#7A3FC4" /><circle cx="76" cy="70" r="16" fill={G} stroke={GD} strokeWidth="2.500" /><circle cx="76" cy="70" r="11.500" fill="#2C8FC4" stroke={GD} strokeWidth="1.500" /><path d="M67 65Q71 59 76 61T80 66 74 70 73 76Q68 73 67 65ZM80 71Q86 69 86 73T80 79 78 75Z" fill="#62DDB4" /></g>
    case 's_week': return <g><path d="M66 74L74 92L80 86L88 90L82 72Z" fill="#D9503F" /><path d={star(76, 70, 15)} fill={G} stroke={GD} strokeWidth="2.500" strokeLinejoin="round" /><circle cx="76" cy="70" r="8" fill="#0B2F3A" /><text x="76" y="75" textAnchor="middle" fontFamily="Lalezar,sans-serif" fontSize="14" fill="#FFF3CF">7</text></g>
    case 'b_medal': return <g><path d="M36 78L50 92L64 78L58 76L50 84L42 76Z" fill="#3C7DC4" /><circle cx="50" cy="91" r="9" fill={G} stroke={GD} strokeWidth="2" /><path d={star(50, 91, 5.5)} fill="#fff" /></g>
    case 'c_parrot': return <g><path d="M80 92Q74 104 82 104L90 92Z" fill="#2B62B8" /><ellipse cx="83" cy="78" rx="11" ry="17" fill={R} /><path d="M86 70Q98 80 89 95Q80 86 86 70Z" fill="#3C7DC4" /><circle cx="81" cy="62" r="9.500" fill={R} /><path d="M73 60Q64 62 70 71Q75 70 76 65Z" fill={G} /><circle cx="79" cy="60" r="3.600" fill="#fff" /><circle cx="78.500" cy="60" r="1.800" fill="#111" /></g>
    case 'c_cat': return <g><path d="M7 74L6 58L15 65H23L32 58L31 74Z" fill="#E79A48" strokeLinejoin="round" /><ellipse cx="19" cy="75" rx="13" ry="10.500" fill="#E79A48" /><path d="M8 100C6 86 12 82 19 82S32 86 30 100Z" fill="#E79A48" /><path d="M19 65V70M14 66V69M24 66V69" stroke="#A85F1C" strokeWidth="2" /><circle cx="14" cy="74" r="2" fill="#111" /><circle cx="24" cy="74" r="2" fill="#111" /><path d="M16 79q1.500 2 3 0q1.500 2 3 0" stroke="#111" strokeWidth="1.500" fill="none" /></g>
  }
  return null
}

/** One part of a ship: a path, its fill, and an outline. "C" is the captain's colour and "D" its dark tone. The same list is drawn on the page and on the map. */
export type Part = [d: string, fill: string | null, stroke?: string, width?: number]
const SAIL = 'M-13-19H13C16-13 16-5 13 1H-13C-10-5-10-13-13-19Z'
const SAILS: Record<string, Part[]> = {
  a_stripes: [[SAIL, W], ['M-13-19H-7C-4-13-4-5-7 1H-13C-10-5-10-13-13-19ZM0-19H7C10-13 10-5 7 1H0C3-5 3-13 0-19Z', 'C']],
  a_sun: [[SAIL, '#F9E3B0'], ['M7.500-9A6 6 0 11-4.500-9A6 6 0 017.500-9Z', '#F2875B'], ['M1.500-18V-16.500M1.500-1.500V0M-8-9H-6.500M9.500-9H11', null, '#F2875B', 1.6]],
  b_moon: [[SAIL, '#1B2350'], ['M4-16A7.500 7.500 0 104-2A6 6 0 014-16Z', '#FFE9A8'], [star(8, -9, 2.6), '#FFE9A8']],
  b_fish: [[SAIL, '#BFEDE6'], ['M-7-9C-3-15 5-15 9-9C5-3-3-3-7-9ZM-6-9L-11-13.500V-4.500Z', '#0E6E8C'], ['M6-11A1 1 0 116-9A1 1 0 016-11Z', '#fff']],
  c_star: [[SAIL, '#5B2FA8'], [star(1.5, -8.5, 8), G]],
  d_goldsail: [[SAIL, G, GD, 1.2], ['M-6-4L-8-14L-2.500-10L1.500-16L5.500-10L11-14L9-4Z', '#FFF6D8', GD, 1]],
}
const OWN: Part[][] = [
  [['M2-19C14-13 14-2 13 2H2Z', W]], [['M-12-15H12L9 1H-9Z', W], ['M-11-9H11', null, 'C', 3]],
  [['M2-19L14 2H2Z', W], ['M-2-14L-11 2H-2Z', 'C']], [['M0-20C15-17 15 0 0 2C5-6 5-13 0-20Z', W], ['M0-20C-10-14-10-2 0 2', 'C']],
]
export const shipParts = (c: number, sail?: string, flag?: boolean): Part[] => [[flag ? 'M0 5V-31' : 'M0 5V-20', null, '#3C2A1C', 2], ...(SAILS[sail ?? ''] ?? OWN[c % OWN.length]), ['M-16 3H16C15 10 10 12 6 12H-7C-12 12-15 8-16 3Z', 'C', '#071A21', 1.5], ['M-13 7H13', null, 'D', 1.8]]

/** The arrow points left with its tip at 0,0. The head keeps the captain's colour, so everybody knows whose it is. */
export function ArrowTail({ id, c, deep }: { id?: string; c: string; deep: string }) {
  const o = { stroke: K, strokeWidth: 1.5, strokeLinejoin: 'round' as const }
  switch (id) {
    case 'a_feather': return <><path d="M8 0H52" stroke="#5B3A1E" strokeWidth="4" strokeLinecap="round" /><path d="M34 0L40-9H57L50 0L57 9H40Z" fill="#3FB77F" {...o} /><path d="M40-5H50M40 5H50" stroke="#1C6B52" strokeWidth="1.500" /></>
    case 'b_bolt': return <path d="M8-3L26-3L24-8L40-2L38-8L58 0L40 8L42 2L26 8L28 3H8Z" fill="#FFE45C" {...o} />
    case 'b_bone': return <><path d="M8 0H44M20-6V6M28-8V8M36-6V6" stroke={K} strokeWidth="5.500" strokeLinecap="round" /><path d="M8 0H44M20-6V6M28-8V8M36-6V6" stroke="#fff" strokeWidth="2.800" strokeLinecap="round" /><path d="M42 0L56-9Q51 0 56 9Z" fill="#fff" {...o} /></>
    case 's_shot': return <><path d="M6-9Q36-13 62-7Q46-4 62 0Q46 4 62 7Q36 13 6 9Z" fill="#7A3FC4" /><path d="M6-6Q32-7 52 0Q32 7 6 6Z" fill="#FF8AD0" /><path d="M8 0H40" stroke="#FFF6D8" strokeWidth="3" strokeLinecap="round" /><path d={star(15, 0, 9)} fill={G} stroke={GD} strokeWidth="1.500" strokeLinejoin="round" /><path d={`${star(40, -10, 4)}${star(48, 10, 4)}`} fill="#FFE45C" /></>
    case 'c_comet': return <><path d="M6-8Q34-9 58-5Q42-3 58 0Q42 3 58 5Q34 9 6 8Z" fill="#FF8A3D" /><path d="M6-5Q28-5 46 0Q28 5 6 5Z" fill="#FFE45C" /><path d={star(14, 0, 6)} fill="#fff" /></>
    case 'd_trident': return <><path d="M8 0H54" stroke={GD} strokeWidth="6" strokeLinecap="round" /><path d="M8 0H54" stroke={G} strokeWidth="3.200" strokeLinecap="round" /><path d="M8-9H18Q24-9 24 0Q24 9 18 9H8" fill="none" stroke={GD} strokeWidth="5" strokeLinecap="round" /><path d="M8-9H18Q24-9 24 0Q24 9 18 9H8" fill="none" stroke={G} strokeWidth="2.600" strokeLinecap="round" /><circle cx="53" cy="0" r="5" fill="#3FB7A6" stroke={GD} strokeWidth="1.500" /></>
  }
  return <><path d="M8 0H46" stroke="#071A21" strokeWidth="6" strokeLinecap="round" /><path d="M8 0H46" stroke="#FFF3CF" strokeWidth="3" strokeLinecap="round" /><path d="M38 0L46-8H56L49 0L56 8H46Z" fill={c} stroke={deep} strokeWidth="1.500" strokeLinejoin="round" /></>
}

/** Emotes: a little drop of lamp oil with a lot of feelings. */
export function Emote({ id }: { id: string }) {
  if (id === 'd_call') return <Call />
  if (id === 'c_leap') return <Leap />
  if (id === 'c_sky') return <Sky />
  if (id === 'c_rain') return <Rain />
  const line = { fill: 'none', stroke: '#2B1A02', strokeWidth: 4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }, tear = '#5CC4F2'
  const dots = <g fill="#2B1A02"><circle cx="39" cy="57" r="4.500" /><circle cx="61" cy="57" r="4.500" /></g>, happy = <path {...line} d="M33 58q6-8 12 0M55 58q6-8 12 0" />
  const body = id === 'b_angry' ? '#F2694F' : id === 'c_fire' ? '#FF9A3D' : id === 'a_wow' ? '#FFD98A' : G
  const face: Record<string, React.ReactNode> = {
    hi: <>{dots}<path {...line} d="M40 69q10 9 20 0" /><g className="em-hand"><path d="M80 60Q92 52 90 38" fill="none" stroke={GD} strokeWidth="6" strokeLinecap="round" /><circle cx="90" cy="35" r="8" fill={G} stroke={GD} strokeWidth="3" /></g></>,
    laugh: <>{happy}<path d="M35 66H65Q64 83 50 83T35 66Z" fill="#7A2618" stroke="#2B1A02" strokeWidth="3" /><path d="M41 78Q50 73 59 78Q56 83 50 83T41 78Z" fill="#FF8F7E" /><path d="M24 62q-8 6-4 11q6 1 7-6ZM76 62q8 6 4 11q-6 1-7-6Z" fill={tear} /></>,
    cry: <><path {...line} d="M33 55q6 6 12 0M55 55q6 6 12 0M41 76q9-9 18 0" /><path d="M34 62h9v28q-5 5-9 0ZM57 62h9v28q-5 5-9 0Z" fill={tear} opacity=".9" /></>,
    think: <>{dots}<path {...line} d="M33 47l11 3M56 46q6-4 11 0M43 72h13" /><circle cx="37" cy="81" r="7" fill={G} stroke={GD} strokeWidth="3" /><g fill="#EAF4F1"><circle cx="78" cy="30" r="4" /><circle cx="87" cy="17" r="7" /></g></>,
    a_love: <><g fill="#F0436B"><path d="M39 65C24 55 30 45 39 52C48 45 54 55 39 65ZM61 65C46 55 52 45 61 52C70 45 76 55 61 65Z" /><path className="em-up" d="M84 36C72 28 77 20 84 26C91 20 96 28 84 36Z" /></g><path {...line} d="M39 73q11 9 22 0" /></>,
    a_wow: <><g fill="#fff" stroke="#2B1A02" strokeWidth="3"><circle cx="38" cy="54" r="8" /><circle cx="62" cy="54" r="8" /></g><circle cx="38" cy="54" r="3" fill="#2B1A02" /><circle cx="62" cy="54" r="3" fill="#2B1A02" /><ellipse cx="50" cy="76" rx="7" ry="9" fill="#7A2618" stroke="#2B1A02" strokeWidth="3" /></>,
    a_sleep: <><path {...line} d="M33 57q6 5 12 0M55 57q6 5 12 0" /><ellipse cx="50" cy="74" rx="5" ry="4" fill="#7A2618" /><g className="em-up" fill="none" stroke="#EAF4F1" strokeWidth="4.500" strokeLinejoin="round"><path d="M70 32H80L70 44H80M85 12H95L85 25H95" /></g></>,
    b_angry: <><path {...line} d="M31 46L45 53M69 46L55 53M39 77Q50 67 61 77" />{dots}<g className="em-up" fill="#EAF4F1"><circle cx="18" cy="34" r="7" /><circle cx="11" cy="24" r="5" /><circle cx="82" cy="34" r="7" /><circle cx="89" cy="24" r="5" /></g></>,
    b_cool: <><path d="M26 50H74V54H72Q71 66 60 66T50 54Q49 66 39 66T28 54H26Z" fill="#111A1F" /><path d="M34 54L40 62M57 54L63 62" stroke="#7FD3D8" strokeWidth="3" /><path {...line} d="M42 75q12 5 18-5" /></>,
    b_clap: <>{happy}<path {...line} d="M40 68q10 8 20 0" /><g className="em-hand" fill={G} stroke={GD} strokeWidth="3"><ellipse cx="43" cy="85" rx="8" ry="11" transform="rotate(18 43 85)" /><ellipse cx="57" cy="85" rx="8" ry="11" transform="rotate(-18 57 85)" /></g><path d="M50 98v0M22 82l-8-4M78 82l8-4M24 93l-8 3M76 93l8 3" stroke="#EAF4F1" strokeWidth="4" strokeLinecap="round" /></>,
    c_king: <>{happy}<path {...line} d="M40 70q10 9 20 0" /><path d="M31 32L27 8L40 19L50 3L60 19L73 8L69 32Q50 38 31 32Z" fill="#FFF0BF" stroke={GD} strokeWidth="3" strokeLinejoin="round" /><circle cx="50" cy="24" r="4.500" fill={R} /></>,
    a_wink: <><circle cx="39" cy="57" r="4.500" fill="#2B1A02" /><path {...line} d="M55 58h13M42 71q10 9 19-3" /></>,
    a_shy: <><path {...line} d="M33 55q6 5 12 0M55 55q6 5 12 0M45 72q5 4 10 0" /><g fill="#FF8F7E"><ellipse cx="29" cy="67" rx="7" ry="5" /><ellipse cx="71" cy="67" rx="7" ry="5" /></g></>,
    b_star: <><path d={`${star(38, 55, 12)}${star(62, 55, 12)}`} fill="#fff" stroke="#2B1A02" strokeWidth="2.500" strokeLinejoin="round" /><path d="M37 70H63Q62 85 50 85T37 70Z" fill="#7A2618" stroke="#2B1A02" strokeWidth="3" /></>,
    b_yay: <>{happy}<path {...line} d="M40 68q10 9 20 0" /><path d="M36 34L52 2L66 32Q50 40 36 34Z" fill="#7A3FC4" stroke="#2B1A02" strokeWidth="3" strokeLinejoin="round" /><path d="M43 22L60 19M40 29L64 27" stroke="#FFE45C" strokeWidth="3" /><g className="em-up"><path d="M12 30l7 5M88 28l-7 6M8 52l8 1M92 52l-8 1" stroke="#62DDB4" strokeWidth="5" strokeLinecap="round" /><circle cx="22" cy="18" r="4" fill="#FF6B57" /><circle cx="80" cy="14" r="4" fill="#5CC4F2" /></g></>,
    c_rich: <><g fill="#1C6B52" stroke="#2B1A02" strokeWidth="2.500"><circle cx="38" cy="55" r="10" /><circle cx="62" cy="55" r="10" /></g><path d="M38 48Q43 55 38 61Q33 55 38 48ZM62 48Q67 55 62 61Q57 55 62 48Z" fill="#FFE45C" /><path d="M36 71H64Q62 86 50 86T36 71Z" fill="#7A2618" stroke="#2B1A02" strokeWidth="3" /><g className="em-up" fill={G} stroke={GD} strokeWidth="2.500"><circle cx="16" cy="36" r="8" /><circle cx="84" cy="32" r="8" /><circle cx="92" cy="54" r="6" /></g></>,
    s_dance: <>{happy}<path d="M37 68H63Q62 83 50 83T37 68Z" fill="#7A2618" stroke="#2B1A02" strokeWidth="3" /><g className="em-hand"><path d="M20 66Q4 60 8 40" fill="none" stroke={GD} strokeWidth="6" strokeLinecap="round" /><circle cx="8" cy="36" r="8" fill={G} stroke={GD} strokeWidth="3" /><path d="M80 72Q98 74 96 90" fill="none" stroke={GD} strokeWidth="6" strokeLinecap="round" /><circle cx="96" cy="92" r="8" fill={G} stroke={GD} strokeWidth="3" /></g><g className="em-up" fill="#FF6BC8"><path d="M78 26V10L92 6V22" fill="none" stroke="#FF6BC8" strokeWidth="4" /><circle cx="74" cy="27" r="5" /><circle cx="88" cy="23" r="5" /></g></>,
    c_67: <>{happy}<path d="M37 68H63Q62 82 50 82T37 68Z" fill="#7A2618" stroke="#2B1A02" strokeWidth="3" /><g className="em-six"><path d="M22 74Q8 74 6 62" fill="none" stroke={GD} strokeWidth="6" strokeLinecap="round" /><path d="M-6 57Q6 66 18 57" fill={G} stroke={GD} strokeWidth="3" /><text x="6" y="50" textAnchor="middle" fontFamily="Lalezar,sans-serif" fontSize="40" fill="#fff" stroke="#2B1A02" strokeWidth="5" paintOrder="stroke">6</text></g><g className="em-seven"><path d="M78 74Q92 74 94 62" fill="none" stroke={GD} strokeWidth="6" strokeLinecap="round" /><path d="M82 57Q94 66 106 57" fill={G} stroke={GD} strokeWidth="3" /><text x="94" y="50" textAnchor="middle" fontFamily="Lalezar,sans-serif" fontSize="40" fill="#fff" stroke="#2B1A02" strokeWidth="5" paintOrder="stroke">7</text></g></>,
    c_fire: <>{dots}<path {...line} d="M32 48l12 4M68 48l-12 4" /><path d="M38 69H62Q60 81 50 81T38 69Z" fill="#fff" stroke="#2B1A02" strokeWidth="3" /></>,
  }
  return <svg className={`emote em-${id}`} viewBox="0 0 100 104" aria-hidden="true">
    {id === 'c_fire' && <path className="em-up" d="M50-2C60 14 78 16 84 34C90 30 91 24 90 20C102 44 100 94 50 100C0 94-2 44 10 20C9 24 10 30 16 34C22 16 40 14 50-2Z" fill={R} />}
    <path d="M50 10C62 32 82 42 82 66A32 31 0 0118 66C18 42 38 32 50 10Z" fill={body} stroke={id === 'b_angry' ? '#A33020' : GD} strokeWidth="3.500" /><path d="M31 47Q27 53 26 60" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".6" />
    {face[id]}
  </svg>
}
// Celebrations with a whole body. The drop of oil is our own hero, no real person is drawn.
const INK = '#2B1A02', limb = (d: string, w = 8) => <><path d={d} fill="none" stroke={INK} strokeWidth={w + 5} strokeLinecap="round" strokeLinejoin="round" /><path d={d} fill="none" stroke={G} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" /></>
const Torso = () => <><path d="M46 70H74Q80 86 74 98H46Q40 86 46 70Z" fill="#EAF4F1" stroke={INK} strokeWidth="3" /><path d="M44 78H76M43 87H77" stroke="#1F6E7E" strokeWidth="5" /></>
const Head = ({ children }: { children: React.ReactNode }) => <><path d="M60 6C70 24 88 32 88 52A28 26 0 0132 52C32 32 50 24 60 6Z" fill={G} stroke={INK} strokeWidth="3.500" /><path d="M43 38Q39 43 38 49" stroke="#fff" strokeWidth="4.500" strokeLinecap="round" fill="none" opacity=".6" />{children}</>
const shout = <path d="M48 57H72Q71 73 60 73T48 57Z" fill="#7A2618" stroke={INK} strokeWidth="3" />, joy = <path d="M43 50q6-8 11 0M66 50q6-8 11 0" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
/** Run, turn in the air, land wide and shout. */
const Leap = () => <svg className="emote em-c_leap em-body" viewBox="-14 -22 148 156" aria-hidden="true"><ellipse className="lp-shade" cx="60" cy="126" rx="34" ry="5" fill="#071A21" opacity=".45" />
  <g className="lp-up">{limb('M50 96L44 110L54 118')}{limb('M70 96L78 108L70 118')}{limb('M46 76L34 58L40 40')}{limb('M74 76L86 58L80 40')}<Torso /><Head>{joy}{shout}</Head></g>
  <g className="lp-down">{limb('M50 96L36 110L30 122', 9)}{limb('M70 96L84 110L90 122', 9)}{limb('M46 76L26 86L14 102')}{limb('M74 76L94 86L106 102')}<Torso /><Head><path d="M42 47l12 5M78 47l-12 5" stroke={INK} strokeWidth="4" strokeLinecap="round" />{shout}</Head><path d="M8 124l-9 4M112 124l9 4M4 112l-10-2M116 112l10-2" stroke="#EAF4F1" strokeWidth="4" strokeLinecap="round" /></g>
  <text className="lp-say" x="60" y="-4" textAnchor="middle" direction="rtl" fontFamily="Lalezar,sans-serif" fontSize="30" fill="#fff" stroke={INK} strokeWidth="6" paintOrder="stroke">سيييي!</text></svg>
/** Both hands and both eyes to the sky: this one was for somebody up there. */
const Sky = () => <svg className="emote em-c_sky em-body" viewBox="-14 -22 148 156" aria-hidden="true"><g className="sk-rays" stroke="#FFE45C" strokeWidth="5" strokeLinecap="round"><path d="M60 -20V-8M22 -14l5 10M98 -14l-5 10M-6 8l10 6M126 8l-10 6" /></g>
  <ellipse cx="60" cy="126" rx="30" ry="5" fill="#071A21" opacity=".45" /><g className="sk-sway">{limb('M52 96V120')}{limb('M68 96V120')}<Torso /><g className="sk-arms">{limb('M46 76L22 62L18 26')}{limb('M74 76L98 62L102 26')}{limb('M18 26V10', 4)}{limb('M102 26V10', 4)}</g><g transform="rotate(-7 60 60)"><Head><path d="M43 44q6-7 11 0M66 44q6-7 11 0" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" /><path d="M49 60q11 9 22 0" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" /></Head></g></g>
  <path className="em-up" d={star(110, 0, 9)} fill="#FFF3CF" stroke={INK} strokeWidth="2" /><path className="em-up" d={star(8, -4, 7)} fill="#FFF3CF" stroke={INK} strokeWidth="2" /></svg>
const Bill = ({ x, d, r }: { x: number; d: number; r: number }) => <g className="rn-bill" style={{ animationDelay: `${d}s` }}><g transform={`translate(${x} 0) rotate(${r})`}><rect x="-14" y="-8" width="28" height="16" rx="2.500" fill="#62DDB4" stroke={INK} strokeWidth="2.500" /><path d="M0-6C3-2 5 0 5 2.500A5 4 0 01-5 2.500C-5 0-3-2 0-6Z" fill={G} stroke={INK} strokeWidth="1.500" /></g></g>
/** Too much money to hold. */
const Rain = () => <svg className="emote em-c_rain em-body" viewBox="-14 -22 148 156" aria-hidden="true"><ellipse cx="60" cy="126" rx="34" ry="5" fill="#071A21" opacity=".45" />
  {[[2, 0, 12], [32, -.9, -18], [92, -.45, 20], [118, -1.3, -10]].map(b => <Bill key={b[0]} x={b[0]} d={b[1]} r={b[2]} />)}
  {limb('M50 96L46 120')}{limb('M70 96L74 120')}<Torso />{limb('M46 76L28 88L42 96')}<g className="rn-arm">{limb('M74 76L96 66L104 46')}<g transform="translate(106 40)">{[-24, 0, 24].map(a => <g key={a} transform={`rotate(${a})`}><rect x="-9" y="-26" width="18" height="28" rx="2.500" fill="#62DDB4" stroke={INK} strokeWidth="2.500" /></g>)}</g></g>
  <Head><path d="M36 42H84V46H82Q81 58 71 58T61 46H59Q58 58 48 58T38 46H36Z" fill="#111A1F" stroke={INK} strokeWidth="2" /><path d="M43 46l5 7M66 46l5 7" stroke="#7FD3D8" strokeWidth="3" /><path d="M49 63H73Q71 74 61 74T49 63Z" fill="#fff" stroke={INK} strokeWidth="3" /></Head>
  {[[18, -.6, 8], [74, -1.6, -14], [104, -.2, 16]].map(b => <Bill key={b[0]} x={b[0]} d={b[1]} r={b[2]} />)}</svg>
/** The call: our own silly sailor with a phone that is far too big for him. The words are a saying that went around the Arab internet. */
function Call() {
  const o = { stroke: '#2B1A02', strokeWidth: 4, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }
  return <svg className="emote em-d_call" viewBox="-22 -34 144 140" aria-hidden="true">
    <g className="em-say"><path d="M-12-30H112Q120-30 120-22V-6Q120 2 112 2H62L52 12L46 2H-12Q-20 2-20-10V-22Q-20-30-12-30Z" fill="#fff" stroke="#2B1A02" strokeWidth="3" /><text x="50" y="-8" textAnchor="middle" direction="rtl" fontFamily="Cairo,sans-serif" fontWeight="700" fontSize="17" fill="#1C6B52">العفوية تتصل بكَ</text></g>
    <path d="M50 14C64 32 88 40 88 68A38 34 0 0112 68C12 40 36 32 50 14Z" fill="#FFB45C" {...o} />
    <path d="M44 20Q34 8 42 2M50 16Q50 4 58 4" fill="none" {...o} />
    <circle cx="36" cy="54" r="13" fill="#fff" {...o} /><circle cx="61" cy="50" r="9" fill="#fff" {...o} /><circle cx="42" cy="57" r="4.500" fill="#2B1A02" /><circle cx="56" cy="51" r="3.500" fill="#2B1A02" />
    <path d="M24 36L40 40M56 36L70 32" fill="none" {...o} />
    <path d="M26 70Q48 78 68 68Q68 94 47 94T26 70Z" fill="#7A2618" {...o} /><path d="M36 74V82H46V76.500Z" fill="#fff" stroke="#2B1A02" strokeWidth="2.500" /><path d="M36 90Q46 80 60 87Q55 94 47 94T36 90Z" fill="#FF7E8C" />
    <path d="M20 66q-10 6-6 14q8 0 8-9Z" fill="#5CC4F2" />
    <g className="em-ring"><rect x="78" y="34" width="26" height="48" rx="7" fill="#26313B" {...o} transform="rotate(12 91 58)" /><rect x="82" y="40" width="18" height="33" rx="3" fill="#62DDB4" transform="rotate(12 91 58)" /><path d="M85 58q6-8 12 0l-3 3-2-2h-3l-2 2Z" fill="#fff" transform="rotate(12 91 58)" /><path d="M108 28q8 6 8 16M104 36q4 3 4 9M74 90q-6-2-9-8" fill="none" stroke="#FFE45C" strokeWidth="4" strokeLinecap="round" /></g>
    <path d="M84 78Q92 88 98 76" fill="none" stroke="#B5761B" strokeWidth="9" strokeLinecap="round" />
  </svg>
}
/** What everybody sees behind the winner. */
export function Party({ id }: { id: string }) {
  const n = id === 'b_confetti' ? 34 : id === 'c_lanterns' ? 12 : 5, ink = ['#FFC45C', '#FF6B57', '#62DDB4', '#AE9BFF', '#7FD3D8']
  return <div className={`party ${id}`} aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} style={{ left: `${(i * 61.8) % 96}%`, animationDelay: `${((i * 37) % 100) / 100 * (id === 'c_fireworks' ? 2.4 : 3)}s`, '--k': ink[i % 5], top: id === 'c_fireworks' ? `${6 + (i * 29) % 34}%` : undefined } as React.CSSProperties}>{id === 'c_fireworks' && Array.from({ length: 12 }, (_, j) => <b key={j} style={{ transform: `rotate(${j * 30}deg)` }}><u /></b>)}</i>)}</div>
}
