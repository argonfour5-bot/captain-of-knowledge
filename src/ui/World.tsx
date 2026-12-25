import { useEffect, useRef, useState } from 'react'
import { geoCentroid, geoContains, geoDistance, geoGraticule10, geoInterpolate, geoNaturalEarth1, geoOrthographic, geoPath, type GeoProjection } from 'd3-geo'
import type { MultiPolygon } from 'geojson'
import raw from '../engine/world.json'
import { ISLANDS, ROUTES } from '../engine/map'
import type { Board } from '../engine/board'
import { CONFIG } from '../engine/config'
import { ar, t } from '../i18n/ar'
import { COLORS, DEEP, Icon } from './art'
import { flagOf, lookOf } from '../shop'
import { flagPic, shipParts } from './shopart'

type Spot = [number, number]
const LAND = raw as unknown as { shape: MultiPolygon; dots: Spot[] }[]
const GRID = geoGraticule10(), SPHERE = { type: 'Sphere' } as const
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function lighthouse(c: CanvasRenderingContext2D, x: number, y: number, k: number, lit: boolean) {
  const poly = (f: string, p: number[]) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(x + p[i] * k, y + p[i + 1] * k); c.closePath(); c.fill() }
  poly(lit ? '#F7F3E8' : '#6D8F96', [-4.5, 8, -3, -8, 3, -8, 4.5, 8]); poly(lit ? '#D9503F' : '#456871', [-4, 3, -3.6, -2, 3.6, -2, 4, 3])
  poly(lit ? '#FFE9A8' : '#1A3A43', [-3, -8, -3, -13, 3, -13, 3, -8]); poly(lit ? '#D9503F' : '#456871', [-4.5, -13, 0, -17.5, 4.5, -13])
}
/** A home lighthouse in three parts: the lamp breaks first, then the middle, then the foot. */
function tower(c: CanvasRenderingContext2D, x: number, y: number, k: number, part: number) {
  if (part >= 3) return lighthouse(c, x, y, k, true)
  const poly = (f: string, p: number[]) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(x + p[i] * k, y + p[i + 1] * k); c.closePath(); c.fill() }
  if (part === 2) { poly('#F7F3E8', [-4.5, 8, -3.2, -6, -1.6, -9, -0.4, -5.5, 1, -8, 3.2, -5, 4.5, 8]); poly('#D9503F', [-4, 3, -3.6, -2, 3.6, -2, 4, 3]) }
  else poly('#F7F3E8', [-4.5, 8, -3.9, 2, -2, 0, -0.6, 3, 1.4, 0.5, 4, 3, 4.5, 8])
  poly('#C9BFA8', [-10, 8.5, -8.5, 5.5, -6, 6, -5, 8.5]); poly('#D9503F', [5, 8.5, 6, 6, 8.5, 5, 10, 8.5])
  c.strokeStyle = '#0B2F3A'; c.lineWidth = 1.1 * k; c.beginPath(); c.moveTo(x - 1 * k, y + 1 * k); c.lineTo(x + 0.6 * k, y + 4 * k); c.lineTo(x - 0.6 * k, y + 7.5 * k); c.stroke()
  c.fillStyle = '#9AA6A877'; [[0, -11, 3], [3, -15, 4]].forEach(([a, b, r]) => { c.beginPath(); c.arc(x + a * k, y + (b + (part === 1 ? 7 : 0)) * k, r * k, 0, 7); c.fill() })
}
function mark(c: CanvasRenderingContext2D, s: number, x: number, y: number, r: number) {
  c.beginPath()
  if (s === 0) c.arc(x, y, r, 0, 7); else if (s === 1) { c.moveTo(x, y - r * 1.1); c.lineTo(x + r * 1.1, y + r * 0.9); c.lineTo(x - r * 1.1, y + r * 0.9) } else if (s === 2) c.rect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8); else { c.moveTo(x, y - r * 1.2); c.lineTo(x + r * 1.1, y); c.lineTo(x, y + r * 1.2); c.lineTo(x - r * 1.1, y) }
  c.closePath(); c.fillStyle = COLORS[s]; c.fill(); c.lineWidth = 1.6; c.strokeStyle = '#071A21'; c.stroke()
}
const PATHS = new Map<string, Path2D>()
const shape = (d: string) => { let p = PATHS.get(d); if (!p) PATHS.set(d, p = new Path2D(d)); return p }
function ship(c: CanvasRenderingContext2D, s: number, x: number, look?: string) {
  const l = lookOf(look), f = flagOf(l.flag), pic = f && flagPic(f), tone = (v: string) => (v === 'C' ? COLORS[s] : v === 'D' ? DEEP[s] : v)
  c.save(); c.translate(x, -3); c.scale(0.86, 0.86); c.lineJoin = 'round'
  for (const [d, fill, stroke, w] of shipParts(s, l.sail, !!f)) { const p = shape(d); if (fill) { c.fillStyle = tone(fill); c.fill(p) } if (stroke) { c.strokeStyle = tone(stroke); c.lineWidth = w ?? 1; c.stroke(p) } }
  if (pic) c.drawImage(pic, 1, -32, 16.5, 11)
  c.restore()
}

