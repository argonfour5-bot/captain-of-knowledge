// Small original tones made in the browser: no audio files, no licences.
let ctx: AudioContext | null = null
let on = true
export const setSound = (v: boolean) => { on = v }
export function wake() { try { ctx ??= new AudioContext(); void ctx.resume() } catch { /* no audio here */ } }
function tone(f: number, at: number, len: number, vol = 0.09, type: OscillatorType = 'sine', to?: number) {
  if (!ctx || !on) return
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len)
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + 0.05)
}
export const sfx = {
  tap: () => tone(520, 0, 0.07, 0.05, 'triangle'),
  right: () => [523, 659, 880].forEach((f, i) => tone(f, i * 0.09, 0.3)),
  wrong: () => { tone(230, 0, 0.32, 0.08, 'triangle', 150) },
  bell: () => { tone(740, 0, 0.9, 0.07); tone(1482, 0, 0.6, 0.025) },
  sail: () => tone(180, 0, 0.7, 0.05, 'sine', 330),
  arrow: () => { tone(900, 0, 0.22, 0.05, 'triangle', 240); tone(130, 0.22, 0.16, 0.12, 'triangle', 80) },
  win: () => [392, 494, 587, 784, 988].forEach((f, i) => tone(f, i * 0.13, 0.5)),
}
