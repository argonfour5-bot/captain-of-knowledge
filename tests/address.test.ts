import { expect, test } from 'vitest'
import { HOME_URL, gameUrl, movedTo } from '../src/ui/native'
test('the old address leads to the new one and keeps the room, the gift or the invitation', () => {
  expect(movedTo({ hostname: 'argonfour5-bot.github.io', hash: '#ABCDE' }, false)).toBe('https://captainofknowledge.com/#ABCDE')
  expect(movedTo({ hostname: 'argonfour5-bot.github.io', hash: '' }, false)).toBe(HOME_URL)
  expect(movedTo({ hostname: 'www.captainofknowledge.com', hash: '#quiz' }, false)).toBe(HOME_URL + '#quiz')
})
test('the new address, previews and the app stay where they are', () => {
  for (const hostname of ['captainofknowledge.com', 'localhost', 'captain-of-knowledge.pages.dev']) expect(movedTo({ hostname, hash: '' }, false)).toBeNull()
  expect(movedTo({ hostname: 'argonfour5-bot.github.io', hash: '' }, true)).toBeNull(); expect(gameUrl()).toBe(HOME_URL)
})
