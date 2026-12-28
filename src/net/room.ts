import { MOST } from '../engine/map'
import { Board } from '../engine/board'
import { bot } from '../engine/bots'
import { CONFIG } from '../engine/config'
import { Match } from '../engine/match'
import type { Rng } from '../engine/rng'
import { CATEGORIES } from '../engine/types'
import type { Agent, AskContext, Bank, Clock, Helper, Level, MatchState } from '../engine/types'
import { HARD, applyRules, live, mask, normalize, quickRules, type Hard, type Rule } from '../live'
import { clean, type Line } from '../ui/text'
import { Human, type Req } from '../ui/human'
import type { Link } from './link'
import { botLook, emoteOf, tidy } from '../shop'
import { safePic } from '../ui/pic'

export const VERSION = 8
export interface Who { name: string; captain: number; look?: string; level?: number; pic?: string }
export interface SeatInfo extends Who { on: boolean; bet?: boolean; again?: boolean }
/** Oil the players put on this match: the best of these seats takes all of it. */
export interface Pot { stake: number; seats: number[] }
interface Ask { n: number; k: Req['k']; a?: number; b?: number; can?: Record<Helper, boolean> }
type ToGuest =
  | { t: 'lobby'; seats: SeatInfo[]; you: number; size: number; stake: number; off: string[]; hard: Hard; quick?: boolean }
  | { t: 'pics'; pics: Record<number, string> }
  | { t: 'state'; match: number; s: MatchState; homes: number[]; you: number; age: number; pot: Pot | null; rules: Record<Rule, number>; ask: Ask | null; ready: boolean }
  | { t: 'chat'; lines: Line[] } | { t: 'no'; why: 'full' | 'started' | 'old' } | { t: 'bye' }
const isObj = (o: unknown): o is Record<string, unknown> => typeof o === 'object' && o !== null
const int = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi

/** The seat of a friend on another phone. If the line drops, a bot plays until he is back. */
class Remote implements Agent {
  link: Link | null = null
  private n = 0
  private wait: { ask: Ask; ctx?: AskContext; check: (v: unknown) => unknown; done: (v: never) => void; auto: () => Promise<unknown> } | null = null
  constructor(private auto: Agent, private push: () => void) {}
  private ask<T>(k: Req['k'], check: (v: unknown) => T | undefined, auto: () => Promise<T>, ctx?: AskContext, ab?: [number, number]): Promise<T> {
    if (!this.link) return auto()
    return new Promise<T>(done => { this.wait = { ask: { n: ++this.n, k, a: ab?.[0], b: ab?.[1] }, ctx, check, done, auto }; this.push() })
  }
  claim: Agent['claim'] = (s, o) => this.ask('claim', v => (o.includes(v as number) ? (v as number) : undefined), () => this.auto.claim(s, o))
  answer: Agent['answer'] = (q, c, f) => this.ask('answer', v => (int(v, 0, q.options.length - 1) ? v : undefined), () => this.auto.answer(q, c, f), c)
  estimate: Agent['estimate'] = (q, c, f) => this.ask('estimate', v => (int(v, 0, 99999999) ? v : undefined), () => this.auto.estimate(q, c, f), c)
  pickTarget: Agent['pickTarget'] = (s, o) => this.ask('target', v => (v === null ? null : isObj(v) && o.includes(v.island as number) && int(v.stake, 1, 3) ? { island: v.island as number, stake: v.stake } : undefined), () => this.auto.pickTarget(s, o))
  guess: Agent['guess'] = (s, a, b) => this.ask('guess', v => (v === a || v === b ? (v as number) : undefined), () => this.auto.guess(s, a, b), undefined, [a, b])
  cancel() { this.wait = null }
  take(n: unknown, v: unknown) { const w = this.wait; if (!w || w.ask.n !== n) return; const ok = w.check(v); if (ok === undefined) return; this.wait = null; w.done(ok as never); this.push() }
  use(h: unknown) { if (h === 'spyglass' || h === 'hourglass') this.wait?.ctx?.use(h) }
  drop() { this.link = null; const w = this.wait; this.wait = null; if (w) void w.auto().then(v => w.done(v as never)) }
  view(): Ask | null { const w = this.wait; return w && { ...w.ask, can: w.ctx && { spyglass: w.ctx.can('spyglass'), hourglass: w.ctx.can('hourglass') } } }
}
interface Friend extends Who { key: string; link: Link | null; seat: Remote; bet: boolean; again: boolean; said: number; budget: number; since: number }

