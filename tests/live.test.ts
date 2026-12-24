import { afterEach, describe, expect, it } from 'vitest'
import { CONFIG } from '../src/engine/config'
import { applyRules, bank, live, mask, normalize, question, setLive } from '../src/live'
import { SOUND_NAMES } from '../src/ui/sound'
import { BANK } from '../src/questions/ar'
afterEach(() => { setLive({}); applyRules() })
describe('owner settings', () => {
  it('defaults leave the game exactly as it was', () => {
    const was = structuredClone(CONFIG); applyRules(); expect(CONFIG).toEqual(was); expect(bank().mcq.length).toBe(BANK.mcq.length); expect(Object.keys(live().sound.each).sort()).toEqual([...SOUND_NAMES].sort())
  })
  it('bad values cannot break the game', () => {
    for (const bad of [null, 5, 'x', [], { rules: { nights: -9, maxOil: 3, startOil: 99, home: NaN, normal: 'a' }, lists: { phrases: [], blocked: 4 }, sound: { master: 1e9, each: { tap: 5 } }, extra: [{}, { id: 'geo-m0', type: 'mcq' }], hidden: 7 }]) {
      const v = normalize(bad); expect(v.rules.nights).toBeGreaterThan(0); expect(v.rules.startOil).toBeLessThanOrEqual(v.rules.maxOil); expect(v.lists.phrases.length).toBeGreaterThan(0); expect(v.sound.master).toBeLessThanOrEqual(150); expect(v.extra).toEqual([])
      expect(normalize(JSON.parse(JSON.stringify(v)))).toEqual(v)
    }
  })
  it('questions can be added and hidden, and there are always enough', () => {
    const q = { id: 'x-1', type: 'mcq', cat: 'geo', diff: 3, text: 'سؤال للتجربة فقط؟', right: 'أ', wrong: ['ب', 'ج', 'د'], fact: '' }
    expect(question(q)).toBeTruthy(); expect(question({ ...q, wrong: ['ب', 'ب', 'أ'] })).toBeNull(); expect(question({ ...q, id: 'geo-m0' })).toBeNull()
    setLive({ extra: [q], hidden: ['geo-m0'] }); expect(bank().mcq.some(x => x.id === 'x-1')).toBe(true); expect(bank().mcq.some(x => x.id === 'geo-m0')).toBe(false)
    setLive({ hidden: BANK.mcq.map(x => x.id) }); expect(bank().mcq.length).toBe(BANK.mcq.length)
  })
  it('hides blocked words', () => { setLive({ lists: { blocked: ['bad.', 'كلمة'] } }); expect(mask('a BAD. كلمة bad')).toBe('a ••• ••• bad') })
})
