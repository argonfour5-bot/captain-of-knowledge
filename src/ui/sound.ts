// Original tones made in the browser: no audio files, no licences. The owner can tune each one from the control panel.
import { live } from '../live'
import theme from '../music/menu.mp3?url'
type Note = [freq: number, at: number, len: number, vol: number, to?: number]
/** One short recipe for each thing that happens in the game. */
const SOUNDS = {
  tap: [[520, 0, 0.07, 0.05]],
  arrow: [[900, 0, 0.22, 0.05, 240], [130, 0.22, 0.16, 0.12, 80]],
  right: [[523, 0, 0.3, 0.09], [659, 0.09, 0.3, 0.09], [880, 0.18, 0.3, 0.09]],
  wrong: [[233, 0, 0.2, 0.13, 220], [156, 0.2, 0.5, 0.15, 98], [157, 0.2, 0.5, 0.08, 92]],
  tick: [[1150, 0, 0.05, 0.04]],
  timeup: [[330, 0, 0.18, 0.07], [247, 0.18, 0.3, 0.07]],
  night: [[196, 0, 1.1, 0.08], [294, 0.14, 1, 0.05], [392, 0.28, 0.9, 0.04]],
  bell: [[740, 0, 0.9, 0.07], [1482, 0, 0.6, 0.025]],
  sail: [[180, 0, 0.7, 0.05, 330]],
  claim: [[440, 0, 0.16, 0.06], [660, 0.08, 0.26, 0.06]],
  taken: [[392, 0, 0.14, 0.07], [523, 0.1, 0.14, 0.07], [784, 0.2, 0.42, 0.08]],
  lost: [[392, 0, 0.18, 0.07, 330], [262, 0.18, 0.42, 0.07, 196]],
  defend: [[165, 0, 0.16, 0.1], [494, 0.08, 0.36, 0.06]],
  helper: [[880, 0, 0.12, 0.05], [1175, 0.08, 0.24, 0.05]],
  chat: [[700, 0, 0.08, 0.05], [930, 0.07, 0.12, 0.05]],
  join: [[494, 0, 0.14, 0.06], [740, 0.11, 0.28, 0.06]],
  win: [[392, 0, 0.5, 0.09], [494, 0.13, 0.5, 0.09], [587, 0.26, 0.5, 0.09], [784, 0.39, 0.5, 0.09], [988, 0.52, 0.8, 0.09]],
  lose: [[440, 0, 0.4, 0.06, 415], [330, 0.3, 0.5, 0.06, 311], [247, 0.65, 0.8, 0.06]],
  tock: [[1320, 0, 0.035, 0.05], [660, 0.5, 0.045, 0.045]],
  // One bar of war drums: low skins that fall in pitch. The table repeats it while a captain picks his target.
  drum: [[150, 0, 0.2, 0.3, 52], [210, 0.125, 0.09, 0.12, 110], [210, 0.25, 0.09, 0.14, 110], [150, 0.375, 0.17, 0.24, 55], [210, 0.5, 0.09, 0.13, 110], [150, 0.625, 0.17, 0.26, 55], [260, 0.75, 0.07, 0.13, 140], [260, 0.8125, 0.07, 0.12, 140], [210, 0.875, 0.09, 0.15, 110]],
  score: [[784, 0, 0.09, 0.05], [1047, 0.07, 0.16, 0.05]],
  crumble: [[110, 0, 0.35, 0.24, 38], [240, 0.03, 0.12, 0.08, 70], [90, 0.18, 0.5, 0.2, 32], [170, 0.3, 0.14, 0.07, 60], [130, 0.46, 0.2, 0.08, 45]],
  ring: [0, 0.07, 0.14, 0.21, 0.28, 0.35, 0.8, 0.87, 0.94, 1.01, 1.08, 1.15].map((t, i): Note => [i % 2 ? 1175 : 932, t, 0.07, 0.07]),
  voice: [],
  // Something new is yours: a quick climb, a bright chord and a little glitter.
  unlock: [[523, 0, 0.12, 0.07], [659, 0.09, 0.12, 0.07], [784, 0.18, 0.12, 0.07], [1047, 0.3, 0.9, 0.09], [784, 0.3, 0.9, 0.06], [659, 0.3, 0.9, 0.06], [131, 0.3, 0.8, 0.1], [2093, 0.5, 0.12, 0.03], [2637, 0.62, 0.12, 0.03], [3136, 0.74, 0.3, 0.03]],
  // A run-up, a heavy landing and a stadium that answers.
  cheer: [[300, 0, 0.42, 0.07, 640], [303, 0, 0.42, 0.05, 646], [130, 0.46, 0.34, 0.3, 44], [523, 0.5, 1, 0.07, 494], [659, 0.5, 1, 0.06, 622], [784, 0.52, 1, 0.06, 740], [527, 0.54, 1, 0.05, 497], [1568, 0.6, 0.5, 0.015]],
} satisfies Record<string, Note[]>
export type SoundName = keyof typeof SOUNDS
export const SOUND_NAMES = Object.keys(SOUNDS) as SoundName[]

