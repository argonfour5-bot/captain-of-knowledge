import { useEffect, useRef } from 'react'
import { geoCentroid, geoContains, geoDistance, geoGraticule10, geoInterpolate, geoNaturalEarth1, geoOrthographic, geoPath, type GeoProjection } from 'd3-geo'
import type { MultiPolygon } from 'geojson'
import raw from '../engine/world.json'
import { NEXT, ISLANDS, ROUTES } from '../engine/map'
import type { Board } from '../engine/board'
import { CONFIG } from '../engine/config'
import { ar, t } from '../i18n/ar'
import { COLORS, DEEP, Icon, signOf } from './art'
import { flagOf, lookOf } from '../shop'
import { flagPic, shipParts } from './shopart'
import { towerParts } from './towers'

type Spot = [number, number]
const LAND = raw as unknown as { shape: MultiPolygon; dots: Spot[] }[]
/** One fixed shape for every land, whether the world moves or not, so borders never change their form.
    Long straight edges get extra points here once, and the projection adds none of its own while turning. */
LAND.forEach(l => { l.shape = { ...l.shape, coordinates: l.shape.coordinates.map(poly => poly.map(ring => ring.flatMap((q, i) => {
  const next = ring[i + 1]; if (!next) return [q]
  const n = Math.ceil(geoDistance(q as Spot, next as Spot) / 0.035); if (n < 2) return [q]
  const go = geoInterpolate(q as Spot, next as Spot); return Array.from({ length: n }, (_, k) => (k ? go(k / n) : q))
}))) } })
const GRID = geoGraticule10(), SPHERE = { type: 'Sphere' } as const
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

const PATHS = new Map<string, Path2D>()
const shape = (d: string) => { let p = PATHS.get(d); if (!p) PATHS.set(d, p = new Path2D(d)); return p }
/** A home lighthouse: the captain's own shape, or the one he bought, with as many pieces as still stand. */
function tower(c: CanvasRenderingContext2D, x: number, y: number, k: number, s: number, look: string | undefined, part: number) {
  const tone = (v: string) => (v === 'C' ? COLORS[s] : v === 'D' ? DEEP[s] : v)
  c.save(); c.translate(x, y); c.scale(k, k); c.lineJoin = c.lineCap = 'round'
  for (const [d, fill, stroke, w] of towerParts(s, lookOf(look).tower, part)) { const p = shape(d); if (fill) { c.fillStyle = tone(fill); c.fill(p) } if (stroke) { c.strokeStyle = tone(stroke); c.lineWidth = w ?? 1; c.stroke(p) } }
  c.restore()
}
function mark(c: CanvasRenderingContext2D, s: number, x: number, y: number, r: number) {
  if (s > 3) { c.save(); c.translate(x, y); const p = shape(signOf(s, r)); c.fillStyle = COLORS[s]; c.fill(p); c.lineWidth = 1.6; c.strokeStyle = '#071A21'; c.stroke(p); c.restore(); return }
  c.beginPath()
  if (s === 0) c.arc(x, y, r, 0, 7); else if (s === 1) { c.moveTo(x, y - r * 1.1); c.lineTo(x + r * 1.1, y + r * 0.9); c.lineTo(x - r * 1.1, y + r * 0.9) } else if (s === 2) c.rect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8); else { c.moveTo(x, y - r * 1.2); c.lineTo(x + r * 1.1, y); c.lineTo(x, y + r * 1.2); c.lineTo(x - r * 1.1, y) }
  c.closePath(); c.fillStyle = COLORS[s]; c.fill(); c.lineWidth = 1.6; c.strokeStyle = '#071A21'; c.stroke()
}
function ship(c: CanvasRenderingContext2D, s: number, x: number, look?: string) {
  const l = lookOf(look), f = flagOf(l.flag), pic = f && flagPic(f), tone = (v: string) => (v === 'C' ? COLORS[s] : v === 'D' ? DEEP[s] : v)
  c.save(); c.translate(x, -3); c.scale(0.86, 0.86); c.lineJoin = 'round'
  for (const [d, fill, stroke, w] of shipParts(s, l.sail, !!f)) { const p = shape(d); if (fill) { c.fillStyle = tone(fill); c.fill(p) } if (stroke) { c.strokeStyle = tone(stroke); c.lineWidth = w ?? 1; c.stroke(p) } }
  if (pic) c.drawImage(pic, 1, -32, 16.5, 11)
  c.restore()
}

