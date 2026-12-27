import { describe, expect, it } from 'vitest'
import rules from '../database.rules.json'
import { KEYS } from '../src/i18n/ar'
import { setLive } from '../src/live'
import { RAW } from '../src/ui/flags'
import { LANDS, EARNED, FREE, ITEMS, botLook, emoteOf, flagOf, itemName, lookOf, lookText, price, tidy } from '../src/shop'

describe('shop', () => {
  it('every item has a name, a price step the server knows, and a unique id', () => {
    expect(new Set(ITEMS.map(i => i.id)).size).toBe(ITEMS.length)
    for (const i of ITEMS) {
      if (!flagOf(i.id)) expect(KEYS).toContain(`i_${i.id}`)
      expect(itemName(i.id)).not.toBe(i.id)
      if (FREE.includes(i.id) || EARNED.includes(i.id)) expect(price(i.id)).toBe(0); else { expect(i.id).toMatch(/^[abcd]_[a-z0-9]{2,16}$/); expect(price(i.id)).toBeGreaterThan(0) }
    }
  })
  it('the server and the game start with the same prices', () => {
    const r = JSON.stringify(rules); setLive({})
    for (const [k, id] of [['a', 'a_rose'], ['b', 'b_medal'], ['c', 'c_cat'], ['d', 'd_crown'], ['f', 'a_flb']]) expect(r).toContain(`root.child('config/prices/${k}').val() : ${price(id)})`)
  })
  it('the owner prices one thing without touching the others', () => {
    setLive({ prices: { a_rose: 800, d_crown: 400, laugh: 5, 'x"': 3, b_medal: -4, c_cat: 'free' } }); expect([price('a_rose'), price('d_crown'), price('a_dawn'), price('b_medal'), price('c_cat'), price('laugh'), price('s_week')]).toEqual([800, 400, 40, 100, 250, 0, 0]); setLive({})
  })
  it('a strange look from another phone is cleaned', () => {
    expect(tidy('d_crown,<img>,a_flb,b_party,laugh')).toBe('b_party,a_flb'); expect(tidy({})).toBe(''); expect(lookOf('x'.repeat(999))).toEqual({})
    expect(lookText(lookOf('a_flb,d_crown'))).toBe('d_crown,a_flb'); expect(tidy(botLook(() => 0))).toBe(botLook(() => 0))
    const full = lookText(Object.fromEntries(ITEMS.filter(i => i.shelf !== 'emote').map(i => [i.shelf, i.id]))); expect(full.length).toBeLessThan(141)
  })
  it('only known emotes count', () => { expect(emoteOf('[[laugh]]')).toBe('laugh'); expect(emoteOf('[[d_crown]]')).toBeUndefined(); expect(emoteOf('laugh')).toBeUndefined() })
  it('every country has a flag, all at one price of their own', () => {
    expect(new Set(LANDS).size).toBe(LANDS.length); expect(LANDS.length).toBe(196); expect(Object.keys(RAW).sort()).toEqual([...LANDS].sort())
    for (const c of LANDS) { expect(RAW[c]).toContain('<svg'); expect(price(`a_f${c.toLowerCase()}`)).toBe(150) }
    expect(price('a_feather')).toBe(40); setLive({ rules: { priceF: 90 }, prices: { a_flb: 10 } }); expect([price('a_ffr'), price('a_flb'), price('a_feather')]).toEqual([90, 10, 40]); setLive({})
  })
})
