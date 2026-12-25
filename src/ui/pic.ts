import { createContext } from 'react'
/** Photos of the players in this match, by captain. Only small JPEG pictures made by our own page are accepted. */
export const Pics = createContext<Record<number, string>>({})
export const MAX_PIC = 9000
export const safePic = (v: unknown): string | undefined => (typeof v === 'string' && v.length < MAX_PIC && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(v) ? v : undefined)
/** Cuts the middle square of a photo and draws it again very small. The original file, with its place and time, never leaves the phone. */
export async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image(); img.src = url; await img.decode()
    const s = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas'); if (!s) throw new Error('empty')
    for (const [size, q] of [[128, 0.75], [112, 0.65], [96, 0.55], [80, 0.45]]) {
      c.width = c.height = size; const x = c.getContext('2d')!; x.fillStyle = '#0B2F3A'; x.fillRect(0, 0, size, size); x.imageSmoothingQuality = 'high'
      x.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size)
      const out = safePic(c.toDataURL('image/jpeg', q)); if (out) return out
    }
    throw new Error('big')
  } finally { URL.revokeObjectURL(url) }
}
