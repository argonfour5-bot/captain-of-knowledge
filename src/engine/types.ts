export type Category = 'geo' | 'hist' | 'sci' | 'sport' | 'lang' | 'food' | 'tech' | 'art' | 'tv' | 'song' | 'game' | 'car' | 'animal' | 'lead' | 'gen'
export const CATEGORIES: Category[] = ['geo', 'hist', 'sci', 'sport', 'lang', 'food', 'tech', 'art', 'tv', 'song', 'game', 'car', 'animal', 'lead', 'gen']
export type Kind = 'normal' | 'pearl' | 'reef' | 'home'
export type Helper = 'spyglass' | 'hourglass'
export type Level = 'easy' | 'medium' | 'hard'

export interface Choice { type: 'mcq'; id: string; cat: Category; diff: number; text: string; right: string; wrong: string[]; fact: string }
export interface Estimate { type: 'est'; id: string; cat: Category; diff: number; text: string; answer: number; unit: string; spread: number; fact: string }
export interface Bank { mcq: Choice[]; est: Estimate[] }

/** What players see. The right answer is only added at the reveal. */
export interface AskedChoice { type: 'mcq'; id: string; cat: Category; diff: number; text: string; options: string[]; right?: number; fact?: string }
export interface AskedEstimate { type: 'est'; id: string; cat: Category; diff: number; text: string; unit: string; answer?: number; fact?: string }

export interface Player {
  id: number; name: string; captain: number; bot: boolean
  /** What the captain wears. Only the screens read it. */
  look?: string
  /** The level of a real player's account. The computer has none. */
  level?: number
  oil: number; bonus: number; correct: number; asked: number; ms: number
  /** Standing parts of the home lighthouse, and whether it has fallen: then the player only watches. */
  walls: number; out: boolean;
  /** For the daily tasks: regions taken in the war, defences won, and closest arrows. */
  took: number; held: number; hit: number;
  /** Home lighthouses this player brought down. A phone with an older version does not send it. */
  broke?: number;
  /** Times this player bought oil in this match. */
  buys?: number; helpers: Helper[]; at: number; home: number
  byCat: Partial<Record<Category, [right: number, total: number]>>
}
export interface IslandState { owner: number | null; fog: boolean }
export interface Reply { value: number | null; ms: number }

export type Phase =
  | { k: 'idle' }
  | { k: 'banner'; night: number; step: 'deal' | 'challenge' }
  | { k: 'claim'; player: number; options: number[]; left: number }
  | { k: 'target'; player: number; options: number[] }
  | { k: 'mcq'; q: AskedChoice; players: number[]; island: number; stake: number; walls?: number; start: number; limit: number; done: number[]; hidden: Record<number, number[]>; replies?: Record<number, Reply>; guesses: Record<number, number> }
  | { k: 'est'; mode: 'tide' | 'tiebreak'; q: AskedEstimate; players: number[]; island: number | null; start: number; limit: number; done: number[]; replies?: Record<number, Reply>; order?: number[] }
  | { k: 'news'; key: string; player: number; other: number | null; island: number | null; amount: number }
  | { k: 'end' }

export interface Moment { key: string; player: number; other: number | null; island: number | null; swing: number }
export interface MatchState { stage: 'deal' | 'war'; night: number; turn: number | null; players: Player[]; islands: IslandState[]; phase: Phase; moments: Moment[]; last: number | null }

export interface AskContext {
  limit: () => number
  use: (h: Helper) => boolean
  can: (h: Helper) => boolean
}
/** A seat at the table: a bot, the person on this phone or, later, a player over the network. */
export interface Agent {
  claim(s: MatchState, options: number[]): Promise<number>
  answer(q: AskedChoice, ctx: AskContext, full: Choice): Promise<number>
  estimate(q: AskedEstimate, ctx: AskContext, full: Estimate): Promise<number>
  pickTarget(s: MatchState, options: number[]): Promise<{ island: number; stake: number } | null>
  guess(s: MatchState, a: number, b: number): Promise<number | null>
  cancel(): void
}
export interface Clock { now(): number; sleep(ms: number): Promise<void> }
