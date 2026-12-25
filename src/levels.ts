// Every account has a level that only goes up. It comes from the experience of all matches, so nothing new is stored.
import { live } from './live'
export const TOP = 100
/** Experience needed to go from this level to the next one. */
export const step = (level: number) => live().rules.lvFirst + live().rules.lvMore * (level - 1)
export function levelOf(xp: number): { level: number; have: number; need: number } {
  let level = 1, have = Math.max(0, Math.floor(xp) || 0)
  while (level < TOP && have >= step(level)) have -= step(level++)
  return { level, have: level === TOP ? step(TOP) : have, need: step(level) }
}
const RANKS = [5, 10, 15, 20, 30, 50]
/** Rank 0 to 6 of a level, and the level where the next one starts. */
export const rankAt = (level: number) => RANKS.filter(l => level >= l).length
export const nextRank = (level: number) => RANKS.find(l => l > level)
/** Oil given for the levels passed between two amounts of experience. Every fifth level gives more. */
export function levelGift(from: number, to: number): number {
  const r = live().rules; let sum = 0
  for (let l = levelOf(from).level + 1; l <= levelOf(to).level; l++) sum += l % 5 ? r.lvOil : r.lvBig
  return sum
}
