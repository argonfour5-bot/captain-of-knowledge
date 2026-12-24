// Builds src/engine/world.json: our own 33 game regions, merged from Natural Earth country shapes (public domain).
import { readFileSync, writeFileSync } from 'node:fs'
import { merge } from 'topojson-client'
import { geoBounds, geoContains } from 'd3-geo'
const topo = JSON.parse(readFileSync('node_modules/world-atlas/countries-110m.json'))
const G = topo.objects.countries.geometries
const R = [
  '124', '840', '484', '084 320 340 222 558 188 591 192 388 332 214 630 044 780', '170 862 218 328 740', '076', '604 068 600', '032 152 858 238', '304 352',
  '826 372', '250 276 056 528 442 756 040', '724 620', '380 705 191 070 688 499 008 807 300 100 642 348 Kosovo', '578 752 246 208', '616 203 703 804 112 440 428 233 498',
  '643', '792 268 051 031 196 N._Cyprus', '422 760 400 275 376 368', '682 887 512 784 634 414 048', '818 729 728', '504 012 788 434 478 732',
  '566 288 384 624 694 430 324 686 466 854 562 768 204 270', '180 178 266 226 140 120 024 894 148', '231 232 262 706 404 800 834 646 108 450 Somaliland', '710 516 072 716 508 426 748 454',
  '364 004 795 860 398 762 417', '356 586 050 524 064 144', '156 496 158', '392 408 410', '104 764 418 116 704 458', '360 608 096 626', '036', '554 598 242 548 090 540',
]
const used = new Set()
let seed = 7; const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647)
const out = R.map((line, i) => {
  const keys = line.split(' ').map(k => k.replace('_', ' '))
  const geo = G.filter(g => keys.includes(g.id) || (!g.id && keys.includes(g.properties.name)))
  geo.forEach(g => { if (used.has(g)) throw new Error('twice ' + g.properties.name); used.add(g) })
  const shape = merge(topo, geo)
  shape.coordinates = shape.coordinates.map(p => p.map(r => r.map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)])))
  const [[w, s], [e0, n]] = geoBounds(shape), e = e0 < w ? e0 + 360 : e0, dots = []
  for (let k = 0; k < 3000 && dots.length < 26; k++) { const x = w + rnd() * (e - w), q = [x > 180 ? x - 360 : x, s + rnd() * (n - s)]; if (geoContains(shape, q)) dots.push(q.map(v => +v.toFixed(1))) }
  return { shape, dots }
})
console.log('left out:', G.filter(g => !used.has(g)).map(g => g.properties.name).join(', '))
writeFileSync('src/engine/world.json', JSON.stringify(out))
