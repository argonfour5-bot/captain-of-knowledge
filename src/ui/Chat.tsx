import { useEffect, useRef, useState } from 'react'
import type { Match } from '../engine/match'
import { ar, t } from '../i18n/ar'
import { Badge, Icon } from './art'

export interface Line { id: number; from: number; text: string }
const any = (a: string[]) => a[Math.floor(Math.random() * a.length)]
/** Plain text only: no control characters, no links, short. The server will check again when real players talk. */
export const clean = (s: string) => s.normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/(https?:\/\/|www\.)\S+/gi, '').replace(/\s+/g, ' ').trim().slice(0, 100)

export function useChat(m: Match) {
  const [lines, setLines] = useState<Line[]>([]), n = useRef(0), sent = useRef(0), timers = useRef<number[]>([])
  const add = (from: number, text: string) => setLines(l => [...l.slice(-49), { id: ++n.current, from, text }])
  const later = (ms: number, from: number, text: string) => { timers.current.push(window.setTimeout(() => add(from, text), ms)) }
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const ph = m.state.phase
  useEffect(() => {
    if (ph.k !== 'news' || Math.random() > 0.4) return
    const P = m.state.players, win = ph.player, lose = ph.other
    if (['taken', 'held', 'homeHit'].includes(ph.key) && P[win].bot) later(500, win, any(ar.botGood))
    else if (lose !== null && P[lose].bot) later(500, lose, any(ar.botBad))
  }, [ph])
  const send = (raw: string) => {
    const text = clean(raw), now = Date.now()
    if (!text || now - sent.current < 900) return false
    sent.current = now; add(0, text)
    const bots = m.state.players.filter(p => p.bot), who = bots[Math.floor(Math.random() * bots.length)]
    later(1200 + Math.random() * 1600, who.id, any(/مرحبا|سلام|اهلا|أهلا|هاي|صباح|مساء|hi|hello/i.test(text) ? ar.botHello : ar.botReply))
    return true
  }
  return { lines, send }
}

export function ChatPanel({ m, chat, close, hidden, setHidden }: { m: Match; chat: ReturnType<typeof useChat>; close: () => void; hidden: boolean; setHidden: (v: boolean) => void }) {
  const [text, setText] = useState(''), end = useRef<HTMLDivElement>(null)
  useEffect(() => { if (end.current) end.current.scrollTop = end.current.scrollHeight }, [chat.lines.length])
  return <section className="chat" aria-label={t('chat')}>
    <header><h2>{t('chat')}</h2><button className="link" onClick={() => setHidden(!hidden)}>{t(hidden ? 'showChat' : 'muteChat')}</button><button className="icon" aria-label={t('close')} onClick={close}><Icon d="M6 6l12 12M18 6L6 18" /></button></header>
    <div className="lines" ref={end} role="log">{!chat.lines.length && <p className="none">{t('chatEmpty')} {t('chatBots')}</p>}{chat.lines.filter(l => !hidden || l.from === 0).map(l => <p key={l.id} className={l.from === 0 ? 'me' : ''}><b><Badge c={m.state.players[l.from].captain} />{m.state.players[l.from].name}</b><span dir="auto">{l.text}</span></p>)}</div>
    <div className="quick">{ar.phrases.map(p => <button key={p} onClick={() => chat.send(p)}>{p}</button>)}</div>
    <form onSubmit={e => { e.preventDefault(); if (chat.send(text)) setText('') }}><input id="say" value={text} maxLength={100} placeholder={t('chatHint')} aria-label={t('chatHint')} autoComplete="off" enterKeyHint="send" onChange={e => setText(e.target.value)} /><button disabled={!text.trim()}>{t('send')}</button></form>
  </section>
}
