/**
 * What the parts of the program agree on. Units are metres, kilograms and seconds, at true scale.
 * Y is up, the ground is y = 0, scenes are centred on the origin. Every body starts unrotated, so "rest space" is
 * world space at t = 0 for everybody.
 */

/** Recorded frames per second. Playback interpolates between them. */
export const FPS = 30

/** Bytes per vertex. One layout for everything solid: fragments of the building as well as the surroundings.
 *
 *  0  float32x3 position  relative to the body's centre of mass, in rest space (body 0 is the world: world position)
 * 12  uint32    body      index into the pose buffer; 0 never moves
 * 16  snorm8x4  normal    xyz, w spare
 * 20  uint8x4   surface   x material (MAT), y flags (FLAG), z ambient occlusion 0..255, w random 0..255 per piece
 * 24  unorm8x4  tint      sRGB colour, multiplies the material's own colour; a spare
 * 28  float16x2 uv        metres along the surface; most materials ignore it and are mapped triplanar in rest space
 */
export const VERTEX_STRIDE = 32

export const VERTEX_LAYOUT: GPUVertexBufferLayout = {
  arrayStride: VERTEX_STRIDE,
  attributes: [
    { shaderLocation: 0, offset: 0, format: 'float32x3' },
    { shaderLocation: 1, offset: 12, format: 'uint32' },
    { shaderLocation: 2, offset: 16, format: 'snorm8x4' },
    { shaderLocation: 3, offset: 20, format: 'uint8x4' },
    { shaderLocation: 4, offset: 24, format: 'unorm8x4' },
    { shaderLocation: 5, offset: 28, format: 'float16x2' },
  ],
}

/** Materials the renderer knows. */
export const MAT = {
  CONCRETE: 0, // cast concrete, structural
  PLASTER: 1, // painted render on walls, tinted
  BRICK: 2, // a single fired brick (each brick is its own geometry)
  BRICKWORK: 3, // wall surface with bricks and mortar as a pattern, for surroundings
  GLASS: 4,
  METAL: 5, // painted or coated metal, tinted
  STEEL: 6, // bare or rusty steel, rebar, chains, the wrecking ball
  WOOD: 7,
  ROOF_TILE: 8,
  ASPHALT: 9,
  PAVING: 10,
  GRASS: 11,
  DIRT: 12,
  FOLIAGE: 13,
  BARK: 14,
  FABRIC: 15,
  RUBBER: 16,
  GLOW: 17, // emits its tint, for signs and lamps
  ROAD_PAINT: 18,
  MORTAR: 19,
  RENDER: 20, // coloured render, fresh and even
  PEBBLE: 21, // slabs of washed gravel
  LITTER: 22, // ground under fallen leaves
  CLINKER: 23, // facing bricks of a pale rose, as a pattern
  // what rooms are furnished with. The renderer keeps five bits for a material, so 31 is the last one
  WALL: 24, // paint on an inner wall, and anything else smooth and dull, tinted
  GRAIN_X: 25, // planed and oiled wood, its grain along x, y or z of the piece at rest
  GRAIN_Y: 26,
  GRAIN_Z: 27,
  CHROME: 28, // polished or brushed metal, tinted
  GLAZE: 29, // enamel, porcelain, lacquer, tinted
  TILE: 30, // stoneware with a dull shine, tinted
} as const

export const FLAG = {
  /** A face that was inside the material and only shows once it breaks: rough, unpainted, aggregate visible. */
  BROKEN: 1,
  /** Leaves and grass blades: lit from both sides, some light shines through. */
  THIN: 2,
} as const

/** Pose buffer read by the vertex shaders, one per body, already interpolated for the moment being drawn. 32 bytes.
 *  struct Pose { pos: vec3f, coat: f32, q: vec4f }   coat: 0 clean .. 1 covered in grey dust */
export const POSE_STRIDE = 32
/** Rest buffer: vec4f per body: rest centre of mass, bounding radius. pos_rest = vertex.position + rest[body].xyz */

export type Vec3 = [number, number, number]

export interface MeshData {
  vertices: ArrayBuffer // VERTEX_STRIDE each
  indices: Uint32Array
}

