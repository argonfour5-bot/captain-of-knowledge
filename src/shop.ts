// The shop: what is sold, for how much oil, and how a captain's look travels between phones.
// Nothing here changes the match: every item is only for the eyes.
// The first letter of an id is its price step (a, b, c, d). The database rules read the same letter, so a price cannot be cheated.
import { KEYS, t, type Key } from './i18n/ar'
import { live } from './live'

export const SLOTS = ['hat', 'extra', 'back', 'flag', 'tower', 'sail', 'arrow', 'title', 'win'] as const
export type Slot = (typeof SLOTS)[number]
export type Shelf = Slot | 'emote'
export const SHELVES: Shelf[] = ['hat', 'tower', 'emote', 'extra', 'back', 'flag', 'sail', 'arrow', 'title', 'win']
export interface Item { id: string; shelf: Shelf }

let lands: Intl.DisplayNames | null = null
export const landName = (cc: string) => { try { return (lands ??= new Intl.DisplayNames(['ar'], { type: 'region' })).of(cc) ?? cc } catch { return cc } }
/** The countries of the game, for the account and for the flags: Arab countries first, then all the others by their Arabic name. */
export const LANDS = [...'LB SY PS JO IQ SA AE KW QA BH OM YE EG SD LY TN DZ MA MR SO DJ KM'.split(' '), ...'AF AL AD AO AG AR AM AU AT AZ BS BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI KH CM CA CV CF TD CL CN CO CG CD CR CI HR CU CY CZ DK DM DO EC SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HU IS IN ID IR IE IT JM JP KZ KE KI KP KR XK KG LA LV LS LR LI LT LU MG MW MY MV ML MT MH MU MX FM MD MC MN ME MZ MM NA NR NP NL NZ NI NE NG MK NO PK PW PA PG PY PE PH PL PT RO RU RW KN LC VC WS SM ST SN RS SC SL SG SK SI SB ZA SS ES LK SR SE CH TW TJ TZ TH TL TG TO TT TR TM TV UG UA GB US UY UZ VU VA VE VN ZM ZW'.split(' ').map(c => [c, landName(c)]).sort((a, b) => a[1].localeCompare(b[1], 'ar')).map(x => x[0])]
const IDS: Record<Shelf, string> = {
  hat: 'a_bandana a_beanie b_straw b_party b_chef c_tricorn c_diver d_crown s_laurel s_flame',
  extra: 'a_shades a_rose b_monocle b_medal c_parrot c_cat s_week s_world s_phoenix',
  back: 'a_dawn a_palm b_stars b_waves c_aurora d_rays s_galaxy s_storm',
  flag: LANDS.map(f => `a_f${f.toLowerCase()}`).join(' '),
  emote: 'hi laugh cry think a_love a_wow a_sleep b_angry b_cool b_clap c_king c_fire c_67 d_call a_wink a_shy b_star b_yay c_rich c_leap c_sky c_rain s_dance',
  tower: 'a_wood a_candy b_castle b_pharos c_ice c_rocket d_palace d_dragon s_sun',
  sail: 'a_stripes a_sun b_moon b_fish c_star d_goldsail',
  arrow: 'a_feather b_bolt b_bone c_comet d_trident s_shot',
  title: 'a_t1 a_t2 a_t3 b_t4 b_t5 b_t6 c_t7 d_t8 s_break s_sage s_lord s_legend',
  win: 'b_confetti c_fireworks c_lanterns',
}
export const ITEMS: Item[] = SHELVES.flatMap(shelf => IDS[shelf].split(' ').map(id => ({ id, shelf })))
const BY = new Map(ITEMS.map(i => [i.id, i]))
export const known = (id: string) => BY.has(id)
export const FREE = ITEMS.filter(i => !/^[abcds]_/.test(i.id)).map(i => i.id)
/** Won by playing, never sold. */
export const EARNED = ITEMS.filter(i => i.id.startsWith('s_')).map(i => i.id)
export const flagOf = (id?: string) => (id?.startsWith('a_f') && BY.get(id)?.shelf === 'flag' ? id.slice(3).toUpperCase() : undefined)
/** The owner may give one thing its own price. */
export const price = (id: string) => (EARNED.includes(id) ? 0 : live().prices[id] ?? stepPrice(id))
/** Flags have a price step of their own. The database rules know them by the same pattern. */
export const isFlag = (id: string) => /^a_f[a-z]{2}$/.test(id)
export const stepPrice = (id: string, r = live().rules) => (isFlag(id) ? r.priceF : ({ a: r.priceA, b: r.priceB, c: r.priceC, d: r.priceD } as Record<string, number>)[/^([abcd])_/.exec(id)?.[1] ?? ''] ?? 0)
export function itemName(id: string): string {
  const f = flagOf(id)
  if (f) return landName(f)
  const k = `i_${id}` as Key; return KEYS.includes(k) ? t(k) : id
}

export type Look = Partial<Record<Slot, string>>
const seen = new Map<string, Look>()
/** Reads a look written as "d_crown,a_flb". Anything unknown is dropped, so another phone can never send something strange. */
export function lookOf(s?: string): Look {
  if (typeof s !== 'string' || !s || s.length > 140) return {}
  const old = seen.get(s); if (old) return old
  const out: Look = {}
  for (const id of s.split(',')) { const i = BY.get(id); if (i && i.shelf !== 'emote') out[i.shelf] = id }
  if (seen.size > 300) seen.clear()
  seen.set(s, out); return out
}
export const lookText = (l: Look) => SLOTS.map(s => l[s]).filter(Boolean).join(',')
export const tidy = (s: unknown) => (typeof s === 'string' ? lookText(lookOf(s)) : '')
/** Computer captains dress up a little too. */
export function botLook(rnd: () => number): string {
  if (!live().features.shop) return ''
  const l: Look = {}
  for (const s of ['hat', 'extra', 'back', 'tower', 'sail', 'arrow'] as const) if (rnd() < 0.35) { const all = ITEMS.filter(i => i.shelf === s && !EARNED.includes(i.id)); l[s] = all[Math.floor(rnd() * all.length)].id }
  return lookText(l)
}
/** An emote travels in the chat as "[[laugh]]". */
export const emoteText = (id: string) => `[[${id}]]`
export const emoteOf = (s: string) => { const id = /^\[\[([a-z0-9_]{2,12})\]\]$/.exec(s)?.[1]; return id && BY.get(id)?.shelf === 'emote' ? id : undefined }
