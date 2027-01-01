import { Capacitor } from '@capacitor/core'
import { App as Phone } from '@capacitor/app'
/** Where friends open the game. Invites always use this address, from the website and from the Android app. */
export const HOME_URL = 'https://captainofknowledge.com/'
export const APK_URL = 'https://github.com/argonfour5-bot/captain-of-knowledge/releases/download/android/captain-of-knowledge.apk'
export const inApp = () => Capacitor.isNativePlatform()
/** Google answers only an app signed with our own key, so test builds do not show its button. */
export const canGoogle = () => !inApp() || import.meta.env.VITE_OWN_KEY === '1'
export const gameUrl = () => HOME_URL
/** The first address of the game, and www, send everybody to the real one. What comes after # (a room, a gift, an invitation) goes along. */
export const movedTo = (at: { hostname: string; hash: string }, app: boolean) => (!app && ['argonfour5-bot.github.io', 'www.captainofknowledge.com'].includes(at.hostname) ? HOME_URL + at.hash : null)
/** The Android back button: the screen says what it does; on the first screen it leaves the app. */
export function onBack(f: () => boolean) {
  if (!inApp()) return () => {}
  const l = Phone.addListener('backButton', () => { if (!f()) void Phone.exitApp() })
  return () => { void l.then(x => x.remove()) }
}