let ctx: AudioContext | null = null, on = true, music = true
const WAVE: Record<string, OscillatorType> = { soft: 'sine', clear: 'triangle', arcade: 'square' }
export const setSound = (effects: boolean, sea: boolean) => { on = effects; music = sea; tide() }
export function wake() { try { ctx ??= new AudioContext(); void ctx.resume(); warmUp(); tide() } catch { /* no audio here */ } }

function note(f: number, at: number, len: number, vol: number, wave: OscillatorType, to: number | undefined, out: AudioNode) {
  const c = ctx!, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain()
  o.type = wave; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len)
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.05)
}
export function play(name: SoundName, force = false) {
  if (name === 'voice') return void say('start', force)
  const s = live().sound, own = s.each[name]
  if (!ctx || (!on && !force) || !own.on || !s.master) return
  const k = (s.master / 100) * (own.vol / 100), p = own.pitch / 100, wave = WAVE[s.style], soft = wave === 'square' ? 0.35 : 1
  ;(SOUNDS[name] as Note[]).forEach(([f, at, len, vol, to]) => note(f * p, at, len, vol * k * soft, wave, to && to * p, ctx!.destination))
}
/** The captain's voice: one voice for every line, recorded in each language of the game as `voice/<language>-<line>.mp3`.
    A line that is not recorded yet is spoken by the phone, in a deep voice. */
type Line = 'start' | 'fast'
const FILES = import.meta.glob<string>('../voice/*.mp3', { eager: true, query: '?url', import: 'default' })
const WORDS = { ar: { tag: 'ar-SA', start: 'احتل العالم', fast: 'احزر بسرعة' }, en: { tag: 'en-US', start: 'Conquer the world!', fast: 'Guess fast!' }, pt: { tag: 'pt-BR', start: 'Conquiste o mundo!', fast: 'Adivinhe rápido!' } }
export const LANG: keyof typeof WORDS = 'ar'
const clips = new Map<string, Promise<AudioBuffer>>()
function clip(url: string): Promise<AudioBuffer> {
  let p = clips.get(url)
  if (!p) {
    const raw = url.startsWith('data:') ? Promise.resolve(Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), c => c.charCodeAt(0)).buffer) : fetch(url).then(r => { if (!r.ok) throw new Error('voice'); return r.arrayBuffer() })
    clips.set(url, p = raw.then(b => ctx!.decodeAudioData(b))); p.catch(() => clips.delete(url))
  }
  return p
}
const speaker = () => (typeof speechSynthesis === 'undefined' ? null : speechSynthesis)
let talking: AudioBufferSourceNode | null = null, warm = false
/** iPhones let a page speak later only if it spoke once during a tap. */
function warmUp() { if (warm || !on) return; warm = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speaker()?.speak(u) } catch { /* no voice on this phone */ } }
export async function say(line: Line, force = false) {
  const s = live().sound, own = s.each.voice; if ((!on && !force) || !own.on || !s.master) return
  const file = FILES[`../voice/${LANG}-${line}.mp3`], vol = Math.min(1, (s.master / 100) * (own.vol / 100))
  try {
    if (file && ctx) {
      const buf = await clip(file), src = ctx.createBufferSource(), g = ctx.createGain()
      try { talking?.stop() } catch { /* already over */ }
      src.buffer = buf; src.playbackRate.value = own.pitch / 100; g.gain.value = vol; src.connect(g).connect(ctx.destination); src.start(); talking = src
      return
    }
    const v = speaker(); if (!v) return
    const u = new SpeechSynthesisUtterance(WORDS[LANG][line]); u.lang = WORDS[LANG].tag; u.pitch = 0.5 * (own.pitch / 100); u.rate = 1.05; u.volume = vol
    const same = v.getVoices().find(x => x.lang.replace('_', '-').startsWith(LANG)); if (same) u.voice = same
    v.cancel(); v.speak(u)
  } catch { /* a voice that does not work never stops the game */ }
}
/** Drums that go on until the returned function is called. */
export function drums() { play('drum'); const i = setInterval(() => play('drum'), 1000); return () => clearInterval(i) }
export const buzz = (ms: number | number[]) => { try { if (live().features.vibration) navigator.vibrate?.(ms) } catch { /* not on this phone */ } }

