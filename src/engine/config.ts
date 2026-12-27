/** Every number that balances the game lives here. */
export const CONFIG = {
  /** War nights after the whole world has been shared out. */
  nights: 4,
  /** Regions won after each shot, by closeness of the arrow, for 2, 3 and 4 players. */
  shares: { 2: [3, 2], 3: [3, 2, 1], 4: [3, 2, 1, 1], 5: [3, 2, 1, 1, 1], 6: [3, 2, 1, 1, 1, 1], 7: [3, 2, 1, 1, 1, 1, 1], 8: [3, 2, 1, 1, 1, 1, 1, 1] } as Record<number, number[]>,
  /** Questions an attacker must win to bring down a home lighthouse. */
  walls: 3,
  tideMs: 20000,
  answerMs: 15000,
  tiebreakMs: 15000,
  claimMs: 12000,
  targetMs: 25000,
  startOil: 3,
  maxOil: 8,
  maxStake: 3,
  /** Oil bought from the saved balance during a match: times, amount, and price. The same limit for everybody. */
  buyMax: 2, buyOil: 2, buyCost: 20,
  oilPerCorrect: 1,
  oilForGuess: 1,
  fogOil: 1,
  points: { home: 500, normal: 100, reef: 150, pearl: 200, chain: 20, oil: 10, held: 50, homeHit: 100, lastNight: 100 },
  helperCost: { spyglass: 2, hourglass: 1 },
  hourglassMs: 6000,
  /** Chance of a right answer to the easiest question, for each computer level. */
  skill: { easy: 0.62, medium: 0.8, hard: 0.95 },
  reefMinDiff: 3,
  pause: { banner: 1900, reveal: 6000, news: 2600, sail: 1100, claim: 450 },
}
export type Config = typeof CONFIG
