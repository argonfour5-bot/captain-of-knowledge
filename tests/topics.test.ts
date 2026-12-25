import { describe, expect, it } from 'vitest'
import { bank, skipped, topics, MIN_TOPICS } from '../src/live'
import { safePic, MAX_PIC } from '../src/ui/pic'
import { emoteOf, emoteText, price, ITEMS, FREE } from '../src/shop'
describe('topics', () => {
  it('a topic that is off never comes', () => {
    const b = bank(skipped(['hist'])); expect([...b.mcq, ...b.est].some(q => q.cat === 'hist')).toBe(false)
  })
  it('every three topics still make a full match', () => {
    const all = topics()
    for (let i = 0; i < all.length; i++) { const keep = [0, 1, 2].map(n => all[(i + n) % all.length]), off = all.filter(c => !keep.includes(c)); expect(skipped(off).length).toBe(all.length - MIN_TOPICS)
      const b = bank(skipped(off)); expect([...b.mcq, ...b.est].filter(q => !keep.includes(q.cat)).length, keep.join()).toBe(0) }
  })
  it('ignores a list that leaves too little', () => { expect(skipped(topics().slice(1))).toEqual([]); expect(skipped('x')).toEqual([]) })
})
describe('photos', () => {
  it('accepts only small jpeg pictures', () => {
    expect(safePic('data:image/jpeg;base64,AAAA')).toBeTruthy()
    for (const v of ['data:image/svg+xml;base64,AAAA', 'https://x.y/a.jpg', 'data:image/jpeg;base64,AA"><b', 'data:image/jpeg;base64,' + 'A'.repeat(MAX_PIC), 5, null]) expect(safePic(v)).toBeUndefined()
  })
})
describe('new emotes', () => {
  it('can be sent, and the call is the dearest', () => {
    const e = ITEMS.filter(i => i.shelf === 'emote').map(i => i.id); expect(e).toContain('c_67'); expect(emoteOf(emoteText('c_67'))).toBe('c_67')
    for (const i of e) if (i !== 'd_call' && !FREE.includes(i)) expect(price('d_call')).toBeGreaterThan(price(i))
  })
})
