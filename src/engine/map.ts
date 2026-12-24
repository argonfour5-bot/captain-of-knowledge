import type { Kind } from './types'
import { CONFIG } from './config'

/** One region of the world: where its lighthouse stands and where ships drop anchor. */
export interface Island { id: number; at: [number, number]; port: [number, number]; kind: Kind }
const P = 'pearl', R = 'reef', N = 'normal'
const DATA: [number, number, number, number, Kind][] = [
  [-106, 58, -86, 59, N], [-98, 39.5, -72, 36, P], [-103, 24, -95, 23, N], [-86, 14, -77, 15, N], [-70, 5, -80, 5, N], [-52, -10, -36, -16, P], [-71, -12, -80, -14, N], [-66, -34, -57, -42, R], [-41, 70, -30, 63, R],
  [-2, 53.5, -9, 50, N], [6, 48.5, -4, 46.5, N], [-4.5, 40, -11, 39, N], [20, 43, 18, 38, N], [16, 62.5, 3, 63, N], [27, 51, 31, 44, P],
  [96, 62, 80, 74, R], [36, 39.5, 32, 43, N], [40, 33.5, 33.5, 34, P], [46, 23.5, 59, 17, N], [29, 22, 37, 22, N], [4, 29, 10, 35, N],
  [-3, 12.5, -10, 3, N], [19, 0, 8, -4, R], [38, 2, 48, -5, N], [23, -28, 14, -33, N],
  [63, 40, 51, 41, N], [78, 23, 70, 15, P], [104, 36, 123, 31, R], [139, 37.5, 144, 34, N], [102, 16, 110, 12, N], [114, -1, 119, -6, P], [134, -25, 128, -36, N], [171, -43, 166, -36, R],
]
export const ISLANDS: Island[] = DATA.map(([x, y, px, py, kind], id) => ({ id, at: [x, y], port: [px, py], kind }))
/** Land borders and sea lanes that connect the regions. */
export const ROUTES = ('0-1 0-8 0-15 1-2 1-3 1-9 1-28 2-3 3-4 4-5 4-6 5-6 5-7 5-21 6-7 7-24 7-32 8-9 8-13 9-10 9-13 10-11 10-12 10-13 10-14 11-12 11-20 12-14 12-16 13-14 13-15 14-15 14-16 15-25 15-27 15-28 '
  + '16-17 16-25 17-18 17-19 17-25 18-19 18-23 18-26 19-20 19-22 19-23 20-21 21-22 22-23 22-24 23-24 23-26 24-31 25-26 25-27 26-27 26-29 27-28 27-29 28-30 29-30 30-31 30-32 31-32').split(' ').map(r => r.split('-').map(Number) as [number, number])
export const NEXT: number[][] = ISLANDS.map(i => ROUTES.flatMap(([a, b]) => (a === i.id ? [b] : b === i.id ? [a] : [])))

export const HOMES: Record<number, number[]> = { 2: [1, 26], 3: [5, 14, 30], 4: [1, 24, 14, 30] }
export const kindOf = (id: number, homes: number[]): Kind => (homes.includes(id) ? 'home' : ISLANDS[id].kind)
export const lightsOf = (id: number, homes: number[]) => CONFIG.points[kindOf(id, homes)]
