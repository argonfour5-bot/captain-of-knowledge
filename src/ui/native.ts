import { Capacitor } from '@capacitor/core'
import { App as Phone } from '@capacitor/app'
/** Where friends open the game. Inside the Android app the page address is local, so invites always use this one. */
export const HOME_URL = 'https://argonfour5-bot.github.io/captain-of-knowledge/'
export const APK_URL = 'https://github.com/argonfour5-bot/captain-of-knowledge/releases/download/android/captain-of-knowledge.apk'
export const inApp = () => Capacitor.isNativePlatform()
/** Google answers only an app signed with our own key, so test builds do not show its button. */
export const canGoogle = () => !inApp() || import.meta.env.VITE_OWN_KEY === '1'
export const gameUrl = () => (inApp() || !location.hostname.endsWith('github.io') ? HOME_URL : location.origin + location.pathname)
/** The Android back button: the screen says what it does; on the first screen it leaves the app. */
export function onBack(f: () => boolean) {
  if (!inApp()) return () => {}
  const l = Phone.addListener('backButton', () => { if (!f()) void Phone.exitApp() })
  return () => { void l.then(x => x.remove()) }
}
