import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import { bot } from '../engine/bots'
import { CONFIG } from '../engine/config'
import type { Board } from '../engine/board'
import { Match } from '../engine/match'
import { cleanCode, newCode } from '../net/link'
import { GuestRoom, HostRoom } from '../net/room'
import { seeded } from '../engine/rng'
import type { Clock, Level } from '../engine/types'
import { ar, t, type Key } from '../i18n/ar'
import { Badge, COLORS, Captain, Drop, Harbor, Icon } from './art'
import type { Pot } from '../net/room'
import { Human, type Req } from './human'
import { BetBox, Gate, GuestLobby, HostLobby, type TableBet } from './Friends'
import { Question } from './Question'
import { World, type View } from './World'
import { ChatPanel, useChat, type Talk } from './Chat'
import { buzz, drums, play, refreshSea, say, setPlace, setSound, wake } from './sound'
import { Quiz } from './Quiz'
import { FlagQ } from './FlagQ'
import { quizRun, TEN } from '../quiz'
import { Hardness, Topics } from './Topics'
import { Dialog } from './Dialog'
import { Prize, type Win } from './Prize'
import { Quick, type Open } from './Daily'
import { drop, kept, readLink, streak, type Tally } from '../daily'
import { MAX_SUM, addMatch, reached } from '../goals'
import { Feats } from './Goals'
import { CallPals, Called, Flame, People, Setup, Tops } from './People'
import { NOBOX, type Box } from '../net/box'
import { Pics } from './pic'
import { Birthday } from './Present'
import { QUICK_RIVALS, applyRules, bank, live, quickRules, setLive, skipped, useLive, type Hard, type Live } from '../live'
import { APK_URL, HOME_URL, inApp, onBack } from './native'
import { Owner } from './Owner'
import { OwnerGate } from './OwnerGate'
import { Me, SignIn, Stake } from './Account'
import type { Ban, Change, Profile } from '../net/account'
import { Closed } from './Judge'
import { FIREBASE } from '../net/project'
import { Shop } from './Shop'
import { levelGift, levelOf } from '../levels'
import { Climb, Lv, Road, rankOf } from './Level'
import { Title } from './Account'
import { Emote, Party } from './shopart'
import { FREE, ITEMS, botLook, emoteOf, lookOf } from '../shop'

