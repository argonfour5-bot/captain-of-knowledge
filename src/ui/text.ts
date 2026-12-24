export interface Line { id: number; from: number; text: string }
/** Plain text only: no control characters, no links, short. The server will check again when real players talk. */
export const clean = (s: string) => s.normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/(https?:\/\/|www\.)\S+/gi, '').replace(/\s+/g, ' ').trim().slice(0, 100)