export interface Camera {
  eye: Vec3
  target: Vec3
  /** vertical field of view in radians */
  fov: number
}

/** The place around the building. */
export interface Look {
  /** a sky known to the renderer, see SKIES in src/render */
  sky: string
  /** turns the sky about the vertical, radians */
  skyTurn?: number
  /** light in the rooms as they stand, a file of public/light, see src/light.ts */
  rooms?: string
  /** scales the sun and sky together */
  exposure?: number
  /** metres of clear air until haze takes 63 % of the light */
  visibility?: number
}

/** Physics hands these two buffers to the dust solver, vec4f per body, updated every recorded frame.
 *  bodyPos: centre of mass xyz, bounding radius.  bodyVel: velocity xyz, solid volume in m^3 (0 for things that do
 *  not push air).
 *  Emitters: { count: atomic<u32>, pad x3 } then { pos: vec3f, mass: f32, vel: vec3f, radius: f32 } [EMITTERS].
 *  mass is kilograms of airborne dust released during this frame within radius of pos; count can exceed EMITTERS,
 *  clamp it. */
export const EMITTERS = 32768
export interface DustInputs {
  bodies: number
  bodyPos: GPUBuffer
  bodyVel: GPUBuffer
  emitters: GPUBuffer
}

/** World box in which dust is simulated. */
export interface DustDomain {
  min: Vec3
  cells: Vec3 // multiples of 8
  cell: number // metres
  /** m/s, 10 m above the ground */
  wind?: Vec3
  /** scattering colour of the dust, linear; concrete is pale grey, brick is warmer */
  albedo?: Vec3
  /** Closed rooms among the surroundings, two at most. The grid is too coarse for their walls, so no dust is drawn in
   *  there. `max` is the highest corner, `rise` how much the roof rises for each metre of x. */
  rooms?: { min: Vec3; max: Vec3; rise: number }[]
  /** how much of the fine billows is added that the simulation is too coarse for, 0 .. 1 */
  rough?: number
  /** how much darker it is inside and between the billows, 0 .. 1 */
  gloom?: number
  /** what this cloud does differently from the others, see TUNING */
  tuning?: Record<string, number>
}

/** What the dust makes available for drawing one moment. density: extinction per metre. light: r = sun transmittance,
 *  g = sky visibility. Both are 3D textures over [min, min + cells * cell]. */
export interface DustView {
  density: GPUTextureView
  light: GPUTextureView
  uniforms: GPUBuffer
}

/** Things that can be heard, known once a frame has been simulated. */
export interface Blast {
  time: number
  pos: Vec3
  /** kilograms of explosive */
  charge: number
  /** which way it bursts out of a wall, a unit vector; none: all around */
  out?: Vec3
  /** it stands free in a room, all of its flash gets out */
  open?: boolean
}
/** Something heavy landing, with all that lands together with it. */
export interface Hit {
  pos: Vec3
  /** kilojoules */
  energy: number
  /** kilograms */
  mass: number
  kind: 'stone' | 'tile' | 'wood' | 'metal' | 'glass' | 'soft'
}
export interface SoundTrack {
  blasts: Blast[]
  /** per recorded frame, 0.. (about 1 at the height of a big collapse) */
  rumble: Float32Array // energy lost in impacts
  crack: Float32Array // concrete or brick breaking
  glass: Float32Array // glass breaking
  wood: Float32Array // timber breaking
  metal: Float32Array // steel and tin tearing
  /** the heaviest blows of each frame, strongest first */
  hits: Hit[][]
  /** kilojoules of what counts as a heavy blow here: whoever records a hotel stands further back than at a house */
  heavy: number
  /** where it mostly comes from, xyz per frame */
  center: Float32Array
  /** something heard from the beginning on that no blow explains */
  engine?: Engine
}
/** One channel of sound and roughly where it comes from. */
export interface Engine { samples: Float32Array<ArrayBuffer>; rate: number; pos: Vec3 }

// ---------------------------------------------------------------------------------------------------------------
// Drawing

/** Small debris, too small to be simulated as solid bodies. Buffer of { pos: vec3f, size: f32, q: vec4f }, one per
 *  chip, for the moment being drawn; size is the longest side in metres, 0 = not there. look: u32 per chip,
 *  MAT | random << 24. */
