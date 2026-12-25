import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { makeKey, randomPassword } from '../src/keymaker'
import { TOP, levelGift, levelOf, nextRank, rankAt, step } from '../src/levels'
import { setLive } from '../src/live'

describe('levels', () => {
  it('start at 1, never go down and stop at the top', () => {
    setLive({}); expect(levelOf(0)).toEqual({ level: 1, have: 0, need: 40 }); expect(levelOf(39).level).toBe(1); expect(levelOf(40)).toEqual({ level: 2, have: 0, need: 50 })
    let last = 1; for (let xp = 0; xp < 60000; xp += 37) { const l = levelOf(xp); expect(l.level).toBeGreaterThanOrEqual(last); expect(l.have).toBeLessThanOrEqual(l.need); last = l.level }
    expect(last).toBe(TOP); expect(levelOf(NaN).level).toBe(1); expect(levelOf(-5).level).toBe(1)
  })
  it('gifts are paid once for each level', () => {
    expect(levelGift(0, 39)).toBe(0); expect(levelGift(39, 41)).toBe(20); expect(levelGift(41, 60)).toBe(0)
    const to5 = [1, 2, 3, 4].reduce((n, l) => n + step(l), 0); expect(levelGift(0, to5)).toBe(20 * 3 + 60)
  })
  it('ranks follow the levels', () => { expect([1, 5, 10, 19, 20, 50, 100].map(rankAt)).toEqual([0, 1, 2, 3, 4, 6, 6]); expect(nextRank(1)).toBe(5); expect(nextRank(60)).toBeUndefined() })
})
describe('signing key', () => {
  it('passwords are long and different', () => { expect(randomPassword()).toMatch(/^[A-Za-z2-9]{28}$/); expect(randomPassword()).not.toBe(randomPassword()) })
  const java = (() => { try { execFileSync('keytool', ['-help'], { stdio: 'ignore' }); return true } catch { return false } })()
  it.runIf(java)('Java can open the file and finds the key "captain"', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'key-')), f = join(dir, 'k')
    try {
      const k = await makeKey(2048); writeFileSync(f, Buffer.from(k.file, 'binary'))
      const out = execFileSync('keytool', ['-list', '-v', '-keystore', f, '-storepass:env', 'PW', '-alias', 'captain'], { env: { ...process.env, PW: k.password } }).toString()
      expect(out).toContain('PrivateKeyEntry'); expect(out).toContain('SHA256withRSA')
      expect(() => execFileSync('keytool', ['-list', '-keystore', f, '-storepass', 'wrong-password'], { stdio: 'pipe' })).toThrow()
    } finally { rmSync(dir, { recursive: true }) }
  }, 30000)
})
