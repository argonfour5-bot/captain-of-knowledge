import { Board } from './board'
import { CONFIG, type Config } from './config'
import { HOMES, NEXT } from './map'
import { pick, shuffle, type Rng } from './rng'
import { type Agent, type AskContext, type AskedChoice, type AskedEstimate, type Bank, type Category, type Choice, type Clock, type Estimate, type Helper, type Phase, type Player, type Reply } from './types'

export interface Seat { name: string; captain: number; bot: boolean; look?: string; level?: number; agent: Agent }
class Stopped extends Error {}

/** Runs one match. It owns questions, time and score, so the same class can run on a server. */
export class Match extends Board {
  private agents: Agent[]
  private used = new Set<string>()
  private stopped = false
  private wake: (() => void) | null = null
  private gap: number[] = []
  private lastReplied = false
  private silent = new Set<number>()

  constructor(seats: Seat[], private bank: Bank, private rng: Rng, private clock: Clock, private changed: () => void = () => {}, private cfg: Config = CONFIG, seen: string[] = []) {
    const homes = shuffle(rng, HOMES[seats.length])
    super({
      stage: 'deal', night: 0, turn: null, phase: { k: 'idle' }, moments: [], last: null,
      islands: NEXT.map((_, id) => ({ owner: homes.includes(id) ? homes.indexOf(id) : null, fog: false })),
      players: seats.map((s, id): Player => ({ id, name: s.name, captain: s.captain, bot: s.bot, look: s.look, level: s.level, oil: cfg.startOil, bonus: 0, correct: 0, asked: 0, ms: 0, walls: cfg.walls, out: false, took: 0, held: 0, hit: 0, helpers: [], at: homes[id], home: homes[id], byCat: {} })),
    }, homes)
    this.agents = seats.map(s => s.agent)
    seen.forEach(id => this.used.add(id))
  }

  stop() { this.stopped = true; this.agents.forEach(a => a.cancel()); this.wake?.() }
  skip() { this.wake?.() }
  /** Question ids already used, oldest first, so the next match can avoid them. */
  usedIds() { return [...this.used] }

  async run(): Promise<boolean> {
    try {
      // 1. Everybody shoots at the same question until the whole world is shared out.
      await this.banner('deal')
      let order: number[] = []
      while (this.dark().length) { order = await this.askEstimate('tide', this.state.players.map(p => p.id), null); await this.share(order) }
      // 2. War: captains challenge each other for what they own. The first turn moves on every night.
      this.state.stage = 'war'
      for (let n = 0; n < this.cfg.nights; n++) {
        this.state.night = n
        await this.banner('challenge')
        for (let i = 0; i < order.length; i++) {
          const p = order[(i + n) % order.length], pl = this.state.players[p]
          if (pl.out) continue
          await this.challenge(p)
          if (this.state.players.filter(x => !x.out).length < 2) return this.finish()
        }
      }
      return this.finish()
    } catch (e) { if (e instanceof Stopped) return false; throw e }
  }

  private finish() { this.state.turn = null; this.set({ k: 'end' }); return true }
  private set(phase: Phase) { if (this.stopped) throw new Stopped(); this.state.phase = phase; this.changed() }
  private async pause(ms: number) {
    await Promise.race([this.clock.sleep(ms), new Promise<void>(r => { this.wake = r })])
    this.wake = null
    if (this.stopped) throw new Stopped()
  }
  private async banner(step: 'deal' | 'challenge') { this.state.turn = null; this.set({ k: 'banner', night: this.state.night, step }); await this.pause(this.cfg.pause.banner) }
  private async news(key: string, player: number, other: number | null, island: number | null, amount = 0) {
    this.mark(key, player, other, island)
    this.set({ k: 'news', key, player, other, island, amount }); await this.pause(this.cfg.pause.news)
  }
  /** Remember how much the lead moved, to name the turning point at the end. */
  private mark(key: string, player: number, other: number | null, island: number | null) {
    const now = this.state.players.map(p => this.score(p.id))
    const swing = this.gap.length ? Math.max(...now.map((v, i) => Math.abs(v - this.gap[i]))) : 0
    this.gap = now
    this.state.moments.push({ key, player, other, island, swing })
  }
  private oil(p: number, n: number) { const pl = this.state.players[p]; pl.oil = Math.max(0, Math.min(this.cfg.maxOil, pl.oil + n)) }

