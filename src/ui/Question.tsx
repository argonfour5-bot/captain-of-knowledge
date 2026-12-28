import { useEffect, useState } from 'react'
import type { Board } from '../engine/board'
import type { Helper, Phase } from '../engine/types'
import { CONFIG } from '../engine/config'
import { ar, t } from '../i18n/ar'
import { CAT_ICON, COLORS, Captain, Drop, HELP_ICON, Icon } from './art'
import { ArrowIn, Dial } from './Dial'
import type { Req } from './human'
import { play, say } from './sound'

function Timer({ start, limit, over, race }: { start: number; limit: number; over: boolean; race: boolean }) {
  const [, tick] = useState(0)
  useEffect(() => { if (over) return; const i = setInterval(() => tick(n => n + 1), 200); return () => clearInterval(i) }, [over, start])
  const sec = over ? 99 : Math.ceil((start + limit - performance.now()) / 1000)
  useEffect(() => { if (sec > 0 && sec <= 5) play('tick'); else if (race && !over && sec > 0) play('tock') }, [sec])
  const left = over ? 0 : Math.max(0, start + limit - performance.now())
  return <div className={`timer${left < 5000 && !over ? ' low' : ''}`} role="timer"><i style={{ transform: `scaleX(${left / limit})` }} /><b>{over ? '' : Math.ceil(left / 1000)}</b></div>
}
/** The parts of the home lighthouse that still stand. */
const Parts = ({ left }: { left: number }) => { const all = Math.max(CONFIG.walls, left); return <p className="parts" role="img" aria-label={t('wallsLeft', { n: left, m: all })}>{Array.from({ length: all }, (_, i) => <i key={i} className={i < left ? '' : 'gone'} />)}<span>{t('wallsLeft', { n: left, m: all })}</span></p> }
const nf = (n: number, year: boolean) => (year ? `${n}` : n.toLocaleString('en-US'))

