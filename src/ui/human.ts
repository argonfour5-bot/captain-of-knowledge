import type { Agent, AskContext } from '../engine/types'
export type Req =
  | { k: 'claim'; done: (v: number) => void }
  | { k: 'answer'; ctx: AskContext; done: (v: number) => void }
  | { k: 'estimate'; ctx: AskContext; done: (v: number) => void }
  | { k: 'target'; done: (v: { island: number; stake: number } | null) => void }
  | { k: 'guess'; a: number; b: number; done: (v: number | null) => void }
/** Turns the player's taps into the same answers a bot gives. */
export class Human implements Agent {
  req: Req | null = null
  constructor(private ping: () => void) {}
  private ask<T>(make: (done: (v: T) => void) => Req) {
    return new Promise<T>(res => { this.req = make(v => { this.req = null; res(v); this.ping() }); this.ping() })
  }
  claim() { return this.ask<number>(done => ({ k: 'claim', done })) }
  answer(_q: unknown, ctx: AskContext) { return this.ask<number>(done => ({ k: 'answer', ctx, done })) }
  estimate(_q: unknown, ctx: AskContext) { return this.ask<number>(done => ({ k: 'estimate', ctx, done })) }
  pickTarget() { return this.ask<{ island: number; stake: number } | null>(done => ({ k: 'target', done })) }
  guess(_s: unknown, a: number, b: number) { return this.ask<number | null>(done => ({ k: 'guess', a, b, done })) }
  cancel() { this.req = null }
}