const ALL = Array.from({ length: MOST }, (_, i) => i)
/** Runs the room on the phone that opened it. */
export class HostRoom {
  readonly me = 0
  board: Match | null = null
  human: Human
  lines: Line[] = []
  size = 3
  level: Level = 'medium'
  stake = 0
  bet = false
  pot: Pot | null = null
  /** Topics the host switched off for this room. */
  off: string[] = []
  setOff(off: string[]) { this.off = off; this.lobby() }
  hard: Hard = 'easy'
  setHard(h: Hard) { this.hard = h; this.lobby() }
  /** A short match for this room. */
  quick = false
  setQuick(q: boolean) { this.quick = q; this.lobby() }
  private friends: Friend[] = []
  private ready = new Set<number>()
  private phase: unknown = null
  private no = 0
  private rules = live().rules
  private count = 0
  private said = 0
  private queued = false
  constructor(private who: Who, private bank: () => Bank, private rng: Rng, private clock: Clock, private draw: () => void) { this.human = new Human(() => this.sync()) }

  get seats(): SeatInfo[] { return [{ ...this.who, pic: undefined, on: true, bet: this.bet }, ...this.friends.map(f => ({ name: f.name, captain: f.captain, look: f.look, level: f.level, on: !!f.link, bet: f.bet, again: f.again }))] }
  get round() { return this.no }
  /** Photos by captain. They travel once, not with every move. */
  get pics(): Record<number, string> { return Object.fromEntries([this.who, ...this.friends].flatMap(w => (w.pic ? [[w.captain, w.pic]] : []))) }
  private album() { const pics = this.pics; this.friends.forEach(f => f.link?.send({ t: 'pics', pics } satisfies ToGuest)) }
  /** A new amount needs a new yes from everybody. */
  setStake(n: number) { this.stake = n; this.bet = false; this.friends.forEach(f => { f.bet = false }); this.lobby() }
  join(on: boolean) { if (!this.playing) { this.bet = on && this.stake > 0; this.lobby() } }
  get playing() { return !!this.board && this.board.state.phase.k !== 'end' }
  get req() { return this.human.req }
  get waiting() { return this.ready.has(0) }
  setSize(n: number) { this.size = Math.max(2, Math.min(live().rules.maxPlayers, n), this.friends.length + 1); this.lobby() }

  accept(link: Link) {
    let f: Friend | null = null
    link.onClose = () => { if (!f || f.link !== link) return; f.link = null; f.seat.drop(); if (!this.board) this.friends = this.friends.filter(x => x !== f); this.lobby(); this.sync() }
    link.onData = raw => {
      if (!isObj(raw)) return
      if (!f) { if (raw.t === 'hello') f = this.hello(link, raw); return }
      if (f.link !== link) return
      // A phone sends a few messages a second at most: drop anything beyond that.
      const now = Date.now(); if (now - f.since > 1000) { f.since = now; f.budget = 15 } if (--f.budget < 0) return
      if (raw.t === 'act') f.seat.take(raw.n, raw.v)
      else if (raw.t === 'use') f.seat.use(raw.h)
      else if (raw.t === 'bet') { if (!this.playing) { f.bet = raw.on === true && this.stake > 0; this.lobby() } }
      else if (raw.t === 'again') { if (this.board && !this.playing && !f.again) { f.again = true; this.lobby() } }
      else if (raw.t === 'oil') this.board?.refill(this.friends.indexOf(f) + 1)
      else if (raw.t === 'skip') this.skip(this.friends.indexOf(f) + 1)
      else if (raw.t === 'say' && typeof raw.text === 'string' && now - f.said > 900) { f.said = now; this.say(this.friends.indexOf(f) + 1, raw.text) }
    }
  }
  private hello(link: Link, h: Record<string, unknown>): Friend | null {
    const refuse = (why: 'full' | 'started' | 'old') => { link.send({ t: 'no', why } satisfies ToGuest); setTimeout(() => link.close(), 500); return null }
    if (h.v !== VERSION) return refuse('old')
    if (typeof h.key !== 'string' || h.key.length < 16 || h.key.length > 64) return null
    const back = this.friends.find(f => f.key === h.key)
    if (back) { const old = back.link; back.link = back.seat.link = link; link.send({ t: 'pics', pics: this.pics } satisfies ToGuest); if (old && old !== link) old.close(); this.lobby(); this.tell(back); link.send({ t: 'chat', lines: this.lines } satisfies ToGuest); return back }
    if (this.playing) return refuse('started')
    if (this.friends.length >= live().rules.maxPlayers - 1) return refuse('full')
    const used = this.seats.map(s => s.captain), names = this.seats.map(s => s.name)
    const want = int(h.captain, 0, MOST - 1) ? h.captain : 0, captain = used.includes(want) ? ALL.find(c => !used.includes(c))! : want
    let name = clean(typeof h.name === 'string' ? h.name : '').slice(0, 14) || `#${this.friends.length + 2}`
    if (names.includes(name)) name = `${name.slice(0, 12)} ${this.friends.length + 2}`
    const seat = new Remote(bot('medium', this.rng, this.clock), () => this.sync()); seat.link = link
    const f: Friend = { key: h.key, name, captain, look: tidy(h.look), level: int(h.level, 1, 100) ? h.level : undefined, pic: safePic(h.pic), link, seat, bet: false, again: false, said: 0, budget: 15, since: 0 }
    this.friends.push(f); this.album(); this.size = Math.max(this.size, this.friends.length + 1); this.lobby(); link.send({ t: 'chat', lines: this.lines } satisfies ToGuest)
    return f
  }
  private lobby() { this.friends.forEach((f, i) => f.link?.send({ t: 'lobby', seats: this.seats, you: i + 1, size: this.size, stake: this.stake, off: this.off, hard: this.hard, quick: this.quick } satisfies ToGuest)); this.draw() }

