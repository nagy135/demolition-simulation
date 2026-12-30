import type { Blast, SoundTrack } from './contracts'

/** What will be heard, before anything has made a sound. */
export const silence = (frames: number, blasts: Blast[] = []): SoundTrack => ({
  blasts,
  rumble: new Float32Array(frames),
  crack: new Float32Array(frames),
  glass: new Float32Array(frames),
  wood: new Float32Array(frames),
  metal: new Float32Array(frames),
  hits: Array.from({ length: frames }, () => []),
  heavy: 32,
  center: new Float32Array(frames * 3),
})