  /** Adds oil that the player has already paid for from his balance. */
  refill(p: number) { if (!this.canRefill(p)) return false; const x = this.state.players[p]; x.buys = (x.buys ?? 0) + 1; this.oil(p, this.cfg.buyOil); this.changed(); return true }

  private take<T extends Choice | Estimate>(list: T[], ok: (q: T) => boolean): T {
    const fresh = list.filter(q => !this.used.has(q.id))
    const pool = [fresh.filter(ok), fresh, list.filter(ok), list].find(l => l.length)!
    const q = pick(this.rng, pool); this.used.add(q.id); return q
  }
  private async within<T>(ms: () => number, work: Promise<T>): Promise<T | null> {
    const start = this.clock.now(); let done = false
    const got = work.then(v => { done = true; return v as T | null })
    const out = await Promise.race([got, (async () => {
      for (;;) { const left = start + ms() - this.clock.now(); if (left <= 0 || done || this.stopped) return null; await this.clock.sleep(left) }
    })()])
    if (this.stopped) throw new Stopped()
    return out
  }
  private helpers(p: number, allowed: Helper[], act: (h: Helper) => void, limit: () => number): AskContext {
    const pl = this.state.players[p]
    const can = (h: Helper) => allowed.includes(h) && !pl.helpers.includes(h) && pl.oil >= this.cfg.helperCost[h]
    return { limit, can, use: h => { if (!can(h)) return false; pl.helpers.push(h); this.oil(p, -this.cfg.helperCost[h]); act(h); this.changed(); return true } }
  }
  private tally(p: number, cat: Category, ok: boolean, ms: number) {
    const pl = this.state.players[p], c = pl.byCat[cat] ?? [0, 0]
    pl.asked++; pl.ms += ms; pl.byCat[cat] = [c[0] + (ok ? 1 : 0), c[1] + 1]
    if (ok) { pl.correct++; this.oil(p, this.cfg.oilPerCorrect) }
  }

  private async askEstimate(mode: 'tide' | 'tiebreak', players: number[], island: number | null): Promise<number[]> {
    const full = this.take(this.bank.est, () => true)
    const q: AskedEstimate = { type: 'est', id: full.id, cat: full.cat, diff: full.diff, text: full.text, unit: full.unit }
    const extra: Record<number, number> = {}
    const base = mode === 'tide' ? this.cfg.tideMs : this.cfg.tiebreakMs
    const start = this.clock.now()
    const ph: Extract<Phase, { k: 'est' }> = { k: 'est', mode, q, players, island, start, limit: base, done: [] }
    this.set(ph)
    const replies: Record<number, Reply> = {}
    await Promise.all(players.map(async p => {
      const limit = () => base + (extra[p] ?? 0)
      const ctx = this.helpers(p, ['hourglass'], () => { extra[p] = this.cfg.hourglassMs; ph.limit = limit() }, limit)
      const v = await this.within(limit, this.agents[p].estimate(q, ctx, full))
      replies[p] = { value: v !== null && Number.isFinite(v) ? v : null, ms: this.clock.now() - start }
      ph.done.push(p); this.changed()
    }))
    players.forEach(p => this.agents[p].cancel())
    const dist = (p: number) => (replies[p].value === null ? Infinity : Math.abs(replies[p].value! - full.answer))
    const order = [...players].sort((a, b) => (dist(a) === dist(b) ? replies[a].ms - replies[b].ms : dist(a) - dist(b)))
    this.silent = new Set(players.filter(p => replies[p].value === null))
    this.lastReplied = replies[order[0]].value !== null
    if (mode === 'tide') order.forEach((p, i) => { if (i === 0 && replies[p].value !== null) { this.oil(p, 1); this.state.players[p].hit++ } })
    this.set({ ...ph, q: { ...q, answer: full.answer, fact: full.fact }, replies, order })
    await this.pause(this.cfg.pause.reveal)
    return order
  }

