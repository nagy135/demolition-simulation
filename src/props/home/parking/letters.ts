import type { Geo, Paint } from '../../geo'

/** Strokes of each letter in a box 2 wide and 4 high, lines separated by blanks. */
const STROKES: Record<string, string> = {
  A: '00 14 20|0.4,1.4 1.6,1.4', F: '00 04 24|02 1.6,2', G: '23 1.5,4 0.5,4 03 01 0.5,0 1.5,0 21 22 12', I: '10 14', K: '00 04|24 01.8|0.7,2.3 20', L: '04 00 20', N: '00 04 20 24', O: '0.5,0 01 03 0.5,4 1.5,4 23 21 1.5,0 0.5,0',
  P: '00 04 1.5,4 2,3.5 2,2.4 1.5,1.9 0,1.9', R: '00 04 1.5,4 2,3.5 2,2.5 1.5,2 0,2|1,2 20', T: '04 24|14 10', V: '04 10 24', Y: '04 12 24|12 10', Z: '04 24 00 20', 0: '0.5,0 01 03 0.5,4 1.5,4 23 21 1.5,0 0.5,0', 5: '24 04 0,2.3 1.5,2.4 2,1.8 2,0.6 1.5,0 0,0.1',
  Á: '00 14 20|0.4,1.4 1.6,1.4|0.9,4.4 1.4,5',
}
const point = (s: string): [number, number] => (s.includes(',') ? s.split(',').map(Number) as [number, number] : [Number(s[0]), Number(s.slice(1))])

/** Capitals on the plane z, seen from +z: middle of the line, its foot, the height and the thickness of the strokes. */
export function write(g: Geo, p: Paint, text: string, x: number, y: number, z: number, h: number, t = h * 0.16, wide = 0.9) {
  const w = (h / 2) * wide, step = w + h * 0.24
  let u = x - (text.length * step - h * 0.24) / 2
  for (const c of text) {
    for (const line of STROKES[c]?.split('|') ?? []) {
      const ps = line.split(' ').map(point).map(([a, b]): [number, number] => [u + (a / 2) * w, y + (b / 4) * h])
      for (let i = 0; i + 1 < ps.length; i++) {
        const [a, b] = [ps[i], ps[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = ((b[0] - a[0]) / l) * t * 0.5, dy = ((b[1] - a[1]) / l) * t * 0.5
        g.quad(p, a[0] - dx + dy, a[1] - dy - dx, z, b[0] + dx + dy, b[1] + dy - dx, z, b[0] + dx - dy, b[1] + dy + dx, z, a[0] - dx - dy, a[1] - dy + dx, z)
      }
    }
    u += step
  }
}
