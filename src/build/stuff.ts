import { MAT, type Vec3 } from '../contracts'

/** What pieces are made of. Strengths in Pa. Bonds inside a panel use `ft` and `fs`; bonds between panels of
 *  different stuff use the weaker `joint`. After cracking, `yield` is what reinforcement or fibres still carry, over
 *  an opening of `stretch` metres; negative marks fillings that must not carry the building. */
export interface Stuff {
  name: string
  mat: number
  density: number
  ft: number
  fs: number
  fc: number
  joint: number
  yield: number
  stretch: number
  /** kg of airborne dust per square metre of fresh crack */
  dust: number
  /** stiffness of joints to other stuff, relative to solid material */
  soft: number
  /** 0 concrete-like, 1 glass, 2 wood or metal: decides sound and chips */
  kind: number
  tint: Vec3
}

export const STUFF: Stuff[] = [
  { name: 'concrete', mat: MAT.CONCRETE, density: 2400, ft: 5e6, fs: 7e6, fc: 45e6, joint: 4e6, yield: 2.2e6, stretch: 0.05, dust: 1, soft: 1, kind: 0, tint: [0.8, 0.79, 0.77] },
  { name: 'partition', mat: MAT.PLASTER, density: 900, ft: 0.7e6, fs: 0.9e6, fc: 6e6, joint: 0.35e6, yield: 0, stretch: -1, dust: 2, soft: 0.15, kind: 0, tint: [0.92, 0.9, 0.86] },
  { name: 'brick', mat: MAT.BRICK, density: 1800, ft: 0.45e6, fs: 0.8e6, fc: 14e6, joint: 0.35e6, yield: 0, stretch: 0, dust: 0.7, soft: 0.6, kind: 0, tint: [0.62, 0.3, 0.22] },
  { name: 'glass', mat: MAT.GLASS, density: 2500, ft: 6e6, fs: 6e6, fc: 100e6, joint: 1.2e6, yield: 0, stretch: -1, dust: 0, soft: 0.1, kind: 1, tint: [0.75, 0.85, 0.85] },
  { name: 'wood', mat: MAT.WOOD, density: 600, ft: 18e6, fs: 9e6, fc: 25e6, joint: 1.5e6, yield: 4e6, stretch: 0.05, dust: 0.05, soft: 0.6, kind: 2, tint: [0.72, 0.55, 0.38] },
  { name: 'metal', mat: MAT.METAL, density: 2700, ft: 60e6, fs: 40e6, fc: 100e6, joint: 1.5e6, yield: 1e6, stretch: 0.05, dust: 0, soft: 0.5, kind: 2, tint: [0.85, 0.85, 0.85] },
  { name: 'tile', mat: MAT.ROOF_TILE, density: 1900, ft: 3e6, fs: 3e6, fc: 20e6, joint: 0.12e6, yield: 0, stretch: 0, dust: 0.3, soft: 0.3, kind: 0, tint: [0.6, 0.27, 0.18] },
  { name: 'steel', mat: MAT.STEEL, density: 7800, ft: 300e6, fs: 200e6, fc: 300e6, joint: 5e6, yield: 200e6, stretch: 0.3, dust: 0, soft: 1, kind: 2, tint: [0.5, 0.48, 0.46] },
  { name: 'shell', mat: MAT.CONCRETE, density: 2400, ft: 6e6, fs: 8e6, fc: 50e6, joint: 6e6, yield: 3.2e6, stretch: 0.09, dust: 0.9, soft: 1, kind: 0, tint: [0.8, 0.79, 0.77] },
  { name: 'cloth', mat: MAT.FABRIC, density: 180, ft: 3e6, fs: 3e6, fc: 3e6, joint: 0.004e6, yield: 0, stretch: 0, dust: 0.1, soft: 0.05, kind: 2, tint: [0.7, 0.66, 0.6] },
  { name: 'window', mat: MAT.GLASS, density: 480, ft: 8e6, fs: 8e6, fc: 60e6, joint: 0.25e6, yield: 0, stretch: -1, dust: 0, soft: 0.05, kind: 1, tint: [0.75, 0.85, 0.85] },
  { name: 'sheet', mat: MAT.METAL, density: 220, ft: 40e6, fs: 30e6, fc: 60e6, joint: 0.8e6, yield: 0.5e6, stretch: 0.06, dust: 0, soft: 0.2, kind: 2, tint: [0.8, 0.8, 0.8] },
  { name: 'masonry', mat: MAT.BRICK, density: 1800, ft: 0.14e6, fs: 0.215e6, fc: 10e6, joint: 0.108e6, yield: 0, stretch: 0, dust: 1.1, soft: 0.6, kind: 0, tint: [0.62, 0.3, 0.22] }, // old bricks in lime mortar
  { name: 'thin', mat: MAT.CONCRETE, density: 2400, ft: 1.8e6, fs: 2.6e6, fc: 32e6, joint: 1.8e6, yield: 0.5e6, stretch: 0.2, dust: 0.55, soft: 1, kind: 0, tint: [0.8, 0.79, 0.77] }, // shell of a cooling tower: one net of bars
  { name: 'cast', mat: MAT.CONCRETE, density: 2400, ft: 2.6e6, fs: 3.8e6, fc: 30e6, joint: 2.2e6, yield: 0.75e6, stretch: 0.07, dust: 1, soft: 1, kind: 0, tint: [0.8, 0.79, 0.77] }, // thick house walls with a net of bars on each side
  { name: 'timber', mat: MAT.WOOD, density: 600, ft: 16e6, fs: 8e6, fc: 25e6, joint: 1.8e6, yield: 0.7e6, stretch: 0.02, dust: 0.05, soft: 0.8, kind: 2, tint: [0.72, 0.55, 0.38] }, // dry roof beams: they snap
  { name: 'block', mat: MAT.CONCRETE, density: 1500, ft: 0.4e6, fs: 0.6e6, fc: 9e6, joint: 0.35e6, yield: 0, stretch: 0, dust: 1.3, soft: 0.8, kind: 0, tint: [0.72, 0.69, 0.65] }, // cinder blocks under render
  { name: 'bodywork', mat: MAT.METAL, density: 450, ft: 2.4e6, fs: 2e6, fc: 6e6, joint: 1e6, yield: 0.55e6, stretch: 0.35, dust: 0, soft: 0.12, kind: 2, tint: [0.8, 0.8, 0.8] }, // a car with all the air in it: it bends a good deal before it tears
  { name: 'hollow', mat: MAT.CONCRETE, density: 1700, ft: 0.8e6, fs: 1.2e6, fc: 11e6, joint: 0.7e6, yield: 0.14e6, stretch: 0.04, dust: 1.5, soft: 0.9, kind: 0, tint: [0.74, 0.7, 0.65] }, // blockwork filled and tied by thin bars: it cracks through as it falls and breaks up on landing
  { name: 'pantile', mat: MAT.ROOF_TILE, density: 1900, ft: 3e6, fs: 3e6, fc: 20e6, joint: 0.055e6, yield: 0, stretch: 0, dust: 0.06, soft: 0.3, kind: 0, tint: [0.6, 0.27, 0.18] }, // hung on the battens by its nib: it slides off when they tilt or bend
  { name: 'hung', mat: MAT.WOOD, density: 130, ft: 3e6, fs: 3e6, fc: 3e6, joint: 0.03e6, yield: 0.004e6, stretch: 0.03, dust: 0, soft: 0.3, kind: 2, tint: [0.72, 0.55, 0.38] }, // pictures, doors, lamps and crockery: on a hook, a hinge or nothing at all
]

export type StuffName = 'concrete' | 'partition' | 'brick' | 'glass' | 'wood' | 'metal' | 'tile' | 'steel' | 'shell' | 'cloth' | 'window' | 'sheet' | 'masonry' | 'thin' | 'cast' | 'timber' | 'block' | 'bodywork' | 'hollow' | 'pantile' | 'hung'
export const stuffId = (n: StuffName) => STUFF.findIndex(s => s.name === n)