  start(names: string[], seen: string[] = []): Promise<boolean> {
    this.rules = this.quick ? quickRules() : live().rules; applyRules(this.rules); this.board?.stop(); this.friends = this.friends.filter(f => f.link); this.ready.clear(); this.no++
    const seats = this.seats.map((s, i) => (s.bet ? i : -1)).filter(i => i >= 0); this.pot = this.stake > 0 && seats.length > 1 ? { stake: this.stake, seats } : null
    this.bet = false; this.friends.forEach(f => { f.bet = f.again = false })
    const taken = this.seats.map(s => s.captain), spare = ALL.filter(c => !taken.includes(c)).slice(0, Math.max(0, this.size - taken.length))
    const m: Match = new Match([{ ...this.who, bot: false, agent: this.human }, ...this.friends.map(f => ({ name: f.name, captain: f.captain, look: f.look, level: f.level, bot: false, agent: f.seat })), ...spare.map(c => ({ name: names[c], captain: c, look: botLook(this.rng), bot: true, agent: bot(this.level, this.rng, this.clock) }))],
      this.bank(), this.rng, this.clock, () => { if (this.board === m) this.sync() }, CONFIG, seen)
    this.board = m; this.lobby()
    return m.run()
  }
  private tell(f: Friend) {
    const m = this.board; if (!m || !f.link) return
    const you = this.friends.indexOf(f) + 1, s = m.state, ph = s.phase, best = [...s.moments].filter(x => x.island !== null).sort((a, b) => b.swing - a.swing).slice(0, 1)
    f.link.send({ t: 'state', match: this.no, s: { ...s, moments: ph.k === 'end' ? best : [] }, homes: m.homes, pot: this.pot, rules: this.rules, you, age: 'start' in ph ? Math.round(this.clock.now() - ph.start) : 0, ask: f.seat.view(), ready: this.ready.has(you) } satisfies ToGuest)
  }
  /** Sends the table to every phone, at most once per turn of the event loop. */
  private sync() {
    if (this.board && this.board.state.phase !== this.phase) { this.phase = this.board.state.phase; this.ready.clear() }
    this.draw(); if (this.queued) return; this.queued = true
    queueMicrotask(() => { this.queued = false; this.friends.forEach(f => this.tell(f)) })
  }
  /** The next question comes early only when everybody has tapped "next". */
  skip(seat = 0) {
    if (!this.board) return
    this.ready.add(seat)
    if (this.friends.every((f, i) => !f.link || this.ready.has(i + 1)) && this.ready.has(0)) this.board.skip(); else this.sync()
  }
  refill() { this.board?.refill(0) }
  private say(from: number, raw: string) {
    const face = emoteOf(raw), text = face ? raw : mask(clean(raw)); if (!text || !live().features.chat || (!face && !live().features.freeText && !live().lists.phrases.includes(text))) return false
    this.lines = [...this.lines.slice(-39), { id: ++this.count, from, text }]
    this.friends.forEach(f => f.link?.send({ t: 'chat', lines: this.lines } satisfies ToGuest)); this.draw(); return true
  }
  send(text: string) { const now = Date.now(); if (now - this.said < 900) return false; this.said = now; return this.say(0, text) }
  close() { this.board?.stop(); this.friends.forEach(f => { f.link?.send({ t: 'bye' } satisfies ToGuest); const l = f.link; f.link = null; setTimeout(() => l?.close(), 300) }) }
}

