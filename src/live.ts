// Everything the owner can change without a new version of the game. Whatever arrives is checked here first,
// so a wrong value can never break a match.
import { cleanPlan, type TaskPlan } from './tasks'
import { useSyncExternalStore } from 'react'
import { CONFIG } from './engine/config'
import { CATEGORIES, type Bank, type Category, type Choice, type Estimate } from './engine/types'
import { KEYS, TEXT, ar, type Key } from './i18n/ar'
import { BANK } from './questions/ar'

const NAMES = ['tap', 'arrow', 'right', 'wrong', 'tick', 'timeup', 'night', 'bell', 'sail', 'claim', 'taken', 'lost', 'defend', 'helper', 'chat', 'join', 'win', 'lose', 'tock', 'drum', 'score', 'crumble', 'ring', 'voice', 'unlock', 'cheer'] as const
export type SoundKey = (typeof NAMES)[number]
/** Match numbers: [default, lowest, highest]. */
export const RULES = {
  maxPlayers: [6, 2, 8], nights: [4, 1, 8], walls: [3, 1, 3], shareA: [3, 1, 6], shareB: [2, 1, 6], shareC: [1, 1, 6], tideSec: [20, 8, 60], answerSec: [15, 6, 60], targetSec: [25, 10, 60],
  startOil: [3, 0, 10], maxOil: [8, 3, 20], home: [500, 0, 5000], normal: [100, 0, 2000], reef: [150, 0, 2000], pearl: [200, 0, 2000],
  chain: [20, 0, 500], oil: [10, 0, 200], held: [50, 0, 1000], homeHit: [100, 0, 1000], lastNight: [100, 0, 1000], spyglass: [2, 0, 8], hourglass: [1, 0, 8], extraSec: [6, 2, 20],
  buyMax: [2, 0, 5], buyOil: [2, 1, 5], buyCost: [20, 1, 500],
  maxStake: [3, 1, 5], oilRight: [1, 0, 3], oilGuess: [1, 0, 3], fogOil: [1, 0, 5], reefDiff: [3, 1, 4], revealSec: [6, 3, 15], easyPct: [62, 20, 100], mediumPct: [80, 20, 100], hardPct: [95, 20, 100],
  quiz: [3, 0, 10], welcome: [100, 0, 500], daily: [20, 0, 200], birth: [100, 0, 400], task: [25, 0, 100], pal: [100, 0, 300], place1: [15, 0, 100], place2: [8, 0, 100], place3: [4, 0, 100], place4: [2, 0, 100], betA: [10, 1, 100], betB: [25, 1, 100], betC: [50, 1, 100], betEasy: [50, 0, 200], betMedium: [100, 0, 200], betHard: [150, 0, 200],
  priceF: [150, 1, 5000], priceA: [40, 1, 2000], priceB: [100, 1, 2000], priceC: [250, 1, 5000], priceD: [600, 1, 5000],
  lvFirst: [40, 10, 1000], lvMore: [10, 0, 200], lvOil: [20, 0, 100], lvBig: [60, 0, 200],
} as const
/** How the panel groups the numbers. */
export const GROUPS = {
  war: ['maxPlayers', 'nights', 'walls', 'shareA', 'shareB', 'shareC', 'tideSec', 'answerSec', 'targetSec', 'revealSec', 'reefDiff'], points: ['home', 'normal', 'reef', 'pearl', 'chain', 'oil', 'held', 'homeHit', 'lastNight'],
  matchOil: ['startOil', 'maxOil', 'maxStake', 'oilRight', 'oilGuess', 'fogOil', 'spyglass', 'hourglass', 'extraSec', 'buyMax', 'buyOil', 'buyCost'], bots: ['easyPct', 'mediumPct', 'hardPct'],
  tank: ['welcome', 'daily', 'quiz', 'task', 'pal', 'birth', 'place1', 'place2', 'place3', 'place4', 'betA', 'betB', 'betC', 'betEasy', 'betMedium', 'betHard'], shop: ['priceF', 'priceA', 'priceB', 'priceC', 'priceD'], levels: ['lvFirst', 'lvMore', 'lvOil', 'lvBig'],
} as const satisfies Record<string, readonly string[]>
/** The colours the owner can change: five of the screens, then one for each captain. */
export const COLOR_DEFAULTS = ['#071A21', '#0B2F3A', '#FFC45C', '#FF6B57', '#62DDB4', '#FFC45C', '#FF6B57', '#62DDB4', '#AE9BFF', '#4AA8FF', '#FF86CF', '#B5D93A', '#DDE6EA']
export type Rule = keyof typeof RULES
export const FEATURES = ['chat', 'freeText', 'friends', 'vibration', 'accounts', 'mustSign', 'bets', 'shop', 'photos', 'social', 'messages', 'quick', 'quiz', 'flags'] as const
const OFF = new Set<string>(['mustSign'])
export const LISTS = ['phrases', 'botHello', 'botReply', 'botGood', 'botBad', 'blocked'] as const
export type ListName = (typeof LISTS)[number]

