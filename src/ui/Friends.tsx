import { useEffect, useState } from 'react'
import { cleanCode } from '../net/link'
import type { GuestRoom, HostRoom, SeatInfo } from '../net/room'
import { t, type Key } from '../i18n/ar'
import { Badge, Captain, Icon } from './art'
import { Stake } from './Account'
import { Drop } from './art'
import { gameUrl } from './native'
import { Title } from './Account'
import { Hardness, Topics } from './Topics'
import { Pics } from './pic'
import { live, skipped, type Hard } from '../live'
import { Lv } from './Level'

export interface TableBet { stake: number; oil: number; on: boolean; join: (v: boolean) => void; set?: (n: number) => void }
/** The stake of the room. The host picks the amount, and each player says yes for himself. */
export const BetBox = ({ stake, oil, on, join, set }: TableBet) => (!set && !stake ? null : <section className="bet">{set ? <Stake name="room" value={stake} oil={oil} set={set} /> : <h2>{t('betTitle')}: <Drop />{stake}</h2>}
  {stake > 0 && <><p>{t('betRoom', { n: stake })}</p><button className={on ? 'ghost' : 'big'} disabled={!on && oil < stake} onClick={() => join(!on)}>{t(on ? 'betOut' : oil < stake ? 'poor' : 'betIn', { n: stake })}</button></>}</section>)

const Seats = ({ seats, size, me }: { seats: SeatInfo[]; size: number; me: number }) => <ul className="seats">
  {seats.map((s, i) => <li key={i}><Captain c={s.captain} look={s.look} /><b><Badge c={s.captain} />{s.name}{i === me ? ` (${t('you')})` : ''}<Lv n={s.level} /><Title look={s.look} /></b><small>{s.bet && <Drop />}{i === 0 ? t('host') : s.on ? t('here') : t('away')}</small></li>)}
  {Array.from({ length: Math.max(0, size - seats.length) }, (_, i) => <li key={`e${i}`} className="empty"><i /><b>{t('emptySeat')}</b><small>{t('botSeat')}</small></li>)}
</ul>

export function Gate({ code, busy, error, open, join, back }: { code: string; busy: boolean; error: Key | null; open: () => void; join: (c: string) => void; back: () => void }) {
  const [val, setVal] = useState(code)
  return <main className="room"><header><h1>{t('friends')}</h1><button className="ghost" onClick={back}>{t('menu')}</button></header>
    {error && <p className="oops" role="alert">{t(error)}</p>}
    <section><h2>{t('joinTitle')}</h2><form onSubmit={e => { e.preventDefault(); if (val.length === 5) join(val) }}><input id="code" className="code" dir="ltr" value={val} maxLength={8} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="ABC23" aria-label={t('codeLabel')} onChange={e => setVal(cleanCode(e.target.value))} /><button className="big" disabled={busy || val.length !== 5}>{t('join')}</button></form></section>
    <section><h2>{t('openTitle')}</h2><p>{t('openNote')}</p><button className="big" disabled={busy} onClick={open}>{busy ? t('connecting') : t('openRoom')}</button></section>
  </main>
}
export function HostLobby({ table, off, setOff, hard, setHard, room, code, go, back, pals }: { pals?: React.ReactNode; table?: TableBet; off: string[]; setOff: (v: string[]) => void; hard: Hard; setHard: (h: Hard) => void; room: HostRoom; code: string; go: () => void; back: () => void }) {
  const [copied, setCopied] = useState(false)
  const link = `${gameUrl()}#${code}`, text = t('invite', { c: code }) + `\n${link}`
  useEffect(() => { if (!copied) return; const i = setTimeout(() => setCopied(false), 2000); return () => clearTimeout(i) }, [copied])
  const n = room.seats.length
  return <main className="room"><header><h1>{t('yourRoom')}</h1><button className="ghost" onClick={back}>{t('closeRoom')}</button></header>
    <section className="share"><small>{t('codeLabel')}</small><output dir="ltr">{code}</output><div className="two"><a className="big" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">{t('whatsapp')}</a><button className="ghost" onClick={() => { navigator.clipboard?.writeText(text).then(() => setCopied(true), () => {}) }}>{t(copied ? 'copied' : 'copy')}</button></div></section>
    {pals}
    <Pics.Provider value={room.pics}><Seats seats={room.seats} size={room.size} me={0} /></Pics.Provider>
    <fieldset className="seg"><legend>{t('howMany')}</legend>{Array.from({ length: live().rules.maxPlayers - 1 }, (_, i) => i + 2).map(k => <label key={k}><input type="radio" name="size" checked={room.size === k} disabled={k < n} onChange={() => room.setSize(k)} /><span>{k}</span></label>)}</fieldset>
    {live().features.quick && <fieldset className="seg"><legend>{t('pace')}</legend>{[false, true].map(q => <label key={`${q}`}><input type="radio" name="pace" checked={room.quick === q} onChange={() => room.setQuick(q)} /><span>{t(q ? 'paceQuick' : 'paceFull')}</span></label>)}</fieldset>}
    <Hardness value={hard} set={setHard} />
    <Topics off={off} set={setOff} />
    {table && <BetBox {...table} />}
    <button className="big" disabled={n < 2} onClick={go}>{n < 2 ? t('waitFriends') : t('startMatch')}</button><p className="tip"><Icon d="M12 8v5M12 16v.5M12 3a9 9 0 100 18 9 9 0 000-18" />{t('hostTip')}</p>
  </main>
}
export function GuestLobby({ table, room, back }: { table?: TableBet; room: GuestRoom; back: () => void }) {
  const joining = room.status === 'joining', [slow, setSlow] = useState(false)
  useEffect(() => { setSlow(false); if (!joining) return; const i = setTimeout(() => setSlow(true), 7000); return () => clearTimeout(i) }, [joining])
  return <main className="room"><header><h1>{t('friends')}</h1><button className="ghost" onClick={back}>{t('leave')}</button></header>
    {joining ? <p className="cta" role="status">{t(!slow ? 'connecting' : room.inside ? 'hostAway' : 'slowLine')}</p> : <><p className="cta">{t('waitHost')}</p><Pics.Provider value={room.pics}><Seats seats={room.seats} size={room.size} me={room.me} /></Pics.Provider><p className="tip">{t('roomHard', { n: t(`hq_${room.hard}`) })}{room.quick && ` · ${t('paceQuick')}`}</p>{skipped(room.off).length > 0 && <p className="tip">{t('roomTopics', { n: skipped(room.off).map(c => t(c)).join('، ') })}</p>}{table && <BetBox {...table} />}</>}
  </main>
}
