import { useEffect, useRef, useState } from 'react'
import type { Board } from '../engine/board'
import { clean, type Line } from './text'
import { t } from '../i18n/ar'
import { live, mask, useLive } from '../live'
import { Badge, Icon } from './art'
import { FREE, emoteOf, emoteText, itemName } from '../shop'
import { Emote } from './shopart'

const any = (a: string[]) => a[Math.floor(Math.random() * a.length)]
export interface Talk { lines: Line[]; send: (text: string) => boolean }
/** Practice chat: the computer captains answer with ready lines. In a room the lines come from the friends. */
export function useChat(m: Board, room?: Talk): Talk {
  const [lines, setLines] = useState<Line[]>([]), n = useRef(0), sent = useRef(0), timers = useRef<number[]>([])
  const add = (from: number, text: string) => setLines(l => [...l.slice(-49), { id: ++n.current, from, text }])
  const later = (ms: number, from: number, text: string) => { timers.current.push(window.setTimeout(() => add(from, text), ms)) }
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const ph = m.state.phase
  useEffect(() => {
    if (room || ph.k !== 'news' || Math.random() > 0.4) return
    const P = m.state.players, win = ph.player, lose = ph.other
    if (['taken', 'held', 'homeHit', 'siegeHeld', 'conquered'].includes(ph.key) && P[win].bot) later(500, win, any(live().lists.botGood))
    else if (lose !== null && P[lose].bot) later(500, lose, any(live().lists.botBad))
  }, [ph])
  const send = (raw: string) => {
    const face = emoteOf(raw), text = face ? raw : mask(clean(raw)), now = Date.now()
    if (!text || now - sent.current < 900) return false
    sent.current = now; add(0, text)
    const bots = m.state.players.filter(p => p.bot), who = bots[Math.floor(Math.random() * bots.length)]
    later(1200 + Math.random() * 1600, who.id, face ? emoteText(any(FREE)) : any(/مرحبا|سلام|اهلا|أهلا|هاي|صباح|مساء|hi|hello/i.test(text) ? live().lists.botHello : live().lists.botReply))
    return true
  }
  return room ?? { lines, send }
}

export function ChatPanel({ faces, m, me, bots, chat, close, hidden, setHidden }: { faces: string[]; m: Board; me: number; bots: boolean; chat: Talk; close: () => void; hidden: boolean; setHidden: (v: boolean) => void }) {
  const set = useLive(), [text, setText] = useState(''), end = useRef<HTMLDivElement>(null)
  useEffect(() => { if (end.current) end.current.scrollTop = end.current.scrollHeight }, [chat.lines.length])
  return <section className="chat" aria-label={t('chat')}>
    <header><h2>{t('chat')}</h2><button className="link" onClick={() => setHidden(!hidden)}>{t(hidden ? 'showChat' : 'muteChat')}</button><button className="icon" aria-label={t('close')} onClick={close}><Icon d="M6 6l12 12M18 6L6 18" /></button></header>
    <div className="lines" ref={end} role="log">{!chat.lines.length && <p className="none">{t('chatEmpty')} {bots && t('chatBots')}</p>}{chat.lines.filter(l => !hidden || l.from === me).map(l => <p key={l.id} className={l.from === me ? 'me' : ''}><b><Badge c={m.state.players[l.from].captain} />{m.state.players[l.from].name}</b>{emoteOf(l.text) ? <Emote id={emoteOf(l.text)!} /> : <span dir="auto">{l.text}</span>}</p>)}</div>
    <div className="faces">{faces.map(f => <button key={f} aria-label={itemName(f)} onClick={() => { if (chat.send(emoteText(f))) close() }}><Emote id={f} /></button>)}</div>
    <div className="quick">{set.lists.phrases.map(p => <button key={p} onClick={() => chat.send(p)}>{p}</button>)}</div>
    {set.features.freeText && <form onSubmit={e => { e.preventDefault(); if (chat.send(text)) setText('') }}><input id="say" value={text} maxLength={100} placeholder={t('chatHint')} aria-label={t('chatHint')} autoComplete="off" enterKeyHint="send" onChange={e => setText(e.target.value)} /><button disabled={!text.trim()}>{t('send')}</button></form>}
  </section>
}
