/** One open line to another phone. The room does not care how the line is made, so it can be tested without a network. */
export interface Link { send(o: unknown): void; close(): void; onData: (o: unknown) => void; onClose: () => void }
export const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), n => LETTERS[n % LETTERS.length]).join('')
export const cleanCode = (s: string) => [...s.toUpperCase()].filter(c => LETTERS.includes(c)).join('').slice(0, 5)