  private async askChoice(players: number[], island: number, minDiff: number, stake: number, walls?: number) {
    // With an easy question bank the storm regions ask the hardest that there is.
    const top = this.bank.mcq.reduce((n, q) => Math.max(n, q.diff), 1), ok = (q: Choice) => q.diff >= Math.min(minDiff, top)
    let full!: Choice, order: string[] = []
    const make = (): AskedChoice => { full = this.take(this.bank.mcq, ok); order = shuffle(this.rng, [full.right, ...full.wrong]); return { type: 'mcq', id: full.id, cat: full.cat, diff: full.diff, text: full.text, options: order } }
    const extra: Record<number, number> = {}
    const ph: Extract<Phase, { k: 'mcq' }> = { k: 'mcq', q: make(), players, island, stake, walls, start: this.clock.now(), limit: this.cfg.answerMs, done: [], hidden: {}, guesses: {} }
    this.set(ph)
    const watchers = this.state.players.filter(p => !players.includes(p.id))
    watchers.forEach(w => { this.agents[w.id].guess(this.state, players[0], players[1]).then(g => { if (g !== null && !ph.replies && ph.done.length < players.length) { ph.guesses[w.id] = g; this.changed() } }) })
    const replies: Record<number, Reply> = {}
    await Promise.all(players.map(async p => {
      const limit = () => this.cfg.answerMs + (extra[p] ?? 0)
      const ctx = this.helpers(p, ['spyglass', 'hourglass'], h => {
        if (h === 'hourglass') { extra[p] = this.cfg.hourglassMs; ph.limit = limit() }
        else ph.hidden[p] = shuffle(this.rng, ph.q.options.flatMap((o, i) => (o === full.right ? [] : [i]))).slice(0, 2)
      }, limit)
      const v = await this.within(limit, this.agents[p].answer(ph.q, ctx, full))
      replies[p] = { value: v !== null && v >= 0 ? v : null, ms: this.clock.now() - ph.start }
      ph.done.push(p); this.changed()
    }))
    this.agents.forEach(a => a.cancel())
    const right = order.indexOf(full.right)
    players.forEach(p => this.tally(p, full.cat, replies[p].value === right, replies[p].ms))
    this.set({ ...ph, q: { ...ph.q, right, fact: full.fact }, replies })
    await this.pause(this.cfg.pause.reveal)
    return { ok: (p: number) => replies[p].value === right, guesses: ph.guesses }
  }

  private dark() { return this.state.islands.flatMap((s, id) => (s.owner === null ? [id] : [])) }
  claimOptions(p: number) {
    const dark = this.dark(), close = dark.filter(id => NEXT[id].some(n => this.state.islands[n].owner === p))
    return close.length ? close : dark
  }
  /** After a shot, captains pick free regions: the closer the arrow, the more they take. */
  private async share(order: number[]) {
    const plan = this.cfg.shares[order.length]
    for (const [rank, p] of order.entries()) {
      const count = !this.lastReplied ? 1 : this.silent.has(p) ? 0 : plan[rank]
      for (let left = count; left > 0; left--) {
        const options = this.claimOptions(p); if (!options.length) return
        this.state.turn = p; this.set({ k: 'claim', player: p, options, left })
        const got = await this.within(() => this.cfg.claimMs, this.agents[p].claim(this.state, options)); this.agents[p].cancel()
        const id = got !== null && options.includes(got) ? got : pick(this.rng, options)
        this.state.islands[id].owner = p; this.state.players[p].at = id; this.state.last = id
        this.mark('claimed', p, null, id); this.changed(); await this.pause(this.cfg.pause.claim)
      }
    }
    this.state.turn = null
  }

