import { CONFIG } from './config'
import { ISLANDS, NEXT } from './map'
import type { Category, Kind, MatchState } from './types'

/** Everything a screen can read from a match. A guest phone has only this part. */
export class Board {
  constructor(public state: MatchState, public homes: number[]) {}
  owned(p: number) { return this.state.islands.flatMap((s, id) => (s.owner === p ? [id] : [])) }
  /** A home is a home only while its own captain holds it. */
  kind(id: number): Kind { const o = this.state.islands[id].owner; return o !== null && this.homes[o] === id ? 'home' : ISLANDS[id].kind }
  lights(id: number) { return CONFIG.points[this.kind(id)] }
  chain(p: number): number[] {
    const mine = new Set(this.owned(p)); let best: number[] = []
    while (mine.size) {
      const start = [...mine][0], group = [start]; mine.delete(start)
      for (let i = 0; i < group.length; i++) for (const n of NEXT[group[i]]) if (mine.delete(n)) group.push(n)
      if (group.length > best.length) best = group
    }
    return best
  }
  parts(p: number) {
    const pl = this.state.players[p]
    return { lands: this.owned(p).reduce((n, id) => n + this.lights(id), 0), chain: this.chain(p).length * CONFIG.points.chain, oil: pl.oil * CONFIG.points.oil, bonus: pl.bonus }
  }
  score(p: number) { const s = this.parts(p); return s.lands + s.chain + s.oil + s.bonus }
  ranking() {
    return this.state.players.map(p => p.id).sort((a, b) => {
      const A = this.state.players[a], B = this.state.players[b]
      return this.score(b) - this.score(a) || B.correct - A.correct || A.ms / Math.max(1, A.asked) - B.ms / Math.max(1, B.asked)
    })
  }
  /** A person who ran low may buy a little oil during the war. */
  canRefill(p: number) { const x = this.state.players[p]; return !x.bot && !x.out && this.state.stage === 'war' && this.state.phase.k !== 'end' && (x.buys ?? 0) < CONFIG.buyMax && x.oil < CONFIG.maxOil }
  best(p: number): Category | null {
    const all = Object.entries(this.state.players[p].byCat) as [Category, [number, number]][]
    const top = all.filter(([, v]) => v[0] > 0).sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1] || b[1][0] - a[1][0])[0]
    return top ? top[0] : null
  }
}
