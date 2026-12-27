import { describe, expect, it } from 'vitest'
import { bot } from '../src/engine/bots'
import { HOMES, MOST, NEXT } from '../src/engine/map'
import { Match } from '../src/engine/match'
import { seeded } from '../src/engine/rng'
import type { Clock } from '../src/engine/types'
import { ar } from '../src/i18n/ar'
import { COLOR_DEFAULTS, RULES, applyRules, bank, normalize } from '../src/live'
const virtual = (): Clock => { let t = 0; const q: { at: number; go: () => void }[] = []; let on = false; const pump = () => setImmediate(() => { q.sort((a, b) => a.at - b.at); const n = q.shift(); if (!n) { on = false; return } t = Math.max(t, n.at); n.go(); pump() }); return { now: () => t, sleep: ms => new Promise<void>(go => { q.push({ at: t + ms, go }); if (!on) { on = true; pump() } }) } }
describe('two to eight captains', () => {
  it('everybody has a name, a colour and a home away from the others', () => {
    expect(ar.captains.length).toBe(MOST); expect(COLOR_DEFAULTS.length).toBe(5 + MOST); expect(new Set(COLOR_DEFAULTS.slice(5)).size).toBe(MOST); expect(RULES.maxPlayers[2]).toBe(MOST); expect(normalize({ colors: ['#000000'], captains: ['x'] }).captains.length).toBe(MOST)
    for (let n = 2; n <= MOST; n++) { expect(new Set(HOMES[n]).size).toBe(n); HOMES[n].forEach(a => HOMES[n].forEach(b => expect(NEXT[a]).not.toContain(b))) }
  })
  it('a whole match works with every number', async () => {
    applyRules()
    for (let n = 2; n <= MOST; n++) for (let s = 1; s <= 4; s++) {
      const c = virtual(), g = seeded(s * 31 + n), m = new Match(Array.from({ length: n }, (_, i) => ({ name: `${i}`, captain: i, bot: true, agent: bot('medium', g, c) })), bank([], 'easy'), g, c)
      expect(await m.run()).toBe(true); expect(m.state.islands.every(x => x.owner !== null)).toBe(true); expect(m.ranking().length).toBe(n)
    }
  }, 60000)
})