export type View = 'globe' | 'flat'
export function World({ m, options, chosen, onPick, view, setView, fixed, turned, me = 0 }: { m: Board; options: number[]; chosen: number | null; onPick: (id: number) => void; view: View; setView?: (v: View) => void; fixed?: boolean; turned?: boolean; me?: number }) {
  const box = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null)
  const live = useRef({ options, chosen, view, onPick, turned }); live.current = { options, chosen, view, onPick, turned }
  const cam = useRef({ at: [...ISLANDS[m.state.players[me].home].at] as Spot, to: [...ISLANDS[m.state.players[me].home].at] as Spot, zoom: 1, zoomTo: 1, held: false })
  const proj = useRef<GeoProjection | null>(null)
  const [, redraw] = useState(0)
  const s = m.state, focusKey = `${chosen}|${options.join()}|${s.last}|${s.turn}|${s.phase.k}|${view}`

  // Turn the world towards whatever matters now.
  useEffect(() => {
    const c = cam.current; c.held = false
    if (fixed) { c.to = [15, 12]; c.zoomTo = 1; return }
    if (chosen !== null) c.to = ISLANDS[chosen].at
    else if (options.length) { const g = geoCentroid({ type: 'MultiPoint', coordinates: options.map(o => ISLANDS[o].at) }); const near = [...options].sort((a, b) => geoDistance(ISLANDS[a].at, g) - geoDistance(ISLANDS[b].at, g))[0]; c.to = options.length > 6 ? ISLANDS[near].at : (g as Spot) }
    else if (s.turn !== null && s.last !== null) c.to = ISLANDS[s.last].at
    c.zoomTo = view === 'flat' ? (options.length ? 1.9 : 1) : options.length ? 1.12 : 1
  }, [focusKey])

  useEffect(() => {
    const el = cv.current!, ctx = el.getContext('2d')!, calm = still()
    let W = 0, H = 0, raf = 0, last = 0
    const ships = m.state.players.map(p => ({ from: ISLANDS[p.at].port, to: ISLANDS[p.at].port, t: 1 }))
    const size = new ResizeObserver(() => { if (!box.current) return; const r = { width: box.current!.clientWidth, height: box.current!.clientHeight }, d = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; el.width = W * d; el.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0) })
    size.observe(box.current!)
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (now - last < 30 || !W || !H) return
      const dt = Math.min(0.1, (now - last) / 1000); last = now
      const { options: opts, chosen: sel, view: mode } = live.current, st = m.state, c = cam.current, globe = mode === 'globe', tm = calm ? 0 : now / 1000
      const e = calm ? 1 : 1 - Math.exp(-dt * 4.5)
      if (!c.held) { const dx = ((c.to[0] - c.at[0] + 540) % 360) - 180; c.at = [c.at[0] + dx * e, c.at[1] + (c.to[1] - c.at[1]) * e] }
      c.zoom += (c.zoomTo - c.zoom) * e
      const p = globe ? geoOrthographic() : geoNaturalEarth1()
      const R = globe ? (Math.min(W, H) / 2 - 8) * c.zoom : (Math.min(W / 5.5, H / 2.9)) * c.zoom
      p.scale(R).translate([W / 2, H / 2]).precision(globe ? 0.6 : 0.8)
      if (globe) p.rotate([-c.at[0], -Math.max(-55, Math.min(55, c.at[1]))]).clipAngle(90)
      else {
        // On the flat map we slide instead of turning, and stop at the edges.
        const q = p([c.at[0], c.at[1]])!, mx = Math.max(0, R * 2.75 - W / 2), my = Math.max(0, R * 1.42 - H / 2)
        p.translate([W / 2 + Math.max(-mx, Math.min(mx, W / 2 - q[0])), H / 2 + Math.max(-my, Math.min(my, H / 2 - q[1]))])
      }
      proj.current = p
      const path = geoPath(p, ctx), centre: Spot = [c.at[0], Math.max(-55, Math.min(55, c.at[1]))]
      const seen = (q: Spot) => !globe || geoDistance(q, centre) < 1.42
      ctx.clearRect(0, 0, W, H)
      if (globe) {
        const halo = ctx.createRadialGradient(W / 2, H / 2, R * 0.96, W / 2, H / 2, R * 1.1); halo.addColorStop(0, '#7FD3D855'); halo.addColorStop(1, '#7FD3D800')
        ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(W / 2, H / 2, R * 1.1, 0, 7); ctx.fill()
      }
      const sea = ctx.createRadialGradient(W / 2 - R * 0.3, H / 2 - R * 0.4, R * 0.1, W / 2, H / 2, globe ? R : R * 2.6); sea.addColorStop(0, '#1F6E7E'); sea.addColorStop(1, '#0C3642')
      ctx.beginPath(); path(SPHERE); ctx.fillStyle = sea; ctx.fill()
      ctx.beginPath(); path(GRID); ctx.strokeStyle = '#EAF4F112'; ctx.lineWidth = 1; ctx.stroke()
      LAND.forEach((l, id) => {
        const isle = st.islands[id], own = isle.owner === null ? null : st.players[isle.owner], can = opts.includes(id)
        ctx.beginPath(); path(l.shape)
        if (own) { ctx.fillStyle = DEEP[own.captain]; ctx.fill(); ctx.globalAlpha = 0.5; ctx.fillStyle = COLORS[own.captain]; ctx.fill(); ctx.globalAlpha = 1 } else { ctx.fillStyle = isle.fog ? '#5F7F86' : '#2F5F66'; ctx.fill() }
        ctx.strokeStyle = own ? COLORS[own.captain] : '#0C3642'; ctx.lineWidth = own ? 1.4 : 1.1; ctx.stroke()
        if (can) { ctx.globalAlpha = sel === id || calm ? 1 : 0.45 + 0.45 * Math.sin(tm * 5); ctx.strokeStyle = sel === id ? '#FFC45C' : '#FFF3CF'; ctx.lineWidth = sel === id ? 4 : 2.6; ctx.stroke(); if (sel === id) { ctx.globalAlpha = 0.35; ctx.fillStyle = '#FFC45C'; ctx.fill() } ctx.globalAlpha = 1 }
        // Lit regions sparkle like cities seen from the night sky.
        if (own) { ctx.fillStyle = '#FFF3CF'; l.dots.forEach((d, i) => { if (!seen(d)) return; const q = p(d); if (!q) return; ctx.globalAlpha = 0.55 + 0.4 * Math.sin(tm * 2 + i * 1.7); ctx.fillRect(q[0] - 0.9, q[1] - 0.9, 1.8, 1.8) }); ctx.globalAlpha = 1 }
      })
      ROUTES.forEach(([a, b]) => {
        const o = st.islands[a].owner, link = o !== null && o === st.islands[b].owner
        if (!link && !(opts.length && (opts.includes(a) || opts.includes(b)))) return
        ctx.beginPath(); path({ type: 'LineString', coordinates: [ISLANDS[a].at, ISLANDS[b].at] })
        ctx.strokeStyle = link ? COLORS[st.players[o].captain] : '#EAF4F166'; ctx.lineWidth = link ? 3 : 1.2; ctx.setLineDash(link ? [] : [2, 6]); ctx.stroke(); ctx.setLineDash([])
      })
      const k = globe ? 1 : 0.62 + 0.25 * (c.zoom - 1)
      const taken: [number, number, number][] = []
      const names: (() => void)[] = []
      ISLANDS.map(i => i.id).sort((a, b) => Number(opts.includes(b)) - Number(opts.includes(a))).forEach(id => {
        const i = ISLANDS[id]; if (!seen(i.at)) return
        const q = p(i.at); if (!q) return
        const isle = st.islands[id], own = isle.owner === null ? null : st.players[isle.owner], kind = m.kind(id), home = own?.home === id, can = opts.includes(id)
        const z = k * (home ? 1.35 : 0.95)
        if (own) { const g = ctx.createRadialGradient(q[0], q[1] - 9 * z, 0, q[0], q[1] - 9 * z, 24 * z); g.addColorStop(0, '#FFE9A8CC'); g.addColorStop(1, '#FFE9A800'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q[0], q[1] - 9 * z, 24 * z, 0, 7); ctx.fill() }
        if (own && home) tower(ctx, q[0], q[1], z, Math.ceil(own.walls / CONFIG.walls * 3)); else lighthouse(ctx, q[0], q[1], z, !!own)
        if (own) mark(ctx, own.captain, q[0] + 9 * z, q[1] - 13 * z, 5 * z)
        if (kind === 'pearl') [-1, 1].forEach(v => { ctx.beginPath(); ctx.arc(q[0] + v * 8 * z, q[1] + 6 * z, 3 * z, 0, 7); ctx.fillStyle = '#F6EFE6'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#0B2F3A'; ctx.stroke() })
        if (kind === 'reef') { ctx.strokeStyle = '#FFB3A6'; ctx.lineWidth = 1.8 * z; ctx.beginPath(); ctx.moveTo(q[0] - 7 * z, q[1] - 8 * z); ctx.lineTo(q[0] - 11 * z, q[1] - 2 * z); ctx.lineTo(q[0] - 7 * z, q[1] - 2 * z); ctx.lineTo(q[0] - 11 * z, q[1] + 5 * z); ctx.stroke() }
        if (isle.fog) { ctx.fillStyle = '#DCE9E6AA'; [-7, 6].forEach((v, n) => { ctx.beginPath(); ctx.ellipse(q[0] + v * z + Math.sin(tm + n) * 2, q[1] + (n ? -1 : 4) * z, 11 * z, 4 * z, 0, 0, 7); ctx.fill() }) }
        if (can || (globe && (own || geoDistance(i.at, centre) < 0.75)) || (!globe && c.zoom > 1.5)) {
          ctx.font = `700 ${can ? 13 : 12}px Cairo, sans-serif`; ctx.textAlign = 'center'; ctx.direction = 'rtl'
          const y = q[1] + 20 * Math.max(z, 0.8), w = ctx.measureText(ar.islands[id]).width / 2
          if (taken.some(o => Math.abs(o[1] - y) < 14 && Math.abs(o[0] - q[0]) < o[2] + w)) return
          taken.push([q[0], y, w + 3]); names.push(() => { ctx.font = `700 ${can ? 13 : 12}px Cairo, sans-serif`; ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0A2730'; ctx.strokeText(ar.islands[id], q[0], y); ctx.fillStyle = can ? '#FFF3CF' : '#EAF4F1'; ctx.fillText(ar.islands[id], q[0], y) })
        }
      })
      names.forEach(f => f())
      st.players.forEach((pl, n) => {
        const h = ships[n], port = ISLANDS[pl.at].port
        if (h.to !== port) { h.from = geoInterpolate(h.from, h.to)(Math.min(1, h.t)) as Spot; h.to = port; h.t = calm ? 1 : 0 }
        h.t = Math.min(1, h.t + dt / 1.3)
        const w = h.t * h.t * (3 - 2 * h.t), at = (h.from === h.to ? h.to : geoInterpolate(h.from, h.to)(w)) as Spot
        if (!seen(at)) return
        const q = p(at)!; ctx.save(); ctx.translate(q[0], q[1] + Math.sin(tm * 2 + n) * 1.5); const z = globe ? 0.95 : k * 0.9; ctx.scale(z, z); ship(ctx, pl.captain, st.players.filter(o => o.at === pl.at && o.id < pl.id).length * 14, pl.look); ctx.restore()
      })
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); size.disconnect() }
  }, [m])

  // Drag to turn, pinch or wheel to zoom, tap to choose.
  useEffect(() => {
    const el = cv.current!; if (fixed) return
    const pts = new Map<number, Spot>(); let moved = 0, gap = 0
    const spread = () => { const [a, b] = [...pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) }
    const zoom = (f: number) => { const c = cam.current; c.zoomTo = Math.max(1, Math.min(4, c.zoomTo * f)) }
    const down = (e: PointerEvent) => { el.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; else { gap = spread(); moved = 99 } }
    const move = (e: PointerEvent) => {
      const was = pts.get(e.pointerId); if (!was) return
      const sx = e.clientX - was[0], sy = e.clientY - was[1], [dx, dy] = live.current.turned ? [sy, -sx] : [sx, sy]; pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy)
      if (pts.size === 2) { const g = spread(); if (gap) zoom(g / gap); gap = g; return }
      if (moved < 8) return
      const c = cam.current, f = 57 / (proj.current?.scale() ?? 200); c.held = true
      c.at = [((c.at[0] - dx * f + 540) % 360) - 180, Math.max(-60, Math.min(70, c.at[1] + dy * f))]; if (live.current.view === 'flat') c.at[0] = Math.max(-170, Math.min(175, c.at[0])); c.to = c.at
    }
    const up = (e: PointerEvent) => {
      if (!pts.delete(e.pointerId) || moved >= 8 || e.type === 'pointercancel') return
      const r = el.getBoundingClientRect(), [x, y] = live.current.turned ? [e.clientY - r.top, r.right - e.clientX] : [e.clientX - r.left, e.clientY - r.top], p = proj.current, o = live.current; if (!p || !o.options.length) return
      const at = p.invert?.([x, y]) as Spot | null
      let id = at ? o.options.find(i => geoContains(LAND[i].shape, at)) : undefined
      if (id === undefined) { const by = o.options.map(i => { const q = p(ISLANDS[i].at); return { i, d: q && (o.view === 'flat' || geoDistance(ISLANDS[i].at, cam.current.at) < 1.42) ? Math.hypot(q[0] - x, q[1] - y) : 999 } }).sort((a, b) => a.d - b.d)[0]; if (by.d < 34) id = by.i }
      if (id !== undefined) o.onPick(id)
    }
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 0.87) }
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('wheel', wheel, { passive: false })
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('wheel', wheel) }
  }, [fixed])

  const step = (f: number) => { cam.current.zoomTo = Math.max(1, Math.min(4, cam.current.zoomTo * f)); redraw(n => n + 1) }
  return <div className="world" ref={box}><canvas ref={cv} role="img" aria-label={s.players.map(p => `${p.name}: ${m.owned(p.id).map(i => ar.islands[i]).join('، ')}`).join('. ')} />
    {setView && <div className="maptools"><button aria-pressed={view === 'globe'} onClick={() => setView('globe')}>{t('globe')}</button><button aria-pressed={view === 'flat'} onClick={() => setView('flat')}>{t('flat')}</button><button aria-label={t('zoomIn')} onClick={() => step(1.4)}><Icon d="M12 5v14M5 12h14" /></button><button aria-label={t('zoomOut')} onClick={() => step(0.7)}><Icon d="M5 12h14" /></button></div>}
  </div>
}