export function Question({ m, ph, req, me, waiting, tip, onNext, flag }: { flag?: (q: { id: string; text: string }) => void; m: Board; ph: Extract<Phase, { k: 'mcq' | 'est' }>; req: Req | null; me: number; waiting: boolean; tip?: React.ReactNode; onNext: () => void }) {
  const [val, setVal] = useState(''), [mine, setMine] = useState<number | null>(null)
  useEffect(() => { setVal(''); setMine(null) }, [ph.q.id])
  // Here the faster captain wins when two arrows land equally close, so the captain's voice hurries everyone.
  useEffect(() => { if (ph.k === 'est' && !ph.replies) void say('fast') }, [ph.q.id])
  const P = m.state.players, over = !!ph.replies, q = ph.q
  const isle = ph.island === null ? '' : ar.islands[ph.island]
  const head = ph.k === 'est' ? (ph.mode === 'tide' ? t('tideQ') : t('tieQ', { p: P[ph.players[0]].name, o: P[ph.players[1]].name }))
    : t('challengeQ', { p: P[ph.players[0]].name, o: P[ph.players[1]].name, i: isle })
  const ctx = req?.k === 'answer' || req?.k === 'estimate' ? req.ctx : null
  const tools: Helper[] = ph.k === 'est' ? ['hourglass'] : ['spyglass', 'hourglass']
  const send = () => { if (req?.k === 'estimate' && val) { play('tap'); setMine(+val); req.done(+val) } }
  const key = (k: string) => { play('tap'); setVal(v => (k === 'x' ? v.slice(0, -1) : v.length < 8 ? (v === '0' ? k : v + k) : v)) }
  useEffect(() => {
    if (req?.k !== 'estimate') return
    const h = (e: KeyboardEvent) => { if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('x'); else if (e.key === 'Enter') send() }
    addEventListener('keydown', h); return () => removeEventListener('keydown', h)
  })
  const year = q.type === 'est' && q.unit === ''
  const guess = ph.k === 'mcq' ? ph.guesses[me] : undefined
  const winner = ph.k === 'mcq' && over ? ph.players.filter(p => ph.replies![p].value === ph.q.right) : []

  return <section className="sheet" aria-live="polite">
    {!over && tip}
    <header><span className="chip"><Icon d={CAT_ICON[q.cat]} />{t(q.cat)}</span><span className="who">{head}</span></header>
    <Timer start={ph.start} limit={ph.limit} over={over} race={ph.k === 'est'} />
    {ph.k === 'mcq' && ph.walls !== undefined && <Parts left={over && ph.replies![ph.players[0]].value === ph.q.right && ph.replies![ph.players[1]].value !== ph.q.right ? ph.walls - 1 : ph.walls} />}
    <h2>{q.text}</h2>

    {ph.k === 'mcq' && <div className="opts">{ph.q.options.map((o, i) => {
      const gone = ph.hidden[me]?.includes(i) && !over
      const state = over ? (i === ph.q.right ? 'right' : ph.players.some(p => ph.replies![p].value === i) ? 'wrong' : 'dull') : mine === i ? 'mine' : ''
      return <button key={o} className={state} disabled={gone || req?.k !== 'answer'} style={gone ? { visibility: 'hidden' } : undefined} onClick={() => { if (req?.k === 'answer') { play('arrow'); setMine(i); req.done(i) } }}>
        <span>{o}</span><em>{over && ph.players.filter(p => ph.replies![p].value === i).map((p, n) => <ArrowIn key={p} look={P[p].look} c={P[p].captain} i={n} />)}{!over && mine === i && <ArrowIn look={P[me].look} c={P[me].captain} i={0} />}{over && i === ph.q.right && <Icon d="M5 13l5 5L19 7" />}{state === 'wrong' && <Icon d="M6 6l12 12M18 6L6 18" />}</em>
      </button>
    })}</div>}

    {ph.k === 'est' && !over && <div className="est">
      {ph.players.includes(me) ? <>
        <output>{mine !== null ? nf(mine, year) : val ? nf(+val, year) : '?'}<small>{ph.q.unit}</small></output>
        <div className="keys">{['1', '2', '3', '4', '5', '6', '7', '8', '9', 'x', '0'].map(k => <button key={k} disabled={req?.k !== 'estimate'} aria-label={k === 'x' ? t('erase') : k} onClick={() => key(k)}>{k === 'x' ? <Icon d="M9 5h11v14H9L3 12ZM12 9l5 6M17 9l-5 6" /> : k}</button>)}
          <button className="ok" disabled={req?.k !== 'estimate' || !val} onClick={send}>{t('confirm')}</button></div>
      </> : null}
    </div>}

    {ph.k === 'est' && over && <Dial m={m} ph={ph} fmt={n => nf(n, year)} />}

    {over ? <div className="fact"><p>{ph.k === 'mcq' && ph.players.includes(me) && <b>{ph.replies![me].value === null ? t('late') : ph.replies![me].value === ph.q.right ? t('yes') : t('no')}. </b>}
      {ph.k === 'mcq' && guess !== undefined && winner.length === 1 && <b>{guess === winner[0] ? t('guessOk') : t('guessNo')}. </b>}{q.fact}</p><button disabled={waiting} onClick={onNext}>{t(waiting ? 'waitAll' : 'next')}</button>{flag && <button className="link flag" onClick={() => flag({ id: q.id, text: q.text })}>{t('flagQ')}</button>}</div>
      : <footer>
        {ctx && tools.map(h => <button key={h} className="tool" disabled={!ctx.can(h)} onClick={() => { play('helper'); ctx.use(h) }}><Icon d={HELP_ICON[h]} /><span>{t(h)}<small>{t(`${h}Note`, { n: CONFIG.hourglassMs / 1000 })}</small></span><span className="cost">{CONFIG.helperCost[h]}<Drop /></span></button>)}
        {req?.k === 'guess' && <div className="guess"><p>{t('guess')}</p>{[req.a, req.b].map(p => <button key={p} style={{ borderColor: COLORS[P[p].captain] }} onClick={() => { play('tap'); req.done(p) }}><Captain c={P[p].captain} look={P[p].look} />{P[p].name}</button>)}</div>}
        {!ctx && req?.k !== 'guess' && <div className="wait">{guess !== undefined ? t('guessed', { p: P[guess].name }) : mine !== null ? t('answered') : ''}<span>{ph.players.map(p => <i key={p} className={ph.done.includes(p) ? 'in' : ''}><Captain c={P[p].captain} look={P[p].look} /></i>)}</span></div>}
      </footer>}
  </section>
}
