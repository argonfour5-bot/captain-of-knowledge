// The challenge of the day: the same ten questions for the whole world, once a day. The day changes at midnight UTC, together everywhere.
import { live } from './live'
import { seeded, shuffle } from './engine/rng'
import type { Choice } from './engine/types'
import { BANK } from './questions/ar'

const DAY = 86400000, FIRST = Math.floor(Date.UTC(2026, 11, 28) / DAY)
export const TEN = 10, QUIZ_MS = 15000
export const quizDay = (at = Date.now()) => Math.floor(at / DAY)
/** Challenge number 1 was on 28 December 2026. */
export const quizNo = (day: number) => day - FIRST + 1
export interface QuizItem { q: Choice; options: string[] }
/** Easy ones first, the hardest at the end. Every group walks through its questions, so nothing comes back before all were asked. */
const STEPS: [count: number, fits: (d: number) => boolean][] = [[4, d => d <= 1], [3, d => d === 2], [3, d => d >= 3]]
export function quizOf(day: number): QuizItem[] {
  const off = new Set(live().hidden), n = Math.max(0, day - FIRST), rng = seeded(day * 7919 + 13)
  return STEPS.flatMap(([count, fits], s) => {
    const pool = shuffle(seeded(4001 + s), BANK.mcq.filter(q => fits(q.diff)).sort((a, b) => (a.id < b.id ? -1 : 1))), out: Choice[] = []
    for (let i = 0; i < count; i++) { let at = (n * count + i) % pool.length, tries = 0; while ((off.has(pool[at].id) || !live().cats[pool[at].cat] || out.includes(pool[at])) && tries++ < pool.length) at = (at + 1) % pool.length; out.push(pool[at]) }
    return out
  }).map(q => ({ q, options: shuffle(rng, [q.right, ...q.wrong]) }))
}
export const quizPoints = (ok: boolean, left: number) => (ok ? 100 + Math.round(50 * Math.max(0, Math.min(1, left / QUIZ_MS))) : 0)
/** Oil for the whole challenge. Ten out of ten gives a little more. */
export const quizOil = (right: number) => { const r = live().rules.quiz; return right * r + (right === TEN && r ? 20 : 0) }

/** What this phone knows about today's challenge. A question counts from the moment it is shown, so starting again does not help. */
export interface QuizRun { day: number; got: number[]; paid?: boolean }
const KEY = 'cok-quiz'
export function quizRun(day = quizDay()): QuizRun {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<QuizRun>; if (v.day === day && Array.isArray(v.got)) return { day, got: v.got.slice(0, TEN).map(x => (Number.isFinite(x) ? Math.max(0, Math.min(150, +x)) : 0)), paid: v.paid === true } } catch { /* start fresh */ }
  return { day, got: [] }
}
export const keepRun = (r: QuizRun) => { try { localStorage.setItem(KEY, JSON.stringify(r)) } catch { /* private mode */ } }
export const quizSum = (r: QuizRun) => ({ right: r.got.filter(x => x > 0).length, points: r.got.reduce((a, x) => a + x, 0) })