const clock: Clock = { now: () => performance.now(), sleep: ms => new Promise(r => setTimeout(r, ms)) }
/** Only for the private preview. In the real game the panel opens after the owner signs in, and the server checks him again. */
const OWNER_PREVIEW = import.meta.env.VITE_OWNER_PREVIEW === '1'
const saveLive = async (v: Live) => { try { localStorage.setItem('cok-live', JSON.stringify(v)) } catch { /* private mode */ } }
if (OWNER_PREVIEW) { try { setLive(JSON.parse(localStorage.getItem('cok-live') ?? '{}')) } catch { /* start fresh */ } }
/** The owner's published settings. One small public read, with no open line, so it costs almost nothing. */
const LIVE_COPY = 'cok-live-copy'
if (!OWNER_PREVIEW) { try { setLive(JSON.parse(localStorage.getItem(LIVE_COPY) ?? '{}')) } catch { /* use the defaults */ } }
let lastLive = ''
async function pullLive() {
  try {
    const r = await fetch(`${FIREBASE.databaseURL}/config/live.json`, { cache: 'no-store', credentials: 'omit' }); if (!r.ok) return
    const raw: unknown = await r.json(), s = typeof raw === 'string' ? raw : '{}'; if (s === lastLive) return
    setLive(JSON.parse(s)); lastLive = s; refreshSea(); localStorage.setItem(LIVE_COPY, s)
  } catch { /* offline: the last copy is used */ }
}
interface Save { name: string; captain: number; level: Level; rivals: number; games: number; wins: number; xp: number; muted: boolean; music: boolean; owner?: boolean; signed?: boolean; guest?: boolean; oil?: number; look?: string; pic?: string; off?: string[]; seen: string[]; taught: boolean; view: View; quiet: boolean; hard: Hard; tips: Record<string, number> }
const FRESH: Save = { name: '', captain: 0, level: 'easy', rivals: 2, games: 0, wins: 0, xp: 0, muted: false, music: true, seen: [], taught: false, view: 'globe', quiet: false, hard: 'easy', tips: {} }
const KEY = 'captain-of-knowledge'
readLink()
const load = (): Save => { try { return { ...FRESH, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return FRESH } }
const X = 'M6 6l12 12M18 6L6 18'

/** Tall or wide: follows the phone, and the button overrides it. On a phone held the other way the game turns itself. */
function useLayout() {
  const read = () => ({ w: innerWidth, h: innerHeight })
  const [size, setSize] = useState(read), [want, setWant] = useState<boolean | null>(null), was = useRef(innerWidth > innerHeight)
  useEffect(() => {
    const f = () => {
      if (document.activeElement instanceof HTMLInputElement && document.activeElement.type !== 'radio') return // the keyboard is open
      const s = read(), wide = s.w > s.h; if (wide !== was.current) { was.current = wide; setWant(null) } setSize(s)
    }
    const late = () => setTimeout(f, 250)
    addEventListener('resize', f); addEventListener('focusout', late); return () => { removeEventListener('resize', f); removeEventListener('focusout', late) }
  }, [])
  const wide = size.w > size.h, land = want ?? wide, turned = land !== wide && Math.min(size.w, size.h) < 600
  const w = turned ? size.h : size.w, h = turned ? size.w : size.h
  return { land, turned, w: land ? Math.min(w, 1400) : Math.min(w, 560), h, flip: () => setWant(!land) }
}
type Layout = ReturnType<typeof useLayout>

export function App() {
  const rule = useLive().rules, lay = useLayout(), [panel, setPanel] = useState(false)
  const [save, setSave] = useState(load), [help, setHelp] = useState(false), [ask, setAsk] = useState(false)
  const [, draw] = useReducer((n: number) => n + 1, 0)
  const game = useRef<{ m: Match; h: Human } | null>(null)
  const room = useRef<{ code: string; host?: HostRoom; guest?: GuestRoom; stop: () => void } | null>(null)
  const [gate, setGate] = useState<string | null>(() => { const c = cleanCode(location.hash.slice(1)); return c.length === 5 && location.hash.length === 6 ? c : null })
  const [busy, setBusy] = useState(false), [error, setError] = useState<Key | null>(null)
  const put = (p: Partial<Save>) => setSave(s => ({ ...s, ...p }))
  const set = live()
  set.colors.slice(5).forEach((c, i) => { COLORS[i] = c })
  // The account. The server holds it; this phone keeps a copy to show while it loads.
  const [me, setMe] = useState<Profile | null>(null), [page, setPage] = useState<'sign' | 'me' | 'shop' | 'pals' | 'top' | null>(null), [bet, setBet] = useState(0), [gain, setGain] = useState<string | null>(null), [climb, setClimb] = useState<[number, number] | null>(null), [feats, setFeats] = useState<React.ComponentProps<typeof Feats> | null>(null), [tick, setTick] = useState(0)
  const took = (p: Profile) => { setMe(p); put({ signed: true, guest: false, name: p.name, captain: p.captain, xp: p.xp, games: p.games, wins: p.wins, oil: p.oil, look: p.look, pic: p.pic }) }
  // Prizes are shown one after the other, each on its own full screen.
  const [wins, setWins] = useState<Win[]>([]), win = (...w: Win[]) => setWins(q => [...q, ...w]), [quick, setQuick] = useState<Open | null>(null), asked = useRef(false)
  /** An invitation pays after the new player's first match, and the friend sees who came. */
  const pals = async (a: typeof import('../net/account'), p: Profile) => {
    const code = kept('I')
    if (code && (p.from || p.games > 20)) drop('I')
    else if (code && p.games) { try { const q = await a.joined(code); drop('I'); if (q) { took(q); win({ title: t('palWelcome'), n: live().rules.pal, msg: t('palThanks'), box: true }) } } catch { /* an unknown code: tried again next time */ } }
    if (p.ref) { const r = await a.newPals(); if (r.names.length) { took(r.p); win(...r.names.map(x => ({ title: t('palCame', { p: x }), n: r.n, msg: t('palThanks'), box: true }))) } }
  }
  const first = { name: save.name.trim(), captain: save.captain, xp: save.xp, games: save.games, wins: save.wins }
  const [shut, setShut] = useState<Ban | null>(null)
  const signedOut = () => { setShut(null); setMe(null); setPage(null); setBet(0); put({ signed: false, oil: undefined, look: undefined, pic: undefined, xp: 0, games: 0, wins: 0 }) }
  useEffect(() => {
    if (OWNER_PREVIEW || !save.signed) return
    let on = true
    const f = () => import('../net/account').then(async a => { const p = await a.current(first); if (!on) return; if (!p) return signedOut(); took(p); const q = await a.deliver(); if (on && q) took(q); if (on) await pals(a, q ?? p); if (on) { setShut(null); took(await a.touch()) } }).catch(e => { if (on && e?.message === 'banned') setShut(e.ban) /* else offline: the copy is shown */ })
    // Coming back to the game after a while: a gift may be waiting.
    let last = Date.now()
    const back = () => { if (document.visibilityState === 'visible' && Date.now() - last > 60000 && !game.current && !room.current) { last = Date.now(); void f() } }
    void f(); addEventListener('online', f); document.addEventListener('visibilitychange', back); return () => { on = false; removeEventListener('online', f); document.removeEventListener('visibilitychange', back) }
  }, [save.signed, tick])
  /** Every finished match ends here: rank, wins and oil. */
  const finish = (m: Board, my: number, seen: string[] | undefined, won: number, short = false) => {
    // A quick match takes half the time, so its place gives half the prize.
    const half = (n: number) => (short ? Math.ceil(n / 2) : n)
    const r = live().rules, place = m.ranking().indexOf(my), pl = m.state.players[my], oil = pl.oil + half([r.place1, r.place2, r.place3, r.place4][Math.min(place, 3)]) + won
    const c: Change = { oil: Math.min(400, oil), xp: half([40, 20, 10, 5][Math.min(place, 3)]) + pl.correct * 2, games: 1, wins: place === 0 ? 1 : 0, add: { games: 1, wins: place === 0 ? 1 : 0, right: pl.correct, took: pl.took, held: pl.held, hit: pl.hit, rooms: room.current ? 1 : 0 } satisfies Tally }
    // The long goals. The whole world counts only against two rivals or more, and "hard" only against the computer.
    const N = m.state.players.length, world = N > 2 && m.owned(my).length === m.state.islands.length ? 1 : 0, hard = !room.current && save.level === 'hard'
    c.sum = Math.min(MAX_SUM, m.score(my)); c.life = { right: pl.correct, took: pl.took, held: pl.held, hit: pl.hit, rooms: c.add!.rooms, broke: pl.broke ?? 0, world, flaw: c.wins && pl.asked >= 5 && pl.correct === pl.asked ? 1 : 0, hardw: hard ? c.wins : 0, titan: hard ? world : 0 }
    c.add = { ...c.add, pts: Math.floor(c.sum / 100), top2: place < 2 ? 1 : 0, broke: c.life.broke, flaw: c.life.flaw, hardw: c.life.hardw, world }
    if (me && save.signed) { const p = addMatch(me, c); setFeats({ sum: p.sum, road: me.road, news: reached(me, p), run: c.wins ? me.run + 1 : 0, lost: c.wins ? 0 : me.run }) } else setFeats(null)
    if (seen) put({ seen })
    setClimb([save.xp, save.xp + c.xp!]); if (levelOf(save.xp + c.xp!).level > levelOf(save.xp).level) setTimeout(() => play('bell'), 1400)
    if (!save.signed) { setGain(live().features.accounts && !OWNER_PREVIEW ? t('gainGuest', { n: c.oil! }) : null); return setSave(s => ({ ...s, games: s.games + 1, wins: s.wins + c.wins!, xp: s.xp + c.xp! })) }
    setGain(t('gain', { n: Math.min(400, c.oil! + levelGift(save.xp, save.xp + c.xp!)) }))
    void import('../net/account').then(async a => { const p = await a.result(c); if (p) { took(p); if (kept('I')) void pals(a, p).catch(() => {}) } else setTimeout(() => void a.deliver().then(q => { if (q) took(q) }), 50000) }).catch( () => { /* kept on the phone and sent later */ })
  }
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(save)) } catch { /* private mode */ } setSound(!save.muted, save.music && !save.muted) }, [save])
  useEffect(() => () => game.current?.m.stop(), [])

  const last = useRef(false), [quiz, setQuiz] = useState(() => location.hash === '#quiz'), [flagQ, setFlagQ] = useState<{ id: string; text: string } | null>(null)
  useEffect(() => { if (location.hash === '#quiz') history.replaceState(null, '', location.pathname + location.search) }, [])
  // Phones let a page make sound only after the first touch. From then on the menu has its music.
  useEffect(() => { const f = () => { wake(); off() }, off = () => { removeEventListener('touchend', f); removeEventListener('click', f); removeEventListener('keydown', f) }; addEventListener('touchend', f); addEventListener('click', f); addEventListener('keydown', f); return off }, [])
  const start = async (short = false) => {
    last.current = short
    const stake = !short && me && live().features.bets && bet <= me.oil ? bet : 0, level = save.level
    if (stake) { setBusy(true); try { took(await (await import('../net/account')).pay(stake)) } catch { setBusy(false); setError('payFail'); return } setBusy(false) }
    setError(null); setGain(null); setClimb(null)
    wake(); play('bell'); game.current?.m.stop(); applyRules(short ? quickRules() : undefined)
    const h = new Human(draw), rng = seeded(crypto.getRandomValues(new Uint32Array(1))[0])
    const others = ar.captains.map((_, c) => c).filter(c => c !== save.captain).slice(0, Math.min(save.rivals, live().rules.maxPlayers - 1, short ? QUICK_RIVALS : 9))
    const name = save.name.trim().slice(0, 14) || t('yourName')
    const m = new Match([{ name, captain: save.captain, look: save.look, level: save.signed ? levelOf(save.xp).level : undefined, bot: false, agent: h }, ...others.map(c => ({ name: ar.captains[c], captain: c, look: botLook(rng), bot: true, agent: bot(save.level, rng, clock) }))], bank(skipped(save.off), save.hard), rng, clock, () => { if (game.current?.m === m) draw() }, CONFIG, save.seen)
    game.current = { m, h }; setAsk(false); draw()
    void m.run().then(ok => {
      if (!ok) return
      const r = live().rules, pct = { easy: r.betEasy, medium: r.betMedium, hard: r.betHard }[level]
      finish(m, 0, m.usedIds().slice(-90), stake && m.ranking()[0] === 0 ? stake + Math.round(stake * pct / 100) : 0, short); if (!short) setBet(0)
    })
  }
  const dice = () => seeded(crypto.getRandomValues(new Uint32Array(1))[0])
  const who = () => ({ name: save.name.trim().slice(0, 14) || ar.captains[save.captain], captain: save.captain, look: save.look ?? '', level: save.signed ? levelOf(save.xp).level : undefined, pic: set.features.photos ? save.pic : undefined })
  const paid = useRef(-1), ended = useRef(-1)
  const leaveRoom = (err: Key | null = null) => { paid.current = ended.current = -1; room.current?.stop(); room.current = null; setAsk(false); setBusy(false); setError(err); if (location.hash) history.replaceState(null, '', location.pathname + location.search); draw() }
  const openRoom = async () => {
    wake(); setBusy(true); setError(null)
    try {
      const { openRoom: open } = await import('../net/fire')
      const host: HostRoom = new HostRoom(who(), () => bank(skipped(host.off), host.hard), dice(), clock, draw); host.off = skipped(save.off); host.hard = save.hard
      for (let i = 0; ; i++) {
        const code = newCode()
        try { const shut = await open(code, l => host.accept(l)); room.current = { code, host, stop: () => { host.close(); setTimeout(shut, 600) } }; break } catch (e) { if (i > 2 || !(e instanceof Error) || e.message !== 'taken') throw e }
      }
    } catch { setError('netFail') }
    setBusy(false)
  }
  const joinRoom = async (code: string) => {
    wake(); setBusy(true); setError(null)
    try {
      const { dialer } = await import('../net/fire'), d = dialer(code)
      let key = ''; try { key = sessionStorage.getItem('cok-seat') ?? '' } catch { /* private mode */ }
      if (key.length < 16) { key = crypto.randomUUID(); try { sessionStorage.setItem('cok-seat', key) } catch { /* private mode */ } }
      const guest: GuestRoom = new GuestRoom(who(), key, d.dial, clock, () => {
        if (room.current?.guest !== guest) return
        const st = guest.status
        if (st === 'closed' && paid.current === guest.round && ended.current !== guest.round && guest.pot) void import('../net/account').then(a => a.result({ oil: guest.pot!.stake })).then(p => { if (p) took(p) }, () => {})
        if (st === 'full' || st === 'started' || st === 'old' || st === 'closed' || st === 'notfound' || st === 'blocked') { setGate(code); return leaveRoom(({ full: 'errFull', started: 'errStarted', old: 'errOld', closed: 'errClosed', notfound: 'errFind', blocked: 'errLine' } as const)[st]) }
        draw()
      })
      room.current = { code, guest, stop: () => { guest.close(); d.stop() } }; draw()
    } catch { setError('netFail') }
    setBusy(false)
  }
  // Friends, messages and calls. The phone asks the server every few seconds with one short line, so many players fit on the free plan.
  const social = set.features.social && !OWNER_PREVIEW, [box, setBox] = useState<Box>(NOBOX), [setup, setSetup] = useState<'no' | 'ask' | 'pals' | 'top'>('no'), busyNow = !!game.current || !!room.current?.guest?.board || !!room.current?.host?.board, land = useRef<string | undefined>(undefined)
  const face = me?.user ? [me.name, me.captain, me.look, me.xp, me.sum, me.best, me.bestw, me.run, me.runTop, me.days, me.cc, me.life.world].join('|') : ''
  useEffect(() => { if (!social || !face || !me) return; const i = setTimeout(() => { const old = land.current; import('../net/social').then(a => a.sync(me, old)).then(() => { land.current = me.cc }, () => { /* tried again with the next change */ }) }, 1500); return () => clearTimeout(i) }, [face, social])
  useEffect(() => {
    if (!social || !me?.user) return
    let on = true
    const f = () => { if (document.visibilityState === 'visible') import('../net/social').then(a => a.beat(busyNow ? 'play' : 'home')).then(b => { if (on) setBox(b) }, e => { if (on && String(e?.code ?? e).includes('PERMISSION')) import('../net/account').then(a => a.banned()).then(b => { if (on && b) setShut(b) }, () => { /* offline */ }) }) }
    const first = setTimeout(f, 2500), i = setInterval(f, busyNow ? 60000 : 20000); document.addEventListener('visibilitychange', f)
    return () => { on = false; clearTimeout(first); clearInterval(i); document.removeEventListener('visibilitychange', f) }
  }, [social, me?.user, busyNow])
  const open = (k: 'pals' | 'top') => { wake(); play('tap'); if (!save.signed) return setPage('sign'); if (me) { if (me.user) setPage(k); else setSetup(k) } }
  const call = async (id: string) => { setPage(null); if (!room.current) await openRoom(); const code = room.current?.host && room.current.code; if (code) import('../net/social').then(a => a.invite(id, code)).catch(() => setError('netFail')) }
  const unwrap = async () => {
    const g = box.presents[0]; if (!g || !me) return; wake(); setBox({ ...box, presents: box.presents.slice(1) })
    try { const a = await import('../net/social'), [from, got] = [await a.cardsOf([g.from]).catch(() => []), await a.openPresent(g, me.own)]; took(await (await import('../net/account')).again()); win({ title: t('giftFrom', { p: from[0]?.name ?? '' }), n: got.n || undefined, item: got.item, msg: g.item && !got.item ? t('giftHad') : undefined, box: true }) } catch { /* it is still in the box */ }
  }
  /** Oil bought during the match: the balance pays first, then the match gives. */
  const [filling, setFilling] = useState(false), refill = async () => { const n = net, m = n?.board ?? game.current?.m; if (!m || !me || filling) return; setFilling(true); try { took(await (await import('../net/account')).pay(CONFIG.buyCost)); if (n) n.refill(); else game.current?.m.refill(0); play('taken') } catch { play('wrong') } setFilling(false) }
  const startRoom = () => { const h = room.current?.host; if (!h) return; play('bell'); void h.start(ar.captains, save.seen) }
  const quit = () => { if (room.current) { leaveRoom(); setGate(null) } game.current?.m.stop(); game.current = null; setAsk(false); draw() }

  // A link opened while the game is already running, and keeping the screen on during a room.
  useEffect(() => { const f = () => { const c = cleanCode(location.hash.slice(1)); if (c.length === 5 && location.hash.length === 6 && !room.current && !game.current) setGate(c) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  const inRoom = !!room.current
  useEffect(() => {
    if (!inRoom) return
    let lock: WakeLockSentinel | null = null
    const on = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then(l => { lock = l }, () => {}) }
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    on(); document.addEventListener('visibilitychange', on); addEventListener('beforeunload', warn)
    return () => { document.removeEventListener('visibilitychange', on); removeEventListener('beforeunload', warn); void lock?.release() }
  }, [inRoom])

  const step = useRef<() => boolean>(() => false)
  step.current = () => { if (flagQ) setFlagQ(null); else if (ask) setAsk(false); else if (help) setHelp(false); else if (panel) setPanel(false); else if (page) setPage(null); else if (quiz) setQuiz(false); else if (game.current || room.current) setAsk(true); else if (gate !== null) setGate(null); else return false; return true }
  useEffect(() => onBack(() => step.current()), [])
  const heads = room.current?.host?.seats.length ?? 0
  useEffect(() => { if (heads > 1) { play('join'); buzz(40) } }, [heads])
  const idle = !panel
  useEffect(() => {
    if (OWNER_PREVIEW || !idle) return
    const f = () => { if (document.visibilityState === 'visible') void pullLive() }
    f(); const i = setInterval(f, 60000); document.addEventListener('visibilitychange', f); return () => { clearInterval(i); document.removeEventListener('visibilitychange', f) }
  }, [idle])
  const r = room.current, net = r?.host ?? r?.guest
  // Stakes of a room: everyone who said yes pays when the match starts, and the best of them takes it all.
  const round = net?.board ? net.round : -1, over = net?.board?.state.phase.k === 'end'
  useEffect(() => {
    const pot: Pot | null = net?.pot ?? null; setGain(null); setClimb(null)
    if (round < 0 || !pot || !me || !pot.seats.includes(net!.me)) return
    void import('../net/account').then(a => a.pay(pot.stake)).then(p => { paid.current = round; took(p) }, () => setGain(t('payFail')))
  }, [round])
  useEffect(() => {
    if (!over || ended.current === round || !net?.board) return
    ended.current = round; const pot = net.pot, best = pot && net.board.ranking().find(x => pot.seats.includes(x))
    finish(net.board, net.me, r?.host ? r.host.board?.usedIds().slice(-90) : undefined, pot && best === net.me && paid.current === round ? pot.stake * pot.seats.length : 0, net.quick)
  }, [over, round])
  const table = net && me && live().features.bets ? { stake: net.stake, oil: me.oil, on: r?.host ? r.host.bet : !!r?.guest?.seats[r.guest.me]?.bet, join: (v: boolean) => net.join(v), set: r?.host ? (n: number) => r.host!.setStake(n) : undefined } : undefined
  const g: { m: Board; req: Req | null; me: number; skip: () => void; waiting: boolean; talk?: Talk } | null = net
    ? net.board && { m: net.board, req: net.req, me: net.me, skip: () => net.skip(), waiting: net.waiting, talk: { lines: net.lines, send: x => net.send(x) } }
    : game.current && { m: game.current.m, req: game.current.h.req, me: 0, skip: () => game.current?.m.skip(), waiting: false }
  const calm = !!g || quiz; useEffect(() => setPlace(calm ? 'match' : 'menu'), [calm])
  const flag = set.features.flags && set.features.accounts && !OWNER_PREVIEW ? setFlagQ : undefined
  const wish = r && over ? { names: net!.seats.filter(s => s.again).map(s => s.name), mine: !!r.guest?.seats[r.guest.me]?.again, ask: r.guest ? () => { play('tap'); r.guest!.again() } : undefined } : undefined
  const must = set.features.accounts && set.features.mustSign && !OWNER_PREVIEW, signing = !OWNER_PREVIEW && set.features.accounts && !save.signed && (page === 'sign' || must || (!save.guest && !quiz))
  const note = me?.notes[0], closed = !!shut && !!save.signed, home = !panel && !quiz && !g && !r && gate === null && !signing && page === null && !closed
  // The user name is asked once in every visit until it is chosen, after the gifts.
  const offered = useRef(false)
  useEffect(() => { if (!social || !me || me.user || !home || offered.current || note || wins.length || quick || help || !asked.current) return; const i = setTimeout(() => { offered.current = true; setSetup('ask') }, 900); return () => clearTimeout(i) }, [social, me, home, note, wins.length, quick, help])
  const calls = home || page === 'pals' || page === 'top' ? box.invites[0] : undefined
  // Today's gift opens by itself, once, when nothing else is on the screen. A gift code from a link comes first.
  useEffect(() => { if (!me || !home || asked.current || note || wins.length || quick || help) return; const i = setTimeout(() => { asked.current = true; if (kept('G')) setQuick('code'); else if (streak(me).ready) setQuick('day') }, 700); return () => clearTimeout(i) }, [me, home, note, wins.length, quick, help])
  const tips = { need: (k: string) => (save.tips[k] ?? 0) < 2 && save.games < 6, saw: (k: string) => put({ tips: { ...save.tips, [k]: (save.tips[k] ?? 0) + 1 } }) }
  const faces = ITEMS.filter(i => i.shelf === 'emote' && (FREE.includes(i.id) || me?.own.includes(i.id))).map(i => i.id)
  const pics = !set.features.photos ? {} : net?.board ? net.pics : save.pic ? { [save.captain]: save.pic } : {}
  return <div className={`app${lay.land ? " land" : ""}${lay.turned ? " turned" : ""}`} style={{ '--w': `${lay.w}px`, '--h': `${lay.h}px`, '--ink': set.colors[0], '--sea': set.colors[1], '--gold': set.colors[2], '--coral': set.colors[3], '--mint': set.colors[4] } as React.CSSProperties}>
    {OWNER_PREVIEW && panel && <Owner local={OWNER_PREVIEW} save={saveLive} back={() => setPanel(false)} />}
    {!OWNER_PREVIEW && panel && <OwnerGate known={() => put({ owner: true })} back={() => { lastLive = ''; setPanel(false); setTick(n => n + 1) }} />}
    {shut && save.signed && !g && !panel && <Closed ban={shut} out={() => { void import('../net/account').then(a => a.leave()).catch(() => {}); signedOut() }} />}
    {!panel && !g && !r && signing && <SignIn first={first} done={p => { took(p); setPage(null) }} guest={must ? undefined : () => { put({ guest: true }); setPage(null) }} />}
    {!panel && !g && !r && page === 'me' && me && <Me p={me} rank={rankOf(me.xp)} change={took} back={() => setPage(null)} out={signedOut} shop={set.features.shop ? () => setPage('shop') : undefined} />}
    {!panel && !g && !r && !signing && page === 'pals' && me?.user && <People me={me} took={took} call={id => void call(id)} box={box} seen={setBox} faces={faces} back={() => setPage(null)} />}
    {!panel && !g && !r && !signing && page === 'top' && me?.user && <Tops me={me} took={took} call={id => void call(id)} back={() => setPage(null)} />}
    {setup !== 'no' && me && !me.user && home && <Setup close={() => setSetup('no')} done={p => { took(p); const k = setup; setSetup('no'); if (k === 'pals' || k === 'top') setPage(k) }} />}
    {calls && !wins.length && !quick && <Called key={calls.id + calls.at} id={calls.id} drop={() => { setBox(b => ({ ...b, invites: b.invites.filter(x => x.id !== calls.id) })); void import('../net/social').then(a => a.dropInvite(calls.id)).catch(() => {}) }} join={() => { setBox(b => ({ ...b, invites: [] })); void import('../net/social').then(a => a.dropInvite(calls.id)).catch(() => {}); setPage(null); void joinRoom(calls.code) }} />}
    {!panel && !g && !r && !signing && page === 'shop' && <Shop win={win} me={me} captain={save.captain} took={took} sign={OWNER_PREVIEW || !set.features.accounts || save.signed ? undefined : () => setPage('sign')} back={() => setPage(null)} />}
    {!panel && !g && !r && gate === null && !signing && page === null && !closed && quiz && <Quiz me={me} took={took} flag={flag} sign={OWNER_PREVIEW || !set.features.accounts || save.signed ? undefined : () => setPage('sign')} back={() => setQuiz(false)} />}
    {flagQ && <FlagQ q={flagQ} signed={!!save.signed} close={() => setFlagQ(null)} />}
    {home && <Home quickly={set.features.quick ? () => { if (!save.taught) put({ taught: true }); void start(true) } : undefined} quiz={set.features.quiz ? () => { wake(); play('tap'); setQuiz(true) } : undefined} social={social ? { box, open, unwrap: () => void unwrap() } : undefined} shop={set.features.shop ? () => { wake(); play('tap'); setPage('shop') } : undefined} save={save} put={put} me={me} busy={busy} error={error} bet={bet} setBet={setBet} account={OWNER_PREVIEW || !set.features.accounts ? undefined : () => setPage(save.signed ? (me ? 'me' : null) : 'sign')} took={took} start={() => { if (!save.taught) put({ taught: true }); void start() }} win={win} quick={quick} setQuick={setQuick} help={() => setHelp(true)} friends={() => { wake(); play('tap'); setError(null); setGate('') }} lay={lay} owner={OWNER_PREVIEW || save.owner ? () => setPanel(true) : undefined} secret={() => setPanel(true)} />}
    {!r && !signing && gate !== null && <Gate key={gate} code={gate} busy={busy} error={error} open={openRoom} join={joinRoom} back={() => { leaveRoom(); setGate(null) }} />}
    {!g && r?.host && <HostLobby pals={social && me?.user ? <CallPals code={r.code} /> : undefined} table={table} hard={r.host.hard} setHard={hard => { put({ hard }); r.host!.setHard(hard) }} off={r.host.off} setOff={off => { put({ off }); r.host!.setOff(off) }} room={r.host} code={r.code} go={startRoom} back={() => { leaveRoom(); setGate('') }} />}
    {!g && r?.guest && <GuestLobby table={table} room={r.guest} back={() => { leaveRoom(); setGate('') }} />}
    <Pics.Provider value={pics}>{g && (g.m.state.phase.k === 'end' ? <End m={g.m} me={g.me} gain={gain} feats={feats && <Feats {...feats} />} climb={climb && <Climb from={climb[0]} to={climb[1]} oil={!!save.signed} />} table={r ? table : undefined} wish={wish} again={r?.guest ? null : r ? startRoom : () => void start(last.current)} menu={() => (r ? setAsk(true) : quit())} lay={lay} /> : <Table flag={flag} faces={faces} refill={me ? { busy: filling, poor: me.oil < CONFIG.buyCost, go: () => void refill() } : undefined} key={g.m.homes.join() + g.m.state.players[0].name} tips={tips} m={g.m} req={g.req} me={g.me} skip={g.skip} waiting={g.waiting} room={g.talk} lay={lay} leave={() => setAsk(true)} muted={save.muted} mute={() => put({ muted: !save.muted })} view={save.view} setView={view => put({ view })} quiet={save.quiet} setQuiet={quiet => put({ quiet })} />)}</Pics.Provider>
    {!panel && !g && !r && gate === null && !signing && !help && !quick && !wins.length && note && me && <Prize key={note.id} c={me.captain} look={me.look} win={{ title: t('giftCame'), msg: note.msg, n: note.n, item: note.item, box: !note.item, button: t('thanks') }} close={() => { took({ ...me, notes: me.notes.filter(n => n.id !== note.id) }); void import('../net/account').then(a => a.seen(note.id)).catch(() => { /* it is shown again next time */ }) }} />}
    {!g && wins[0] && <Prize key={`w${wins.length}${wins[0].title}`} win={wins[0]} c={me?.captain ?? save.captain} look={me?.look ?? save.look} close={() => setWins(q => q.slice(1))} />}
    {r?.guest?.status === 'lost' && <p className="lost" role="status">{t('lost')}</p>}
    {help && <Dialog title={t('how')} close={() => setHelp(false)}>
      <ol className="how">{(['h1', 'h2', 'h5', 'h3', 'h4'] as const).map((k, i) => <li key={k}><Icon d={['M3 16q4-5 9 0t9 0M12 4v7M9 8l3 3 3-3', 'M12 3v13M12 4l7 10h-7M4 18h16l-3 3H7Z', 'M8 21l1.500-12h5L16 21ZM9 9V5h6v4M8 5l4-3 4 3', 'M5 4v17M5 5h13l-3 4 3 4H5', 'M12 3l2.700 6 6.300.600-4.800 4.200 1.500 6.200L12 16.700 6.300 20l1.500-6.200L3 9.600 9.300 9Z'][i]} /><div><b>{t(k)}</b><p>{t(`${k}t`, k === 'h1' ? { a: rule.shareA, b: rule.shareB, c: rule.shareC } : { h: rule.home, n: rule.normal, p: rule.pearl, c: rule.chain, w: rule.walls })}</p></div></li>)}</ol>
      <button className="big" onClick={() => setHelp(false)}>{t('gotIt')}</button>
    </Dialog>}
    {ask && <Dialog title={t('leaveAsk')} close={() => setAsk(false)}><p>{t(r?.host ? 'leaveHost' : r ? 'leaveGuest' : 'leaveNote')}</p><div className="two"><button className="big" onClick={() => setAsk(false)}>{t('stay')}</button><button className="ghost" onClick={quit}>{t('leave')}</button></div></Dialog>}
  </div>
}

function Home({ quickly, quiz, social, win, quick, setQuick, shop, me, busy, error, bet, setBet, account, took, save, put, start, help, friends, lay, owner, secret }: { quickly?: () => void; quiz?: () => void; social?: { box: Box; open: (k: 'pals' | 'top') => void; unwrap: () => void }; win: (w: Win) => void; quick: Open | null; setQuick: (o: Open | null) => void; shop?: () => void; me: Profile | null; busy: boolean; error: Key | null; bet: number; setBet: (n: number) => void; account?: () => void; took: (p: Profile) => void; secret: () => void; save: Save; lay: Layout; friends: () => void; owner?: () => void; put: (p: Partial<Save>) => void; start: () => void; help: () => void }) {
  const set = useLive(), taps = useRef<number[]>([]), waits = social ? social.box.asks.length + Object.values(social.box.chats).reduce((a, c) => a + c.n, 0) : 0
  const tap = () => { const n = Date.now(); taps.current = [...taps.current.filter(x => n - x < 3000), n]; if (taps.current.length >= 5) { taps.current = []; secret() } }
  return <main className="home">
    <div className="poster"><Harbor c={save.captain} look={save.look} /><h1 onClick={tap}>{t('title')}</h1><p>{t('tagline')}</p></div>
    <div className="setup">
      <Fresh />
      {set.notice && <p className="notice">{set.notice}</p>}
      {save.signed ? <button className="card" onClick={account}><Pics.Provider value={save.pic && set.features.photos ? { [save.captain]: save.pic } : {}}><Captain c={save.captain} look={save.look} /></Pics.Provider><span><b>{save.name}<Lv n={levelOf(save.xp).level} /></b><small>{rankOf(save.xp)} <Title look={save.look} /></small><Road xp={save.xp} /></span><strong><Drop />{(save.oil ?? 0).toLocaleString('en')}</strong></button> : <>
      <fieldset className="crew"><legend>{t('captain')}</legend>{ar.captains.map((n, c) => <label key={c}><input type="radio" name="cap" id={`cap${c}`} checked={save.captain === c} onChange={() => { wake(); play('tap'); put({ captain: c }) }} /><span style={{ '--c': COLORS[c] } as React.CSSProperties}><Captain c={c} /><b><Badge c={c} />{n}</b></span></label>)}</fieldset>
      <label className="name">{t('name')}<input id="nick" value={save.name} maxLength={14} placeholder={t('yourName')} autoComplete="off" onChange={e => put({ name: e.target.value.replace(/[<>&"'`\\]/g, '') })} /></label>
      </>}
      {me && <Birthday me={me} took={took} />}
      {kept('I') && !save.signed && account && <button className="gift" onClick={account}>{t('palHint', { n: set.rules.pal })}</button>}
      <div className="two play"><button className="big" disabled={busy} onClick={start}>{t(busy ? 'connecting' : 'playAlone')}</button>{set.features.friends && <button className="big hot" onClick={friends}>{t('friends')}</button>}</div>
      {(quickly || quiz) && <div className="home2 fast">{quickly && <button disabled={busy} onClick={quickly}><Icon d="M13 2L4 14h7l-1 8 9-12h-7Z" /><span>{t('quick')}<small>{t('quickLine')}</small></span></button>}{quiz && <button className="tp" onClick={quiz}><Icon d="M12 2a10 10 0 100 20 10 10 0 000-20ZM12 6a6 6 0 100 12 6 6 0 000-12ZM12 10a2 2 0 100 4 2 2 0 000-4Z" /><span>{t('quiz')}<small>{quizRun().got.length >= TEN ? t('quizDone') : t('quizLine')}</small></span>{quizRun().got.length < TEN && <i className="dot" />}</button>}</div>}
      {error === 'payFail' && <p className="oops" role="alert">{t('payFail')}</p>}
      <Quick me={me} took={took} win={win} sign={account && !save.signed ? account : undefined} open={quick} setOpen={setQuick} />
      {me && (me.run > 1 || me.days > 1) && <p className="streaks">{me.days > 1 && <span><Flame n={me.days} /> {t('b_days')}</span>}{me.run > 1 && <span><Flame n={me.run} /> {t('b_run')}</span>}</p>}
      {social && social.box.presents.length > 0 && <button className="gift" onClick={social.unwrap}>{t('giftOpen')}</button>}
      {social && <div className="home2"><button onClick={() => social.open('pals')}><Icon d="M9 11a4 4 0 100-8 4 4 0 000 8ZM2 20c0-4 3-6 7-6s7 2 7 6M16 3.500a4 4 0 010 7M18 14.500c2.500.700 4 2.500 4 5.500" /><span>{t('people')}<small>{t('peopleLine')}</small></span>{waits > 0 && <i className="count green">{Math.min(99, waits)}</i>}</button><button className="tp" onClick={() => social.open('top')}><Icon d="M4 20V11h5v9M9.500 20V4h5v16M15 20v-7h5v7M2 20h20" /><span>{t('tops')}<small>{t('topsLine')}</small></span></button></div>}
      {shop && <button className="shopbtn" onClick={shop}><Icon d="M4 9h16l-1.500 11h-13ZM8 9V7a4 4 0 018 0v2" />{t('shop')}<small>{t('shopLine')}</small></button>}
      <details className="topics match"><summary><Icon d="M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6" />{t('options')}<b>{t('roomHard', { n: t(`hq_${save.hard}`) })} · {t('vs', { n: Math.min(save.rivals, set.rules.maxPlayers - 1) })}</b></summary><div className="opt">
      <Hardness value={save.hard} set={hard => put({ hard })} />
      <fieldset className="seg"><legend>{t('rivals')}</legend>{Array.from({ length: set.rules.maxPlayers - 1 }, (_, i) => i + 1).map(n => <label key={n}><input type="radio" name="riv" checked={Math.min(save.rivals, set.rules.maxPlayers - 1) === n} onChange={() => put({ rivals: n })} /><span>{n}</span></label>)}</fieldset>
      <fieldset className="seg"><legend>{t('level')}</legend>{(['easy', 'medium', 'hard'] as Level[]).map(l => <label key={l}><input type="radio" name="lev" checked={save.level === l} onChange={() => put({ level: l })} /><span>{t(l)}</span></label>)}</fieldset>
      <Topics off={save.off ?? []} set={off => put({ off })} />
      {me && set.features.bets && <Stake name="solo" value={bet} oil={me.oil} set={setBet} />}{bet > 0 && <p className="tip">{t('betSolo', { n: bet, m: bet + Math.round(bet * ({ easy: set.rules.betEasy, medium: set.rules.betMedium, hard: set.rules.betHard }[save.level]) / 100) })}</p>}
      </div></details>
      <div className="foot"><button className="link" onClick={help}>{t('how')}</button><button className="link" onClick={lay.flip}>{t(lay.land ? 'turnTall' : 'turnLand')}</button><button className="link" onClick={() => { wake(); put({ music: !save.music }) }}>{t(save.music ? 'musicOff' : 'musicOn')}</button>{account && !save.signed && <button className="link" onClick={account}>{t('signIn')}</button>}{owner && <button className="link" onClick={owner}>{t('owner')}</button>}<span>{t('rank')}: <b>{rankOf(save.xp)}</b></span><span>{t('wins')}: <b>{t('outOf', { n: save.wins, m: save.games })}</b></span></div>
      <small className="draft">{t('draft')}</small>
    </div>
  </main>
}

/** Inside the Android app: says when the website already has a newer version. Only builds with our own key can be updated in place. */
function Fresh() {
  const [on, setOn] = useState(false)
  useEffect(() => { if (!inApp() || import.meta.env.VITE_OWN_KEY !== '1') return; fetch(`${HOME_URL}version.json`, { cache: 'no-store', credentials: 'omit' }).then(r => r.json()).then((v: { version?: unknown }) => { const n = (x: string) => x.split('.').reduce((a, b) => a * 1000 + +b, 0); if (typeof v.version === 'string' && /^\d+\.\d+\.\d+$/.test(v.version) && n(v.version) > n(__VERSION__)) setOn(true) }).catch(() => {}) }, [])
  return on ? <a className="gift" href={APK_URL} target="_blank" rel="noopener noreferrer">{t('newVersion')}</a> : null
}
/** Short help inside the match, only the first times. */
type Tips = { need: (k: Tip) => boolean; saw: (k: Tip) => void }
type Tip = 'est' | 'claim' | 'target' | 'mcq' | 'guess'
function useTip(k: Tip | null, tips: Tips) {
  const [on, setOn] = useState<Tip | null>(null)
  useEffect(() => { if (!k) return setOn(null); if (tips.need(k)) { setOn(k); tips.saw(k) } else setOn(null) }, [k])
  return on && on === k ? <p className="coach" role="note"><b>?</b>{t(`tip_${on}`)}</p> : null
}
/** Emotes with a whole body and a sound of their own. */
const BIG = ['c_leap', 'c_sky', 'c_rain']
/** The score. When it goes up it grows for a moment, then returns to its size. */
function Score({ n, mine }: { n: number; mine: boolean }) {
  const was = useRef(n), [ups, setUps] = useState(0)
  useEffect(() => { if (n > was.current) { setUps(k => k + 1); if (mine) play('score') } was.current = n }, [n])
  return <strong key={ups} className={ups ? 'grow' : undefined}>{n}</strong>
}
/** Seats stand from the highest score to the lowest. When one passes another, both slide to their new places. */
function useSwap(order: string) {
  const bar = useRef<HTMLDivElement>(null), old = useRef(new Map<string, [number, number]>()), last = useRef(order)
  useLayoutEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, moved = last.current !== order; last.current = order
    bar.current?.querySelectorAll<HTMLElement>('[data-seat]').forEach(el => {
      const k = el.dataset.seat!, was = old.current.get(k), at: [number, number] = [el.offsetLeft, el.offsetTop]; old.current.set(k, at)
      if (!was || !moved || calm || (was[0] === at[0] && was[1] === at[1])) return
      el.animate([{ transform: `translate(${was[0] - at[0]}px,${was[1] - at[1]}px)` }, { transform: 'none' }], { duration: 550, easing: 'cubic-bezier(.3,.9,.3,1)' })
    })
  })
  return bar
}
function Table({ flag, refill, tips, faces, lay, m, req, me, skip, waiting, room, leave, muted, mute, view, setView, quiet, setQuiet }: { flag?: (q: { id: string; text: string }) => void; refill?: { busy: boolean; poor: boolean; go: () => void }; tips: Tips; faces: string[]; lay: Layout; m: Board; req: Req | null; me: number; skip: () => void; waiting: boolean; room?: Talk; leave: () => void; muted: boolean; mute: () => void; view: View; setView: (v: View) => void; quiet: boolean; setQuiet: (v: boolean) => void }) {
  const chat = useChat(m, room), [talk, setTalk] = useState(false), [read, setRead] = useState(0), [bubble, setBubble] = useState<{ from: number; text: string } | null>(null)
  const newest = chat.lines[chat.lines.length - 1], set = useLive()
  useEffect(() => { if (!newest || quiet) return; const face = emoteOf(newest.text); if (face === 'd_call') { play('ring'); buzz([200, 100, 200]) } else if (BIG.includes(face ?? '')) play('cheer'); else if (newest.from !== me) play('chat') }, [newest?.id])
  useEffect(() => { if (talk) setRead(newest?.id ?? 0); if (!newest || (quiet && newest.from !== me)) return; setBubble(newest); const i = setTimeout(() => setBubble(null), emoteOf(newest.text) === 'd_call' || BIG.includes(emoteOf(newest.text) ?? '') ? 5200 : 3600); return () => clearTimeout(i) }, [newest?.id, talk])
  const unread = !quiet && !talk && !!newest && newest.id > read
  const [sel, setSel] = useState<number | null>(null), [stake, setStake] = useState(1)
  const s = m.state, ph = s.phase, P = s.players
  useEffect(() => { setSel(null); setStake(1) }, [ph.k, s.turn])
  const over = (ph.k === 'mcq' || ph.k === 'est') && !!ph.replies
  useEffect(() => {
    if (ph.k === 'banner') play(ph.step === 'deal' ? 'bell' : 'night')
    if (ph.k === 'banner' && ph.step === 'deal') { const i = setTimeout(() => void say('start'), 500); return () => clearTimeout(i) }
    if (ph.k === 'target') return drums()
    if (ph.k === 'news') { if (ph.key === 'taken' || ph.key === 'homeHit' || ph.key === 'conquered') { if (ph.key !== 'taken') play('crumble'); play(ph.other === me ? 'lost' : 'taken'); if (ph.other === me) buzz([80, 60, 80]) } else if (ph.key === 'held' || ph.key === 'siegeHeld') play('defend') }
    if (over && ph.k === 'mcq' && ph.players.includes(me)) { const r = ph.replies![me].value; play(r === null ? 'timeup' : r === ph.q.right ? 'right' : 'wrong'); if (r === ph.q.right) buzz(30); else buzz([60, 40, 60]) }
    // Everybody hears a wrong answer, also when it is not his own.
    if (over && ph.k === 'mcq' && (!ph.players.includes(me) || ph.replies![me].value === ph.q.right) && ph.players.some(p => ph.replies![p].value !== ph.q.right)) { const i = setTimeout(() => play('wrong'), ph.players.includes(me) ? 650 : 0); return () => clearTimeout(i) }
    if (over && ph.k === 'est' && ph.players.includes(me)) play(ph.order![0] === me ? 'right' : ph.order![ph.order!.length - 1] === me ? 'wrong' : 'tap')
  }, [ph.k, over])
  const mineClaim = req?.k === 'claim' && ph.k === 'claim', mineTarget = req?.k === 'target' && ph.k === 'target'
  const mine = (ph.k === 'mcq' || ph.k === 'est') && ph.players.includes(me)
  const tip = useTip(mineClaim ? 'claim' : mineTarget ? 'target' : ph.k === 'est' && mine && !over ? 'est' : ph.k === 'mcq' && !over ? (mine ? 'mcq' : 'guess') : null, tips)
  const docked = ['claim', 'target', 'news'].includes(ph.k)
  const rank = m.ranking(), bar = useSwap(rank.join())
  const options = mineClaim || mineTarget ? (ph as { options: number[] }).options : []
  const choose = (id: number) => { if (req?.k === 'claim') { play('claim'); buzz(15); req.done(id) } else { play('tap'); setSel(id) } }
  const vars = (e: { player: number; other: number | null; island: number | null; amount?: number }) => ({ p: P[e.player].name, o: e.other === null ? '' : P[e.other].name, i: e.island === null ? '' : ar.islands[e.island], n: e.amount ?? 0, h: CONFIG.points.held, x: CONFIG.points.homeHit })
  const note = sel === null ? '' : t(m.kind(sel), { n: m.lights(sel) }) + (m.kind(sel) === 'home' ? `. ${t('wallsLeft', { n: P[s.islands[sel].owner!].walls, m: CONFIG.walls })}` : '') + (s.islands[sel].fog ? `. ${t('fogged')}` : '')
  const chips = <div className="chips">{[...options].sort((a, b) => +(m.kind(b) === 'home') - +(m.kind(a) === 'home')).map(o => { const own = m.kind(o) === 'home' ? P[s.islands[o].owner!] : null; return <button key={o} className={own ? 'base' : undefined} onClick={() => choose(o)}>{own ? t('homeOf', { p: own.name }) : ar.islands[o]}</button> })}</div>
  return <main className="table">
    <div className="top">
      <span className="pair"><button className="icon" aria-label={t('leave')} onClick={leave}><Icon d={X} /></button><button className="icon" aria-label={t(lay.land ? 'turnTall' : 'turnLand')} title={t(lay.land ? 'turnTall' : 'turnLand')} onClick={lay.flip}><Icon d={lay.land ? 'M8 3h8v18H8ZM3 9V5h2M21 15v4h-2' : 'M3 8h18v8H3ZM9 3H5v2M15 21h4v-2'} /></button></span>
      <div className="night">{s.stage === 'deal' ? <><b>{t('dealt', { n: s.islands.filter(x => x.owner !== null).length, m: s.islands.length })}</b><span className="meter"><i style={{ width: `${s.islands.filter(x => x.owner !== null).length / s.islands.length * 100}%` }} /></span></>
        : <><b>{t('night', { n: s.night + 1, m: CONFIG.nights })}</b><span>{Array.from({ length: CONFIG.nights }, (_, i) => <i key={i} className={i < s.night ? 'past' : i === s.night ? 'now' : ''} />)}</span></>}</div>
      <span className="pair"><button className="icon" aria-label={t('chat')} hidden={!set.features.chat} aria-expanded={talk} onClick={() => setTalk(!talk)}><Icon d="M4 5h16v11H10l-5 4v-4H4ZM8 9h8M8 12h5" />{unread && <i className="dot" />}</button>
      <button className="icon" aria-label={t(muted ? 'unmute' : 'mute')} onClick={mute}><Icon d={muted ? 'M4 9v6h4l5 4V5L8 9ZM17 9l5 6M22 9l-5 6' : 'M4 9v6h4l5 4V5L8 9ZM17 8q3 4 0 8M20 5q5 7 0 14'} /></button></span>
    </div>
    <div ref={bar} dir={lay.land ? undefined : 'ltr'} className={`crewbar${P.length > 3 ? ' four' : ''}${P.length > 4 ? ' many' : ''}`} style={lay.land ? undefined : { gridTemplateColumns: `repeat(${P.length > 4 ? Math.ceil(P.length / 2) : P.length},minmax(0,1fr))` }}>{rank.map(i => P[i]).map(p => <div key={p.id} data-seat={p.id} dir="rtl" title={p.out ? t('fallen') : undefined} className={`seat${s.turn === p.id ? ' turn' : ''}${p.out ? ' out' : ''}`} style={{ '--c': COLORS[p.captain] } as React.CSSProperties}>
      <Captain c={p.captain} look={p.look} /><Lv n={p.level} /><div><b><Badge c={p.captain} /><span>{p.name}</span></b><p><Score n={m.score(p.id)} mine={p.id === me} /><span className="oil" aria-label={`${t('oil')} ${p.oil}`}><Drop />{p.oil}</span></p></div>
      {bubble?.from === p.id && !talk && (emoteOf(bubble.text) ? <span className={`bubble face ${emoteOf(bubble.text)}`}><Emote id={emoteOf(bubble.text)!} /></span> : <span className="bubble" dir="auto">{bubble.text}</span>)}
    </div>)}</div>
    <div className="water"><World m={m} options={options} chosen={sel} onPick={choose} view={view} setView={setView} turned={lay.turned} me={me} pad={lay.land || !docked ? 0 : mineClaim || mineTarget ? 138 : 74} /></div>
    <div className={`dock${docked ? '' : ' idle'}`}>
      {(mineClaim || mineTarget) && tip}
      {ph.k === 'claim' && !mineClaim && <p>{t('waiting', { p: P[ph.player].name })}</p>}
      {mineClaim && ph.k === 'claim' && <>{chips}<p className="cta">{t('pickIsland')} · {t('left', { n: ph.left })}</p></>}
      {ph.k === 'target' && !mineTarget && <p>{t('targetWait', { p: P[ph.player].name })}</p>}
      {mineTarget && <>{sel === null ? <>{chips}<p className="cta">{t(P[me].oil < 1 ? 'noOilNow' : s.night === CONFIG.nights - 1 ? 'pickLast' : 'pickTarget')}</p></> : <><p><b>{ar.islands[sel]}</b> {note}</p>
        <div className="stake"><span>{t('stake')}</span>{[1, 2, 3].map(n => <button key={n} aria-pressed={stake === n} disabled={n > P[me].oil} onClick={() => { play('tap'); setStake(n) }}>{n}<Drop /></button>)}</div></>}
        {refill && m.canRefill(me) && P[me].oil < 3 && <button className="refill" disabled={refill.busy || refill.poor} onClick={() => { wake(); refill.go() }}><Drop />{t('buyOil', { n: CONFIG.buyOil, m: CONFIG.buyCost })}</button>}
        <div className="two">{sel !== null && <button className="big hot" disabled={P[me].oil < 1} onClick={() => { play('sail'); if (req?.k === 'target') req.done({ island: sel, stake }) }}>{t('go')}</button>}<button className="ghost" onClick={() => { if (req?.k === 'target') req.done(null) }}>{t('rest')}</button></div></>}
      {ph.k === 'news' && ph.key === 'conquered' && ph.other === me && <p>{t('youFell')}</p>}
      {ph.k === 'news' && <p className="news">{t((ph.key === 'rest' ? 'rest_' : ph.key) as Key, vars(ph))}</p>}
    </div>
    {talk && <ChatPanel faces={faces} m={m} me={me} bots={!room} chat={chat} close={() => setTalk(false)} hidden={quiet} setHidden={setQuiet} />}
    {ph.k === 'banner' && <div className="banner" onClick={skip}><div>{ph.step === 'challenge' && <small>{t('night', { n: ph.night + 1, m: CONFIG.nights })}</small>}<h2>{t(ph.step)}</h2><p>{ph.step === 'challenge' && ph.night === CONFIG.nights - 1 ? t('lastNight', { n: CONFIG.points.lastNight }) : t(`${ph.step}Note`)}</p></div></div>}
    {(ph.k === 'mcq' || ph.k === 'est') && <Question m={m} ph={ph} req={req} me={me} waiting={waiting} tip={tip} flag={flag} onNext={() => { play('tap'); skip() }} />}
  </main>
}

function End({ wish, feats, climb, gain, table, m, me: my, again, menu }: { wish?: { names: string[]; mine: boolean; ask?: () => void }; feats: React.ReactNode; climb: React.ReactNode; gain: string | null; table?: TableBet; m: Board; me: number; lay: Layout; again: (() => void) | null; menu: () => void }) {
  const P = m.state.players, order = m.ranking(), win = P[order[0]], me = P[my], best = m.best(my)
  const mo = m.state.moments.filter(x => x.island !== null).sort((a, b) => b.swing - a.swing)[0]
  useEffect(() => { if (win.id === my) play('win'); else play('lose') }, [])
  const wishes = wish?.ask ? 0 : wish?.names.length ?? 0; useEffect(() => { if (wishes) { play('join'); buzz(40) } }, [wishes])
  return <main className="end">
    <header style={{ '--c': COLORS[win.captain] } as React.CSSProperties}>{lookOf(win.look).win && <Party id={lookOf(win.look).win!} />}<Captain c={win.captain} look={win.look} /><h1>{win.id === my ? t('winYou') : t('winOther', { p: win.name })}</h1>{climb}</header>
    <ol className="ranks">{order.map((id, i) => { const p = P[id], a = m.parts(id); return <li key={id} style={{ '--c': COLORS[p.captain] } as React.CSSProperties}><i>{i + 1}</i><Captain c={p.captain} look={p.look} /><div><b><Badge c={p.captain} />{p.name}<Lv n={p.level} /><Title look={p.look} /></b><small>{Math.round(m.owned(id).length / 33 * 100)}% {t('world')} · {t('lights')} {a.lands} · {t('chain')} {a.chain} · {t('oilPts')} {a.oil}{a.bonus ? ` · ${t('bonus')} ${a.bonus}` : ''}</small></div><strong>{m.score(id)}</strong></li> })}</ol>
    {feats}
    <div className="endmap"><World m={m} options={[]} chosen={null} onPick={() => {}} view="flat" fixed /></div>
    <dl><div><dt>{t('accuracy')}</dt><dd>{t('outOf', { n: me.correct, m: me.asked })}</dd></div><div><dt>{t('bestCat')}</dt><dd>{best ? t(best) : t('noBest')}</dd></div>
      {mo && <div className="wide"><dt>{t('turning')}</dt><dd>{t(mo.key as Key, { p: P[mo.player].name, o: mo.other === null ? '' : P[mo.other].name, i: ar.islands[mo.island!], n: 0, h: CONFIG.points.held, x: CONFIG.points.homeHit })}</dd></div>}</dl>
    {gain && <p className="gain" role="status"><Drop />{gain}</p>}{table && <BetBox {...table} />}
    {!!wish?.names.length && !wish.ask && <p className="cta wish" role="status">{t('wantAgain', { p: wish.names.join('، ') })}</p>}
    <div className="two stick">{wish?.ask ? <button className="big" disabled={wish.mine} onClick={wish.ask}>{t(wish.mine ? 'askedAgain' : 'askAgain')}</button> : again ? <button className="big" onClick={again}>{t('again')}</button> : <p className="cta">{t('waitHost')}</p>}<button className="ghost" onClick={menu}>{t('menu')}</button></div>
  </main>
}