// The menu has its own music, written for this game (it is made by a script, note by note). The match keeps the sea.
type Place = 'menu' | 'match'
let place: Place = 'menu', song: { gain: GainNode; stop: () => void } | null = null, asking = false
/** Exactly 24 bars. The file is a little longer, so the loop has no gap on any phone. */
const ROUND = 55.384625850340136
export function setPlace(p: Place) { if (p === place) return; place = p; tide() }
const seen = () => typeof document === 'undefined' || document.visibilityState === 'visible'
function menu() {
  const s = live().sound, wants = () => { const x = live().sound; return place === 'menu' && music && x.menu && x.menuVol > 0 && !!ctx && seen() }
  if (!wants()) { song?.stop(); song = null; return }
  const c = ctx!, level = (s.menuVol / 100) * 0.7
  if (song) { song.gain.gain.setTargetAtTime(level, c.currentTime, 0.3); return }
  if (asking) return; asking = true
  clip(theme).then(buf => {
    asking = false; if (!wants() || song) return
    const src = c.createBufferSource(), gain = c.createGain(); src.buffer = buf; src.loop = true; src.loopStart = 0.1; src.loopEnd = 0.1 + ROUND
    gain.gain.setValueAtTime(0.0001, c.currentTime); gain.gain.setTargetAtTime((live().sound.menuVol / 100) * 0.7, c.currentTime, 0.5); src.connect(gain).connect(c.destination); src.start(0, 0.1)
    song = { gain, stop: () => { gain.gain.cancelScheduledValues(c.currentTime); gain.gain.setTargetAtTime(0.0001, c.currentTime, 0.25); setTimeout(() => { src.stop(); gain.disconnect() }, 1400) } }
  }, () => { asking = false })
}
// The sea: slow waves of filtered noise, with a few plucked notes picked at random from one calm scale.
let sea: { gain: GainNode; stop: () => void } | null = null
const SCALE = [196, 220, 261.6, 293.7, 349.2, 392, 440]
function tide() {
  menu()
  const s = live().sound, want = place === 'match' && music && s.music && s.musicVol > 0 && !!ctx && (typeof document === 'undefined' || document.visibilityState === 'visible')
  if (!want) { sea?.stop(); sea = null; return }
  const c = ctx!, level = (s.musicVol / 100) * 0.5
  if (sea) { sea.gain.gain.setTargetAtTime(level, c.currentTime, 0.4); return }
  const gain = c.createGain(); gain.gain.setValueAtTime(0.0001, c.currentTime); gain.gain.setTargetAtTime(level, c.currentTime, 1.2); gain.connect(c.destination)
  const len = c.sampleRate * 4, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); let b = 0
  for (let i = 0; i < len; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * 3 * Math.min(1, i / 4000, (len - i) / 4000) }
  const src = c.createBufferSource(), low = c.createBiquadFilter(), swell = c.createGain(), lfo = c.createOscillator(), depth = c.createGain()
  src.buffer = buf; src.loop = true; low.type = 'lowpass'; low.frequency.value = 480; swell.gain.value = 0.22; lfo.frequency.value = 0.11; depth.gain.value = 0.14
  lfo.connect(depth).connect(swell.gain); src.connect(low).connect(swell).connect(gain); src.start(); lfo.start()
  let at = 3, alive = true, timer = 0
  const pluck = () => { if (!alive) return; const f = SCALE[(at = Math.max(0, Math.min(SCALE.length - 1, at + Math.floor(Math.random() * 5) - 2)))]; note(f, 0, 2.6, 0.1, 'sine', undefined, gain); if (Math.random() < 0.3) note(f * 1.5, 0.3, 2.2, 0.05, 'sine', undefined, gain); timer = window.setTimeout(pluck, 1500 + Math.random() * 2600) }
  timer = window.setTimeout(pluck, 1200)
  sea = { gain, stop: () => { alive = false; clearTimeout(timer); gain.gain.setTargetAtTime(0.0001, c.currentTime, 0.3); setTimeout(() => { src.stop(); lfo.stop(); gain.disconnect() }, 1500) } }
}
export const refreshSea = () => tide()
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', tide)
