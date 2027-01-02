import { MAT, VERTEX_STRIDE, type MeshData, type Section, type Vec3 } from '../contracts'

const STEP = 0.1 // metres between two corners along a side
const HUMUS = 0.6

/** The sides and the floor of what a section takes out of the ground when it has come to `x`. Corners and triangles are as
 *  many wherever it stands. How close the surface is goes into the tint. */
export function soil({ lo, hi, ground }: Section, x: number): MeshData | undefined {
  if (!ground) return
  const pos: number[] = [], top: number[] = [], nor: number[] = [], idx: number[] = []
  const put = (p: Vec3, n: Vec3, t: number) => { pos.push(...p); nor.push(...n); top.push(t) }
  const side = (a: [number, number], b: [number, number], n: number, normal: Vec3) => {
    const from = pos.length / 3
    for (let i = 0; i <= n; i++) {
      // a hair outside the box: heights change at once along its edges. The far sides reach a little too high, which is only
      // seen from within and leaves no gap below the lawn
      const X = a[0] + ((b[0] - a[0]) * i) / n, Z = a[1] + ((b[1] - a[1]) * i) / n, y = Math.max(lo[1], ground(X - normal[0] * 0.02, Z - normal[2] * 0.02) + (normal[0] > 0 ? -0.03 : 0.06))
      put([X, y, Z], normal, 1); put([X, Math.max(lo[1], y - HUMUS), Z], normal, 0); put([X, lo[1], Z], normal, 0)
    }
    for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const o = from + i * 3 + k; idx.push(o, o + 1, o + 3, o + 3, o + 1, o + 4) }
  }
  const deep = Math.ceil((hi[2] - lo[2]) / STEP), wide = Math.ceil((hi[0] - lo[0]) / STEP / 2)
  side([x, hi[2]], [x, lo[2]], deep, [1, 0, 0])
  side([hi[0], lo[2]], [hi[0], hi[2]], deep, [-1, 0, 0])
  side([x, lo[2]], [hi[0], lo[2]], wide, [0, 0, 1])
  side([hi[0], hi[2]], [x, hi[2]], wide, [0, 0, -1])
  const o = pos.length / 3
  for (const [X, Z] of [[x, hi[2]], [hi[0], hi[2]], [hi[0], lo[2]], [x, lo[2]]]) put([X, lo[1], Z], [0, 1, 0], 0)
  idx.push(o, o + 1, o + 2, o, o + 2, o + 3)

  const n = top.length, vertices = new ArrayBuffer(n * VERTEX_STRIDE), f = new Float32Array(vertices), s = new Int8Array(vertices), u = new Uint8Array(vertices)
  for (let i = 0; i < n; i++) {
    const b = i * VERTEX_STRIDE
    f.set(pos.slice(i * 3, i * 3 + 3), b / 4)
    s.set(nor.slice(i * 3, i * 3 + 3).map(v => v * 127), b + 16)
    u.set([MAT.DIRT, 0, 255, 128, top[i] * 255, 0, 0, 255], b + 20)
  }
  return { vertices, indices: new Uint32Array(idx) }
}
