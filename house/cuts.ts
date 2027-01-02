// The two ways to cut the model open: the hill from the side, and the house from above.
import { ANNEX, CELLAR, HOUSE } from '../src/props/home/plan'
import { ATTIC, LEVEL } from '../src/props/home/flat/kit'

/** Where a cut is at first, how far it can be dragged, where it takes nothing away, and how far an arrow key moves it. */
export const CUTS: Record<'cut' | 'top', { at: number; from: number; to: number; off: number; step: number }> = {
  cut: { at: 2.15, from: -9.4, to: 14, off: 21, step: 0.5 }, // x: what lies to the right is gone
  top: { at: LEVEL + 1.4, from: CELLAR + 1.4, to: 14.9, off: 14.9, step: 0.25 }, // height: the house above it is gone
}
/** The house seen from above, which is what the second one takes away: from this height up, x and z from, x and z to. */
export const ABOVE: [y: number, x0: number, z0: number, x1: number, z1: number][] = [
  [0, -HOUSE.side - 0.15, HOUSE.rear - 0.1, HOUSE.side + 0.15, HOUSE.front + 0.15],
  [0, ANNEX - 0.15, -11.5, HOUSE.side + 0.15, HOUSE.rear], // the wing
  [9.3, -6.4, -12.4, 6.4, 1.1], // the roof reaches further out
]
/** The floors: where each begins, and the height of its name in the section. */
export const FLOORS: [name: string, y: number, label: number][] = [['Underground', CELLAR, 1.9], ['Ground floor', 3.78, 5.2], ['First floor', LEVEL, 8.2], ['Second floor', ATTIC, 11.1]]
