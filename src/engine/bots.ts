import { CONFIG } from './config'
import type { Agent, Clock, Level } from './types'
import { ISLANDS, NEXT } from './map'
import { gauss, pick, type Rng } from './rng'

const SKILL = { easy: { drop: 0.09, spread: 1.5, dare: 0.55 }, medium: { drop: 0.08, spread: 0.9, dare: 0.75 }, hard: { drop: 0.07, spread: 0.45, dare: 0.92 } }

export function bot(level: Level, rng: Rng, clock: Clock): Agent {
  const s = SKILL[level]
  const wait = (lo: number, hi: number) => clock.sleep(lo + rng() * (hi - lo))
  return {
    async claim(st, options) {
      await wait(450, 900)
      const me = st.turn
      const worth = (id: number) => (ISLANDS[id].kind === 'pearl' ? 2 : ISLANDS[id].kind === 'reef' ? 1 : 0) + NEXT[id].filter(n => st.islands[n].owner === me).length * 0.5 + rng() * (level === 'easy' ? 3 : 1)
      return [...options].sort((a, b) => worth(b) - worth(a))[0]
    },
    async answer(q, _ctx, full) {
      await wait(3200, 8000)
      const right = q.options.indexOf(full.right)
      if (rng() < CONFIG.skill[level] - s.drop * (q.diff - 1)) return right
      return pick(rng, [0, 1, 2, 3].filter(i => i !== right))
    },
    async estimate(_q, _ctx, full) {
      await wait(3500, 9500)
      return Math.max(0, Math.round(full.answer + gauss(rng) * full.spread * s.spread))
    },
    async pickTarget(st, options) {
      await wait(1000, 1900)
      const me = st.players[st.turn!]
      if (rng() > s.dare) return null
      const worth = (id: number) => { const o = st.players[st.islands[id].owner!], home = o.home === id; return (home ? 1 + (3 - o.walls) * 1.2 : ISLANDS[id].kind === 'pearl' ? 2 : 0) + o.correct * 0.2 * (level === 'hard' ? 1 : 0) + rng() * 2 }
      return { island: [...options].sort((a, b) => worth(b) - worth(a))[0], stake: Math.min(me.oil, 1 + Math.floor(rng() * 3)) }
    },
    async guess(_st, a, b) { await wait(1200, 2600); return rng() < 0.5 ? a : b },
    cancel() {},
  }
}
