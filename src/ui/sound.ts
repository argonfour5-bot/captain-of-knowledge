// Original tones made in the browser: no audio files, no licences. The owner can tune each one from the control panel.
import { live } from '../live'
type Note = [freq: number, at: number, len: number, vol: number, to?: number]
/** One short recipe for each thing that happens in the game. */
const SOUNDS = {
  tap: [[520, 0, 0.07, 0.05]],
  arrow: [[900, 0, 0.22, 0.05, 240], [130, 0.22, 0.16, 0.12, 80]],
  right: [[523, 0, 0.3, 0.09], [659, 0.09, 0.3, 0.09], [880, 0.18, 0.3, 0.09]],
  wrong: [[230, 0, 0.32, 0.08, 150]],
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
} satisfies Record<string, Note[]>
export type SoundName = keyof typeof SOUNDS
export const SOUND_NAMES = Object.keys(SOUNDS) as SoundName[]

let ctx: AudioContext | null = null, on = true, music = true
const WAVE: Record<string, OscillatorType> = { soft: 'sine', clear: 'triangle', arcade: 'square' }
export const setSound = (effects: boolean, sea: boolean) => { on = effects; music = sea; tide() }
export function wake() { try { ctx ??= new AudioContext(); void ctx.resume(); tide() } catch { /* no audio here */ } }

function note(f: number, at: number, len: number, vol: number, wave: OscillatorType, to: number | undefined, out: AudioNode) {
  const c = ctx!, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain()
  o.type = wave; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len)
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.05)
}
export function play(name: SoundName, force = false) {
  const s = live().sound, own = s.each[name]
  if (!ctx || (!on && !force) || !own.on || !s.master) return
  const k = (s.master / 100) * (own.vol / 100), p = own.pitch / 100, wave = WAVE[s.style], soft = wave === 'square' ? 0.35 : 1
  ;(SOUNDS[name] as Note[]).forEach(([f, at, len, vol, to]) => note(f * p, at, len, vol * k * soft, wave, to && to * p, ctx!.destination))
}
export const buzz = (ms: number | number[]) => { try { if (live().features.vibration) navigator.vibrate?.(ms) } catch { /* not on this phone */ } }

// The sea: slow waves of filtered noise, with a few plucked notes picked at random from one calm scale.
let sea: { gain: GainNode; stop: () => void } | null = null
const SCALE = [196, 220, 261.6, 293.7, 349.2, 392, 440]
function tide() {
  const s = live().sound, want = music && s.music && s.musicVol > 0 && !!ctx && (typeof document === 'undefined' || document.visibilityState === 'visible')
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