export type GuestStatus = 'joining' | 'lobby' | 'playing' | 'lost' | 'full' | 'started' | 'old' | 'closed' | 'notfound' | 'blocked'
/** A friend's phone: it draws what the room sends and sends back taps. */
export class GuestRoom {
  board: Board | null = null
  req: Req | null = null
  lines: Line[] = []
  seats: SeatInfo[] = []
  size = 3
  me = 0
  stake = 0
  pot: Pot | null = null
  off: string[] = []
  hard: Hard = 'easy'
  quick = false
  pics: Record<number, string> = {}
  waiting = false
  /** True once the phone is inside the room's line, even if the host has not answered yet. */
  inside = false
  status: GuestStatus = 'joining'
  private link: Link | null = null
  private match = -1
  get round() { return this.match }
  private asked = -1
  private said = 0
  private over = false
  constructor(private who: Who, private key: string, private dial: () => Promise<Link>, private clock: Clock, private draw: () => void, private retryMs = 2000) { void this.connect(8) }

  private async connect(tries: number) {
    let why = '', slow = 0
    for (let i = 0; i < tries && !this.over; i++) {
      try {
        const l = await this.dial(); if (this.over) return l.close()
        this.link = l; this.inside = true; this.draw(); l.onData = d => this.data(d)
        l.onClose = () => { if (this.link !== l || this.over) return; this.link = null; this.req = null; this.status = 'lost'; this.draw(); void this.connect(25) }
        l.send({ t: 'hello', v: VERSION, key: this.key, ...this.who }); return
      } catch (e) { why = e instanceof Error ? e.message : ''; if (this.status === 'joining' && (why === 'timeout' && ++slow >= 2)) break; if (why === 'none') break }
      await new Promise(r => setTimeout(r, this.retryMs))
    }
    if (!this.over) { this.status = this.status === 'lost' ? 'closed' : why === 'none' ? 'notfound' : 'blocked'; this.draw() }
  }
  private data(raw: unknown) {
    if (!isObj(raw)) return
    const d = raw as unknown as ToGuest
    if (d.t === 'lobby') { this.seats = d.seats; this.me = d.you; this.size = d.size; this.stake = int(d.stake, 0, 100) ? d.stake : 0; this.off = Array.isArray(d.off) ? d.off.filter(c => (CATEGORIES as string[]).includes(c)) : []; this.hard = HARD.find(h => h === d.hard) ?? 'easy'; this.quick = d.quick === true; if (!this.board) this.status = 'lobby' }
    else if (d.t === 'pics') this.pics = Object.fromEntries(isObj(d.pics) ? Object.entries(d.pics).flatMap(([c, v]) => { const p = safePic(v); return /^[0-7]$/.test(c) && p ? [[c, p]] : [] }) : [])
    else if (d.t === 'chat') this.lines = d.lines
    else if (d.t === 'no') { this.status = d.why; this.over = true }
    else if (d.t === 'bye') { this.status = 'closed'; this.over = true; this.link?.close() }
    else if (d.t === 'state') {
      if ('start' in d.s.phase) d.s.phase.start = this.clock.now() - d.age
      if (!this.board || this.match !== d.match) { this.match = d.match; applyRules(normalize({ rules: d.rules }).rules); this.board = new Board(d.s, d.homes); this.asked = -1 } else this.board.state = d.s
      this.pot = d.pot; this.me = d.you; this.waiting = d.ready; this.status = 'playing'; this.question(d.ask)
    }
    this.draw()
  }
  private question(a: Ask | null) {
    if (!a || a.n <= this.asked) { this.req = null; return }
    const done = (v: unknown) => { this.asked = a.n; this.req = null; this.link?.send({ t: 'act', n: a.n, v }); this.draw() }
    const ctx: AskContext = { limit: () => 0, can: h => !!a.can?.[h], use: h => { this.link?.send({ t: 'use', h }); return true } }
    this.req = a.k === 'guess' ? { k: 'guess', a: a.a!, b: a.b!, done } : a.k === 'answer' || a.k === 'estimate' ? { k: a.k, ctx, done } : { k: a.k, done } as Req
  }
  refill() { this.link?.send({ t: 'oil' }) }
  join(on: boolean) { this.link?.send({ t: 'bet', on }) }
  /** Tells the room that this friend wants another match. */
  again() { this.link?.send({ t: 'again' }) }
  skip() { if (!this.waiting) { this.waiting = true; this.link?.send({ t: 'skip' }); this.draw() } }
  send(text: string) { const now = Date.now(); if (!clean(text) || now - this.said < 900) return false; this.said = now; this.link?.send({ t: 'say', text: clean(text) }); return true }
  close() { this.over = true; this.link?.close() }
}