export interface Live {
  notice: string
  lists: Record<ListName, string[]>
  sound: { master: number; music: boolean; musicVol: number; menu: boolean; menuVol: number; style: 'soft' | 'clear' | 'arcade'; each: Record<SoundKey, { on: boolean; vol: number; pitch: number }> }
  rules: Record<Rule, number>
  features: Record<(typeof FEATURES)[number], boolean>
  hidden: string[]
  shopOff: string[]
  /** The daily tasks: the owner's choice by day, and what chance may not pick. */
  tasks: TaskPlan
  /** Prices of single things, where the owner wants another one than the price of the step. */
  prices: Record<string, number>
  cats: Record<Category, boolean>
  texts: Partial<Record<Key, string>>
  captains: string[]
  regions: string[]
  colors: string[]
  extra: (Choice | Estimate)[]
}
const obj = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
const num = (v: unknown, def: number, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : def)
const bool = (v: unknown, def: boolean) => (typeof v === 'boolean' ? v : def)
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '')
const list = (v: unknown, def: string[], max: number, count: number) => (Array.isArray(v) ? [...new Set(v.map(x => text(x, max)).filter(Boolean))].slice(0, count) : def)

export function question(v: unknown): Choice | Estimate | null {
  const q = obj(v), id = text(q.id, 40), body = text(q.text, 160), cat = q.cat as Category
  if (!/^x-[a-z0-9-]+$/.test(id) || body.length < 5 || !CATEGORIES.includes(cat)) return null
  const base = { id, cat, text: body, diff: num(q.diff, 2, 1, 5), fact: text(q.fact, 160) }
  if (q.type === 'mcq') { const right = text(q.right, 40), wrong = list(q.wrong, [], 40, 3).filter(w => w !== right); return right && wrong.length === 3 ? { type: 'mcq', ...base, right, wrong } : null }
  if (q.type === 'est' && typeof q.answer === 'number' && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 1e8) return { type: 'est', ...base, answer: q.answer, unit: text(q.unit, 16), spread: num(q.spread, Math.max(1, Math.round(q.answer * 0.15)), 1, 1e7) }
  return null
}
/** The names as they were written in the game. The lists in use are changed in place, so every screen follows. */
const CAPTAINS = [...ar.captains], REGIONS = [...ar.islands]
const names = (v: unknown, def: string[], max: number) => def.map((d, i) => text((Array.isArray(v) ? v : [])[i], max) || d)
export function normalize(raw: unknown): Live {
  const r = obj(raw), l = obj(r.lists), s = obj(r.sound), e = obj(s.each), b = obj(r.rules), f = obj(r.features)
  const def: Record<ListName, string[]> = { phrases: ar.phrases, botHello: ar.botHello, botReply: ar.botReply, botGood: ar.botGood, botBad: ar.botBad, blocked: [] }
  const rules = Object.fromEntries(Object.entries(RULES).map(([k, [d, lo, hi]]) => [k, num(b[k], d, lo, hi)])) as Record<Rule, number>
  rules.startOil = Math.min(rules.startOil, rules.maxOil)
  const lists = Object.fromEntries(LISTS.map(k => { const got = list(l[k], def[k], k === 'blocked' ? 30 : 60, k === 'blocked' ? 300 : 40); return [k, got.length || k === 'blocked' ? got : def[k]] })) as Record<ListName, string[]>
  const extra = (Array.isArray(r.extra) ? r.extra : []).slice(0, 1500).map(question).filter((q): q is Choice | Estimate => !!q)
  return {
    notice: text(r.notice, 140), lists, rules,
    sound: {
      master: num(s.master, 100, 0, 150), music: bool(s.music, true), musicVol: num(s.musicVol, 40, 0, 100), menu: bool(s.menu, true), menuVol: num(s.menuVol, 45, 0, 100), style: s.style === 'clear' || s.style === 'arcade' ? s.style : 'soft',
      each: Object.fromEntries(NAMES.map(n => { const x = obj(e[n]); return [n, { on: bool(x.on, true), vol: num(x.vol, 100, 0, 200), pitch: num(x.pitch, 100, 50, 200) }] })) as Live['sound']['each'],
    },
    features: Object.fromEntries(FEATURES.map(k => [k, bool(f[k], !OFF.has(k))])) as Live['features'],
    cats: Object.fromEntries(CATEGORIES.map(c => [c, bool(obj(r.cats)[c], true)])) as Live['cats'],
    texts: Object.fromEntries(KEYS.map(k => [k, text(obj(r.texts)[k], 300)] as const).filter(([k, v]) => v && v !== ar[k])),
    captains: names(r.captains, CAPTAINS, 14), regions: names(r.regions, REGIONS, 40),
    colors: COLOR_DEFAULTS.map((c, i) => { const v = (Array.isArray(r.colors) ? r.colors : [])[i]; return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toUpperCase() : c }),
    hidden: list(r.hidden, [], 40, 2000), shopOff: list(r.shopOff, [], 20, 300), tasks: cleanPlan(r.tasks), prices: Object.fromEntries(Object.entries(obj(r.prices)).filter(([k, v]) => /^[abcd]_[a-z0-9]{2,16}$/.test(k) && typeof v === 'number' && v >= 1).slice(0, 400).map(([k, v]) => [k, num(v, 1, 1, 100000)])), extra: extra.filter((q, i) => extra.findIndex(x => x.id === q.id) === i),
  }
}