  /** A captain attacks what touches his land. In the last round every rival's home is open too, however far it is. */
  targets(p: number) {
    const last = this.state.night === this.cfg.nights - 1
    return this.state.islands.flatMap((s, id) => (s.owner !== null && s.owner !== p && ((last && this.kind(id) === 'home') || NEXT[id].some(n => this.state.islands[n].owner === p)) ? [id] : []))
  }
  private async challenge(p: number) {
    const pl = this.state.players[p], options = this.targets(p)
    this.state.turn = p
    if (!options.length || (pl.oil < 1 && !this.canRefill(p))) return this.news('noTarget', p, null, null)
    this.set({ k: 'target', player: p, options })
    const got = await this.within(() => this.cfg.targetMs, this.agents[p].pickTarget(this.state, options))
    this.agents[p].cancel()
    if (!got || pl.oil < 1 || !options.includes(got.island)) return this.news('rest', p, null, null)
    const island = got.island, s = this.state.islands[island], d = s.owner!
    const stake = Math.max(1, Math.min(this.cfg.maxStake, pl.oil, Math.floor(got.stake) || 1))
    pl.at = island; this.state.last = island; this.oil(p, -stake); this.changed()
    await this.pause(this.cfg.pause.sail)
    const kind = this.kind(island)
    if (kind === 'home') return this.siege(p, d, island, stake)
    const winner = await this.duel(p, d, island, kind === 'reef' ? this.cfg.reefMinDiff : 1, stake)
    if (winner === p) {
      this.oil(p, stake * 2)
      if (s.fog) this.oil(p, this.cfg.fogOil)
      s.owner = p; s.fog = false; pl.took++; return this.news('taken', p, d, island, stake)
    }
    if (winner === d) { this.oil(d, stake); this.state.players[d].held++; this.state.players[d].bonus += this.cfg.points.held; pl.at = pl.home; return this.news('held', d, p, island, stake) }
    this.oil(p, stake); pl.at = pl.home
    s.fog = true
    return this.news('drawn', p, d, island)
  }
  /** One question between two captains. The others guess who wins. */
  private async duel(p: number, d: number, island: number, minDiff: number, stake: number, walls?: number): Promise<number | null> {
    const res = await this.askChoice([p, d], island, minDiff, stake, walls)
    let winner: number | null = res.ok(p) ? p : res.ok(d) ? d : null
    if (res.ok(p) && res.ok(d)) winner = (await this.askEstimate('tiebreak', [p, d], island))[0]
    for (const [w, g] of Object.entries(res.guesses)) if (g === winner) this.oil(+w, this.cfg.oilForGuess)
    if (winner !== null && this.state.night === this.cfg.nights - 1) this.state.players[winner].bonus += this.cfg.points.lastNight
    return winner
  }
  /** Attack on a home: every question won breaks one part and brings the next question. Broken parts stay broken.
      When the last part falls, the attacker takes everything the other captain owned. */
  private async siege(p: number, d: number, island: number, stake: number) {
    const pl = this.state.players[p], foe = this.state.players[d]
    for (let hits = 0; ; hits++) {
      const winner = await this.duel(p, d, island, 1, stake, foe.walls)
      if (winner !== p) {
        pl.at = pl.home
        if (winner === d) { foe.held++; foe.bonus += this.cfg.points.held; if (!hits) this.oil(d, stake); return this.news(hits ? 'siegeHeld' : 'held', d, p, island, hits ? foe.walls : stake) }
        if (!hits) this.oil(p, stake)
        return this.news('homeDraw', p, d, island, foe.walls)
      }
      if (!hits) this.oil(p, stake * 2)
      foe.walls--; pl.bonus += this.cfg.points.homeHit
      if (foe.walls > 0) { await this.news('homeHit', p, d, island, foe.walls); continue }
      foe.out = true; pl.broke = (pl.broke ?? 0) + 1
      for (const x of this.state.islands) if (x.owner === d) { x.owner = p; x.fog = false; pl.took++ }
      return this.news('conquered', p, d, island)
    }
  }
}
