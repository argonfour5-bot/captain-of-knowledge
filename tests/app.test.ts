import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

// The sign in button in the Android app needs all three. The plugin loads no provider by itself, and then every tap fails.
it('turns Google sign in on inside the Android app', () => {
  const c = JSON.parse(readFileSync('capacitor.config.json', 'utf8')).plugins.FirebaseAuthentication
  expect(c.providers).toContain('google.com'); expect(c.skipNativeAuth).toBe(true)
  const s = readFileSync('tools/android-setup.mjs', 'utf8')
  expect(s).toContain('rgcfaIncludeGoogle = true'); expect(s).toContain('default_web_client_id')
})