/** The fewest topics a player can keep, so there are always enough different questions. */
export const MIN_TOPICS = 3
/** Topics the owner has on, and a player's list of topics he does not want, made safe. */
export const topics = () => CATEGORIES.filter(c => now.cats[c])
export const skipped = (v: unknown): Category[] => { const on = topics(), off = on.filter(c => Array.isArray(v) && v.includes(c)); return on.length - off.length < Math.min(MIN_TOPICS, on.length) ? [] : off }

let now = normalize({})
const subs = new Set<() => void>()
export const live = () => now
export function setLive(raw: unknown) {
  now = normalize(raw)
  for (const k of KEYS) delete TEXT[k]
  Object.assign(TEXT, now.texts); now.captains.forEach((c, i) => { ar.captains[i] = c }); now.regions.forEach((c, i) => { ar.islands[i] = c })
  subs.forEach(f => f()) }
const watch = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useLive = () => useSyncExternalStore(watch, live)

/** The quick match: two rounds, bigger shares and shorter clocks. Everything else stays as the owner set it. */
export const QUICK_RIVALS = 2
export const quickRules = (r: Record<Rule, number> = now.rules): Record<Rule, number> => ({ ...r, nights: Math.min(2, r.nights), walls: Math.min(2, r.walls), shareA: 5, shareB: 4, shareC: 3, tideSec: Math.min(12, r.tideSec), answerSec: Math.min(10, r.answerSec), targetSec: Math.min(15, r.targetSec), revealSec: Math.min(4, r.revealSec) })
/** Puts the owner's numbers in the rules. Called when a match starts, never in the middle of one. */
export function applyRules(r: Record<Rule, number> = now.rules) {
  Object.assign(CONFIG, {
    nights: r.nights, walls: r.walls, shares: Object.fromEntries([2, 3, 4, 5, 6, 7, 8].map(n => [n, Array.from({ length: n }, (_, i) => [r.shareA, r.shareB, r.shareC][Math.min(i, 2)])])),
    tideMs: r.tideSec * 1000, answerMs: r.answerSec * 1000, tiebreakMs: r.answerSec * 1000, targetMs: r.targetSec * 1000, startOil: r.startOil, maxOil: r.maxOil, hourglassMs: r.extraSec * 1000,
    points: { home: r.home, normal: r.normal, reef: r.reef, pearl: r.pearl, chain: r.chain, oil: r.oil, held: r.held, homeHit: r.homeHit, lastNight: r.lastNight }, helperCost: { spyglass: r.spyglass, hourglass: r.hourglass },
    buyMax: r.buyMax, buyOil: r.buyOil, buyCost: r.buyCost, maxStake: r.maxStake, oilPerCorrect: r.oilRight, oilForGuess: r.oilGuess, fogOil: r.fogOil, reefMinDiff: r.reefDiff, pause: { ...CONFIG.pause, reveal: r.revealSec * 1000 }, skill: { easy: r.easyPct / 100, medium: r.mediumPct / 100, hard: r.hardPct / 100 },
  })
}
/** The question bank after the owner's changes. If too much is hidden, the full bank is used, so a match can always be played. */
export const HARD = ['easy', 'mid', 'hard'] as const
export type Hard = (typeof HARD)[number]
const FIT: Record<Hard, [(d: number) => boolean, (d: number) => boolean]> = { easy: [d => d <= 1, d => d <= 2], mid: [d => d <= 3, d => d <= 4], hard: [d => d >= 2, () => true] }
/** Keeps the questions that fit the level. If too few are left, the next level is let in as well. */
const fit = <T extends { diff: number }>(l: T[], h: Hard, least: number): T[] => { for (const f of FIT[h]) { const r = l.filter(q => f(q.diff)); if (r.length >= least) return r } return l }
export function bank(skip: readonly string[] = [], hard?: Hard): Bank { const b = full(skip); return hard ? { mcq: fit(b.mcq, hard, 30), est: fit(b.est, hard, 16) } : b }
function full(skip: readonly string[]): Bank {
  const off = new Set(now.hidden), all = [...BANK.mcq, ...BANK.est, ...now.extra].filter(q => !off.has(q.id) && now.cats[q.cat] && !skip.includes(q.cat))
  const mcq = all.filter((q): q is Choice => q.type === 'mcq'), est = all.filter((q): q is Estimate => q.type === 'est')
  if (skip.length && (mcq.length < 20 || est.length < 8)) return full([])
  return { mcq: mcq.length >= 20 && mcq.filter(q => q.diff >= CONFIG.reefMinDiff).length >= 5 ? mcq : BANK.mcq, est: est.length >= 10 ? est : BANK.est }
}
/** Replaces the owner's blocked words with dots. */
export function mask(s: string) {
  for (const w of now.lists.blocked) if (w.length > 1) s = s.split(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu')).join('•••')
  return s
}