export type View = 'globe' | 'flat'
interface Cam { at: Spot; to: Spot; zoom: number; zoomTo: number; held: boolean; spin: Spot }
const FREE = '#48837F', FOGGY = '#7E9A9C', EDGE = '#0B2F3A'
const FONT = (n: number) => `700 ${n}px Cairo, sans-serif`
/** `pad` is the height of the panel that lies over the bottom of the map, so the world stays in the middle of what is seen. */
export function World({ m, options, chosen, onPick, view, setView, fixed, turned, me = 0, pad = 0 }: { m: Board; options: number[]; chosen: number | null; onPick: (id: number) => void; view: View; setView?: (v: View) => void; fixed?: boolean; turned?: boolean; me?: number; pad?: number }) {
  const box = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null)
  const live = useRef({ options, chosen, view, onPick, turned, pad }); live.current = { options, chosen, view, onPick, turned, pad }
  const cam = useRef<Cam>({ at: [...ISLANDS[m.state.players[me].home].at] as Spot, to: [...ISLANDS[m.state.players[me].home].at] as Spot, zoom: 1, zoomTo: 1, held: false, spin: [0, 0] })
  const proj = useRef<GeoProjection | null>(null)
  const s = m.state, focusKey = `${chosen}|${options.join()}|${s.last}|${s.turn}|${s.phase.k}|${view}`

  // Turn the world towards whatever matters now, close enough to read and to tap.
  useEffect(() => {
    const c = cam.current; c.held = false; c.spin = [0, 0]
    if (fixed) { c.to = [15, 12]; c.zoomTo = 1; return }
    if (chosen !== null) { c.to = ISLANDS[chosen].at; c.zoomTo = 1.5; return }
    if (options.length) {
      const flat = view === 'flat' ? 1.45 : 1, close = options.filter(o => NEXT[o].some(n => s.islands[n].owner === s.turn)), spots = (close.length ? close : options).map(o => ISLANDS[o].at), mid = geoCentroid({ type: 'MultiPoint', coordinates: spots }) as Spot, far = Math.max(...spots.map(x => geoDistance(x, mid)))
      if (far < 0.95) { c.to = mid; c.zoomTo = flat * Math.max(1, Math.min(1.8, 0.62 / Math.sin(Math.max(0.3, far)))) }
      else {
        // They lie all around the world: show the side with the most of them.
        const near = (x: Spot) => spots.filter(y => geoDistance(x, y) < 0.62), best = spots.map(near).sort((a, b) => b.length - a.length)[0]
        c.to = geoCentroid({ type: 'MultiPoint', coordinates: best }) as Spot; c.zoomTo = 1.15 * flat
      }
      return
    }
    if (s.turn !== null && s.last !== null) { c.to = ISLANDS[s.last].at; c.zoomTo = s.phase.k === 'news' ? 1.35 : 1.1 } else c.zoomTo = 1
  }, [focusKey])

  useEffect(() => {
    const el = cv.current!, ctx = el.getContext('2d')!, calm = still(), back = document.createElement('canvas'), bx = back.getContext('2d')!, names = document.createElement('canvas'), nx = names.getContext('2d')!
    let W = 0, H = 0, D = 1, raf = 0, last = 0, drawn = 0, key = '', low = pad
    const ships = m.state.players.map(p => ({ from: ISLANDS[p.at].port, to: ISLANDS[p.at].port, t: 1 }))
    const owners = m.state.islands.map(i => i.owner), flash = new Map<number, number>()
    const size = new ResizeObserver(() => { if (!box.current) return; W = box.current.clientWidth; H = box.current.clientHeight; D = Math.min(2, devicePixelRatio || 1); for (const c of [el, back, names]) { c.width = W * D; c.height = H * D } ctx.setTransform(D, 0, 0, D, 0, 0); bx.setTransform(D, 0, 0, D, 0, 0); nx.setTransform(D, 0, 0, D, 0, 0); key = '' })
    size.observe(box.current!)

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame); if (!W || !H) return
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      const { options: opts, chosen: sel, view: mode, pad: want } = live.current, st = m.state, c = cam.current, globe = mode === 'globe', tm = calm ? 0 : now / 1000
      const e = calm ? 1 : 1 - Math.exp(-dt * 5)
      if (!c.held) { const dx = ((c.to[0] - c.at[0] + 540) % 360) - 180; c.at = [c.at[0] + dx * e, c.at[1] + (c.to[1] - c.at[1]) * e]; if (Math.abs(dx) + Math.abs(c.to[1] - c.at[1]) < 0.06) c.at = [...c.to] }
      else if (Math.abs(c.spin[0]) + Math.abs(c.spin[1]) > 0.5) { c.at = [((c.at[0] + c.spin[0] * dt + 540) % 360) - 180, Math.max(-60, Math.min(70, c.at[1] + c.spin[1] * dt))]; const f = Math.exp(-dt * 4); c.spin = [c.spin[0] * f, c.spin[1] * f]; if (!globe) c.at[0] = Math.max(-170, Math.min(175, c.at[0])) }
      c.zoom += (c.zoomTo - c.zoom) * e; if (Math.abs(c.zoomTo - c.zoom) < 0.002) c.zoom = c.zoomTo
      low += ((fixed ? 0 : want) - low) * e; if (Math.abs(want - low) < 0.5) low = fixed ? 0 : want
      st.islands.forEach((i, id) => { if (i.owner !== owners[id]) { owners[id] = i.owner; if (!calm) flash.set(id, now) } })

      // The world itself is drawn again only when it moved or changed. In between only the small things on top move.
      const sig = `${mode}|${c.at[0].toFixed(3)},${c.at[1].toFixed(3)}|${c.zoom.toFixed(4)}|${low.toFixed(1)}|${sel}|${opts.join()}|${st.islands.map(i => `${i.owner}${i.fog ? 'f' : ''}`).join('')}|${st.players.map(p => p.walls).join('')}`
      const moved = sig !== key; if (!moved && now - drawn < 38) return
      drawn = now
      const free = H - low, Y = free / 2, p = globe ? geoOrthographic() : geoNaturalEarth1()
      const R = (globe ? Math.min((H - 80) / 2 - 6, W * 0.66) : fixed ? Math.min(W / 5.5, H / 2.9) : Math.max(W / 5.5, (H - 80) / 2.95)) * c.zoom
      p.scale(R).translate([W / 2, Y]).precision(0)
      if (globe) p.rotate([-c.at[0], -Math.max(-55, Math.min(55, c.at[1]))]).clipAngle(90)
      else {
        // On the flat map we slide instead of turning, and stop at the edges.
        const q = p([c.at[0], c.at[1]])!, mx = Math.max(0, R * 2.75 - W / 2), my = Math.max(0, R * 1.42 - free / 2) + (fixed ? 0 : free * 0.12)
        p.translate([W / 2 + Math.max(-mx, Math.min(mx, W / 2 - q[0])), Y + Math.max(-my, Math.min(my, Y - q[1]))])
      }
      proj.current = p
      const centre: Spot = [c.at[0], Math.max(-55, Math.min(55, c.at[1]))], seen = (q: Spot) => !globe || geoDistance(q, centre) < 1.42
      const k = globe ? Math.min(1.35, 0.95 + 0.25 * (c.zoom - 1)) : fixed ? 0.6 : Math.min(1.25, 0.85 + 0.3 * (c.zoom - 1))
      if (moved) { key = sig; world(bx, p, R, Y, globe, st, opts, sel, seen, k, centre, c.zoom) }
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, el.width, el.height); ctx.drawImage(back, 0, 0); ctx.restore()

      const path = geoPath(p, ctx)
      // Lands that can be chosen breathe.
      if (opts.length) { ctx.beginPath(); opts.forEach(o => { if (o !== sel) path(LAND[o].shape) }); ctx.globalAlpha = calm ? 0.2 : 0.16 + 0.16 * Math.sin(tm * 4.5); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.globalAlpha = 1 }
      // A land that changed hands flashes, and a ring runs out from it.
      flash.forEach((at, id) => {
        const a = (now - at) / 1100; if (a >= 1) { flash.delete(id); return }
        ctx.beginPath(); path(LAND[id].shape); ctx.globalAlpha = (1 - a) * 0.8; ctx.fillStyle = '#FFF3CF'; ctx.fill()
        const q = seen(ISLANDS[id].at) && p(ISLANDS[id].at); if (q) { ctx.beginPath(); ctx.arc(q[0], q[1], 12 + a * 60, 0, 7); ctx.lineWidth = 4 * (1 - a); ctx.strokeStyle = '#FFE45C'; ctx.stroke() }
        ctx.globalAlpha = 1
      })
      st.players.forEach((pl, n) => {
        const h = ships[n], port = ISLANDS[pl.at].port
        if (h.to !== port) { h.from = geoInterpolate(h.from, h.to)(Math.min(1, h.t)) as Spot; h.to = port; h.t = calm ? 1 : 0 }
        h.t = Math.min(1, h.t + dt / 1.2); if (pl.out) return
        const w = h.t * h.t * (3 - 2 * h.t), at = (h.from === h.to ? h.to : geoInterpolate(h.from, h.to)(w)) as Spot
        if (!seen(at)) return
        const q = p(at)!; ctx.save(); ctx.translate(q[0], q[1] + Math.sin(tm * 2 + n) * 1.5); ctx.scale(k * 1.05, k * 1.05); ship(ctx, pl.captain, st.players.filter(o => o.at === pl.at && o.id < pl.id).length * 14, pl.look); ctx.restore()
      })
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(names, 0, 0); ctx.restore()
    }

    const world = (g: CanvasRenderingContext2D, p: GeoProjection, R: number, Y: number, globe: boolean, st: Board['state'], opts: number[], sel: number | null, seen: (q: Spot) => boolean, k: number, centre: Spot, zoom: number) => {
      const path = geoPath(p, g); g.clearRect(0, 0, W, H); g.lineJoin = 'round'
      if (globe) { const halo = g.createRadialGradient(W / 2, Y, R * 0.97, W / 2, Y, R * 1.09); halo.addColorStop(0, '#8FE3E866'); halo.addColorStop(1, '#8FE3E800'); g.fillStyle = halo; g.beginPath(); g.arc(W / 2, Y, R * 1.09, 0, 7); g.fill() }
      const sea = g.createRadialGradient(W / 2 - R * 0.3, Y - R * 0.4, R * 0.1, W / 2, Y, globe ? R : R * 2.6); sea.addColorStop(0, '#1D6A7E'); sea.addColorStop(1, '#0D3B4A')
      p.precision(0.7); g.beginPath(); path(SPHERE); g.fillStyle = sea; g.fill()
      g.beginPath(); path(GRID); g.strokeStyle = '#EAF4F10D'; g.lineWidth = 1; g.stroke(); p.precision(0)
      LAND.forEach((l, id) => {
        const isle = st.islands[id], own = isle.owner === null ? null : st.players[isle.owner], can = opts.includes(id)
        g.beginPath(); path(l.shape); g.fillStyle = own ? COLORS[own.captain] : isle.fog ? FOGGY : FREE; g.fill()
        // The home land does not look like the others: dark, with rays of its captain's colour and a double border.
        const base = own?.home === id && m.kind(id) === 'home'
        if (base) { const q = p(ISLANDS[id].at); g.fillStyle = DEEP[own.captain]; g.fill(); if (q && seen(ISLANDS[id].at)) { g.save(); g.clip(); g.fillStyle = COLORS[own.captain]; g.globalAlpha = 0.6; const far = R * 0.8; g.beginPath(); for (let n = 0; n < 12; n++) { const a = n * Math.PI / 6; g.moveTo(q[0], q[1]); g.lineTo(q[0] + Math.cos(a) * far, q[1] + Math.sin(a) * far); g.lineTo(q[0] + Math.cos(a + 0.26) * far, q[1] + Math.sin(a + 0.26) * far); g.closePath() } g.fill(); g.restore(); g.beginPath(); path(l.shape) } }
        // While choosing, everything that cannot be chosen steps back.
        if (opts.length && !can) { g.fillStyle = base ? '#0B2F3A55' : '#0B2F3A99'; g.fill() }
        g.strokeStyle = EDGE; g.lineWidth = own ? 1.6 : 1.2; g.stroke()
      })
      st.players.forEach(o => { if (o.out || m.kind(o.home) !== 'home') return; g.beginPath(); path(LAND[o.home].shape); g.strokeStyle = '#FFF3CF'; g.lineWidth = 5; g.stroke(); g.strokeStyle = COLORS[o.captain]; g.lineWidth = 2.2; g.stroke() })
      opts.forEach(id => { g.beginPath(); path(LAND[id].shape); g.strokeStyle = id === sel ? '#FFE45C' : '#FFFFFF'; g.lineWidth = id === sel ? 5 : 3; g.stroke() })
      p.precision(0.7)
      ROUTES.forEach(([a, b]) => {
        const o = st.islands[a].owner; if (o === null || o !== st.islands[b].owner || opts.length) return
        g.beginPath(); path({ type: 'LineString', coordinates: [ISLANDS[a].at, ISLANDS[b].at] }); g.strokeStyle = `${DEEP[st.players[o].captain]}AA`; g.lineWidth = 2.5; g.setLineDash([2, 5]); g.lineCap = 'round'; g.stroke(); g.setLineDash([]); g.lineCap = 'butt'
      })
      p.precision(0)
      const taken: [number, number, number, number][] = [], late: (() => void)[] = []
      const rank = (id: number) => (id === sel ? 0 : opts.includes(id) ? 1 : m.kind(id) === 'home' ? 2 : 3)
      ISLANDS.map(i => i.id).sort((a, b) => rank(a) - rank(b) || geoDistance(ISLANDS[a].at, centre) - geoDistance(ISLANDS[b].at, centre)).forEach(id => {
        const i = ISLANDS[id]; if (!seen(i.at)) return
        const q = p(i.at); if (!q || q[0] < -20 || q[0] > W + 20 || q[1] < -20 || q[1] > H + 20) return
        const isle = st.islands[id], own = isle.owner === null ? null : st.players[isle.owner], kind = m.kind(id), home = own?.home === id && kind === 'home', can = opts.includes(id), dim = opts.length > 0 && !can
        g.globalAlpha = dim && !home ? 0.35 : 1
        if (home) {
          const z = k * 1.75, glow = g.createRadialGradient(q[0], q[1] - 9 * z, 0, q[0], q[1] - 9 * z, 24 * z); glow.addColorStop(0, '#FFF6D6DD'); glow.addColorStop(1, '#FFF6D600'); g.fillStyle = glow; g.beginPath(); g.arc(q[0], q[1] - 9 * z, 24 * z, 0, 7); g.fill()
          tower(g, q[0], q[1], z, own!.captain, own!.look, Math.ceil(own!.walls / CONFIG.walls * 3)); mark(g, own!.captain, q[0] + 11 * z, q[1] - 16 * z, 5 * k)
        } else if (kind === 'pearl' || kind === 'reef') {
          const r = 10 * k; g.beginPath(); g.arc(q[0], q[1] - 2, r, 0, 7); g.fillStyle = kind === 'pearl' ? '#0B2F3A' : '#7A2618'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#FFF3CF'; g.stroke()
          if (kind === 'pearl') { g.beginPath(); g.arc(q[0], q[1] - 2, r * 0.5, 0, 7); g.fillStyle = '#F6EFE6'; g.fill(); g.beginPath(); g.arc(q[0] - r * 0.16, q[1] - 2 - r * 0.18, r * 0.14, 0, 7); g.fillStyle = '#fff'; g.fill() }
          else { g.beginPath(); [[1, -6], [-4, 1], [0, 1], [-1, 6], [4, -1], [0, -1]].forEach(([x, y]) => g.lineTo(q[0] + x * r / 9, q[1] - 2 + y * r / 9)); g.closePath(); g.fillStyle = '#FFE45C'; g.fill() }
          if (own) mark(g, own.captain, q[0] + r * 1.05, q[1] - r, 4 * k)
        } else if (own) mark(g, own.captain, q[0], q[1], 4.6 * k)
        if (isle.fog) { g.fillStyle = '#E6F0EECC'; [-7, 6].forEach((v, n) => { g.beginPath(); g.ellipse(q[0] + v * k, q[1] - (n ? 9 : 5) * k, 10 * k, 4 * k, 0, 0, 7); g.fill() }) }
        g.globalAlpha = 1
        if (fixed || (dim && !home) || !(can || home || zoom > 1.25 || !globe || geoDistance(i.at, centre) < 0.7)) return
        // Names: a bright label on what can be chosen, quiet letters on the rest.
        const f = can ? 14 : 12.5, more = can && kind !== 'normal' ? ` +${m.lights(id)}` : ''; g.font = FONT(f); g.textAlign = 'center'; g.direction = 'rtl'
        const w = g.measureText(ar.islands[id] + more).width / 2 + (can ? 9 : 2), h = can ? 24 : 15, y = q[1] + (home ? 27 : kind === 'normal' ? (can ? 4 : 18) : 24) * Math.max(0.9, k), x = globe ? q[0] : Math.max(w + 3, Math.min(W - w - 3, q[0]))
        if (taken.some(o => Math.abs(o[1] - y) < (o[3] + h) / 2 && Math.abs(o[0] - x) < o[2] + w)) return
        taken.push([x, y, w, h])
        late.push(() => {
          g.font = FONT(f); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'
          if (can) { g.beginPath(); g.roundRect(x - w, y - h / 2, w * 2, h, 12); g.fillStyle = id === sel ? '#FFE45C' : '#FFFFFF'; g.fill(); g.lineWidth = 2; g.strokeStyle = own ? DEEP[own.captain] : EDGE; g.stroke(); g.fillStyle = '#0A2730'; g.fillText(ar.islands[id] + more, x, y + 1) }
          else { g.lineWidth = 3.5; g.strokeStyle = '#0A2730'; g.strokeText(ar.islands[id], x, y); g.fillStyle = '#F4FAF8'; g.fillText(ar.islands[id], x, y) }
          g.textBaseline = 'alphabetic'
        })
      })
      // Names have a sheet of their own that lies over the ships.
      nx.clearRect(0, 0, W, H); g = nx; late.forEach(f => f())
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); size.disconnect() }
  }, [m])

  // Drag to turn, pinch or wheel to zoom, tap to choose.
  useEffect(() => {
    const el = cv.current!; if (fixed) return
    const pts = new Map<number, Spot>(); let moved = 0, gap = 0, was_ = 0
    const spread = () => { const [a, b] = [...pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) }
    const zoom = (f: number) => { const c = cam.current; c.zoomTo = Math.max(1, Math.min(4, c.zoomTo * f)) }
    const down = (e: PointerEvent) => { el.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); cam.current.spin = [0, 0]; was_ = performance.now(); if (pts.size === 1) moved = 0; else { gap = spread(); moved = 99 } }
    const move = (e: PointerEvent) => {
      const was = pts.get(e.pointerId); if (!was) return
      const sx = e.clientX - was[0], sy = e.clientY - was[1], [dx, dy] = live.current.turned ? [sy, -sx] : [sx, sy]; pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy)
      if (pts.size === 2) { const g = spread(); if (gap) zoom(g / gap); gap = g; return }
      if (moved < 8) return
      const c = cam.current, f = 57 / (proj.current?.scale() ?? 200); c.held = true
      c.at = [((c.at[0] - dx * f + 540) % 360) - 180, Math.max(-60, Math.min(70, c.at[1] + dy * f))]; if (live.current.view === 'flat') c.at[0] = Math.max(-170, Math.min(175, c.at[0])); c.to = c.at
      // Remember the speed of the finger, so the world keeps turning a little after it lets go.
      const t = performance.now(), dt = Math.max(8, t - was_) / 1000; was_ = t; c.spin = [c.spin[0] * 0.6 - dx * f / dt * 0.4, c.spin[1] * 0.6 + dy * f / dt * 0.4]
    }
    const up = (e: PointerEvent) => {
      if (performance.now() - was_ > 90 || pts.size > 1) cam.current.spin = [0, 0]
      if (!pts.delete(e.pointerId) || moved >= 8 || e.type === 'pointercancel') return
      const r = el.getBoundingClientRect(), [x, y] = live.current.turned ? [e.clientY - r.top, r.right - e.clientX] : [e.clientX - r.left, e.clientY - r.top], p = proj.current, o = live.current; if (!p || !o.options.length) return
      const at = p.invert?.([x, y]) as Spot | null
      let id = at ? o.options.find(i => geoContains(LAND[i].shape, at)) : undefined
      if (id === undefined) { const by = o.options.map(i => { const q = p(ISLANDS[i].at); return { i, d: q && (o.view === 'flat' || geoDistance(ISLANDS[i].at, cam.current.at) < 1.42) ? Math.hypot(q[0] - x, q[1] - y) : 999 } }).sort((a, b) => a.d - b.d)[0]; if (by.d < 40) id = by.i }
      if (id !== undefined) o.onPick(id)
    }
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 0.87) }
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('wheel', wheel, { passive: false })
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('wheel', wheel) }
  }, [fixed])

  const step = (f: number) => { cam.current.zoomTo = Math.max(1, Math.min(4, cam.current.zoomTo * f)) }
  return <div className="world" ref={box}><canvas ref={cv} role="img" aria-label={s.players.map(p => `${p.name}: ${m.owned(p.id).map(i => ar.islands[i]).join('، ')}`).join('. ')} />
    {setView && <div className="maptools"><button onClick={() => setView(view === 'flat' ? 'globe' : 'flat')}>{t(view === 'flat' ? 'globe' : 'flat')}</button><button aria-label={t('zoomIn')} onClick={() => step(1.4)}><Icon d="M12 5v14M5 12h14" /></button><button aria-label={t('zoomOut')} onClick={() => step(0.7)}><Icon d="M5 12h14" /></button></div>}
  </div>
}