export interface Chips {
  poses: GPUBuffer
  look: GPUBuffer
  count: number
}

export interface Flash {
  pos: Vec3
  /** 1 at the peak of one ordinary charge */
  strength: number
}

/** What the dust pass gets from the renderer. It blends over `color` after all solids are drawn. */
export interface DustTarget {
  color: GPUTextureView // rgba16float, scene radiance, attach with loadOp 'load'
  depth: GPUTextureView // r32float texture_2d<f32>, reversed-z depth of the nearest solid, 0 = sky
  /** Pixels on an edge show two distances. color: the light from beyond the edge that is contained in the picture, and
   *  its share; depth: that of all four samples. */
  behind: { color: GPUTextureView; depth: GPUTextureView }
  width: number
  height: number
  camera: Camera
  matrices: import('./math').CameraMatrices
  sunDir: Vec3 // towards the sun
  sunColor: Vec3 // linear irradiance on a surface facing the sun
  skyColor: Vec3 // linear mean radiance of the sky dome
  groundColor: Vec3 // linear mean radiance of the lit ground
  /** Sun depth map that covers the whole scene: texture_depth_2d, depth 0 near the sun .. 1. Compare with
   *  (matrix * world).z at uv = xy * (0.5, -0.5) + 0.5. */
  shadow: { map: GPUTextureView; matrix: import('./math').Mat4 }
  flashes: Flash[]
  /** burning gas, see src/blast/fire.ts */
  fires?: Float32Array<ArrayBuffer>
}

export interface DustPainter {
  draw(enc: GPUCommandEncoder, t: DustTarget): void
}

/** What a cross section can take away: a plane slides through this box from its right side (x) to the left, and whatever lies
 *  to the right of it is gone. */
export interface Section {
  lo: Vec3
  hi: Vec3
  /** height of the ground where the box reaches below it */
  ground?: (x: number, z: number) => number
}

export interface DrawFrame {
  camera: Camera
  /** a cross section that has come to x = `at` */
  section?: { box: Section; at: number }
  poses: GPUBuffer
  rest: GPUBuffer
  time: number
  dust?: { view: DustView; painter: DustPainter }
  chips?: Chips
  flashes: Flash[]
  fires?: Float32Array<ArrayBuffer>
  sparks?: { draw(enc: GPUCommandEncoder, t: { color: GPUTextureView; depth: GPUTextureView; width: number; height: number; matrices: import('./math').CameraMatrices; eye: Vec3; fov: number }): void }
  fallout?: Fallout
  /** given when the charges that have not gone off yet are to be shown */
  charges?: Charges
}

/** Buffer of { place in its piece: vec3f, seconds, piece: u32, 3 unused }, one per charge. */
export interface Charges {
  buffer: GPUBuffer
  count: number
}

/** Dust that settles on the surroundings: it falls densest along a line on the ground (x, z). */
export interface Fallout {
  from: [number, number]
  to: [number, number]
  /** seconds into the recording at which the cloud sets off, and how long the dust takes to settle */
  start: number
  lasts: number
  /** metres after which little is left */
  reach: number
  /** 1 covers everything close by */
  strength: number
}

// ---------------------------------------------------------------------------------------------------------------
// Player

export interface SceneCard {
  id: string
  name: string
  /** one short sentence */
  blurb: string
  preview?: string
}

export interface PlayerState {
  duration: number
  /** seconds simulated so far */
  ready: number
  time: number
  playing: boolean
  speed: number
  sound: boolean
  /** the cloud can be left out to see what happens inside it */
  dust: boolean
  /** marks where the charges sit until they go off */
  charges: boolean
  /** shown while something is being prepared, e.g. "Cutting 41,000 pieces" */
  busy?: string
}

export interface PlayerActions {
  scene(id: string): void
  /** another way to place the charges */
  pattern(id: string): void
  seek(time: number): void
  play(on: boolean): void
  speed(x: number): void
  view(name: string): void
  sound(on: boolean): void
  dust(on: boolean): void
  charges(on: boolean): void
}
