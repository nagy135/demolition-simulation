import type { SoundTrack, Vec3 } from '../contracts'
import { sub } from '../math'
import { Sound } from '../ui/sound'
import { mp4, type Sample, type Track } from './mp4'

const RATE = 60 // pictures per second
const HZ = 48000
/** Silence the encoder puts first, to be left out. Measured on macOS; others differ by a few hundredths of a second at most. */
const PRIMING = 2112
const STEP = 1024 // samples between two looks of the sound at the camera

export interface Shoot {
  canvas: HTMLCanvasElement
  width: number
  height: number
  /** how long the film is */
  seconds: number
  /** the moment of the simulation at a second of the film, and how fast it runs there */
  time(at: number): number
  speed(at: number): number
  /** what there is to hear, if anything */
  track?: SoundTrack
  /** see Sound.bass */
  bass: number
  camera(at: number): { eye: Vec3; target: Vec3 }
  /** puts a second of the film on the canvas; resolves when the next one may follow */
  draw(at: number): Promise<unknown>
  progress(share: number): void
  stop: AbortSignal
}

/** A film at an even pace, however long each of its pictures takes to draw. */
export async function record(shoot: Shoot): Promise<Blob> {
  const { canvas, width, height, seconds, stop, draw, progress } = shoot
  if (!('VideoEncoder' in window)) throw new Error('This browser can’t write MP4 films. Use a current Chrome or Edge.')
  const count = Math.max(1, Math.round(seconds * RATE))
  const basics = { width, height, bitrate: 24e6, framerate: RATE, avc: { format: 'avc' as const } }
  let config: VideoEncoderConfig | undefined
  for (const codec of ['avc1.64002a', 'avc1.4d402a', 'avc1.42002a']) if (!config && (await VideoEncoder.isConfigSupported({ ...basics, codec })).supported) config = { ...basics, codec }
  if (!config) throw new Error('This computer has no encoder for MP4 films of this size.')

  // the sound comes in one piece, but nobody has to wait for it to stop
  const heard = shoot.track && (await Promise.race([listen(shoot), new Promise<never>((_, no) => stop.addEventListener('abort', () => no(stop.reason), { once: true }))]))
  stop.throwIfAborted()
  const samples: Sample[] = []
  let setup: Uint8Array | undefined, failed: Error | undefined
  const encoder = new VideoEncoder({
    output(chunk, meta) {
      const d = meta?.decoderConfig?.description
      if (d) setup ??= bytes(d)
      samples.push(take(chunk, RATE))
    },
    error: e => (failed = e),
  })
  try {
    encoder.configure(config)
    canvas.width = width
    canvas.height = height
    await draw(0) // the shading of the pieces needs a picture to find itself
    for (let i = 0; i < count; i++) {
      const ready = draw(i / RATE)
      // in the same breath: afterwards the canvas is empty again
      const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / RATE), duration: Math.round(1e6 / RATE) })
      encoder.encode(frame, { keyFrame: i % (2 * RATE) === 0 })
      frame.close()
      await ready
      while (encoder.encodeQueueSize > 3 && !failed) await new Promise(r => encoder.addEventListener('dequeue', r, { once: true }))
      if (failed) throw failed
      stop.throwIfAborted()
      progress((i + 1) / count)
    }
    await encoder.flush()
    if (failed) throw failed
  } finally {
    if (encoder.state !== 'closed') encoder.close()
  }
  if (!setup) throw new Error('The encoder didn’t say how its film is to be read.')
  const video: Track = { scale: RATE, each: 1, samples, setup, video: { width, height }, seconds: count / RATE }
  return mp4(heard ? [video, { ...heard, seconds: count / RATE }] : [video])
}

const bytes = (d: AllowSharedBufferSource) => ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength).slice() : new Uint8Array(d).slice()
const take = (chunk: EncodedVideoChunk | EncodedAudioChunk, scale: number): Sample => {
  const data = new Uint8Array(chunk.byteLength)
  chunk.copyTo(data)
  return { data, key: chunk.type === 'key', at: Math.round((chunk.timestamp * scale) / 1e6) }
}

/** The same sounds as in the player, but worked out in one go instead of played. None if the browser has no encoder. */
async function listen({ track, bass, seconds, time, speed, camera, stop }: Shoot): Promise<Omit<Track, 'seconds'> | undefined> {
  const setting: AudioEncoderConfig = { codec: 'mp4a.40.2', sampleRate: HZ, numberOfChannels: 2, bitrate: 192000 }
  if (!('AudioEncoder' in window) || !(await AudioEncoder.isConfigSupported(setting)).supported) return
  const length = Math.ceil(seconds * HZ), ctx = new OfflineAudioContext(2, length, HZ)
  const sound = new Sound(ctx)
  await sound.loaded
  sound.bass = bass
  sound.setTrack(track!)
  const look = (n: number) => {
    if (n * STEP >= length) return
    void ctx.suspend((n * STEP) / HZ).then(() => {
      const at = ctx.currentTime, { eye, target } = camera(at)
      sound.update(time(at), true, speed(at), eye, sub(target, eye))
      look(n + 1)
      void ctx.resume()
    })
  }
  look(0)
  const heard = await ctx.startRendering()
  stop.throwIfAborted()
  // no click at the end
  const sides = [0, 1].map(c => heard.getChannelData(c)), fade = Math.min(length, HZ * 0.15)
  for (const s of sides) for (let i = 0; i < fade; i++) s[length - 1 - i] *= i / fade

  const samples: Sample[] = []
  let setup: Uint8Array | undefined, failed: Error | undefined
  const encoder = new AudioEncoder({
    output(chunk, meta) {
      const d = meta?.decoderConfig?.description
      if (d) setup ??= bytes(d)
      samples.push(take(chunk, HZ))
    },
    error: e => (failed = e),
  })
  encoder.configure(setting)
  const BLOCK = 4800
  for (let at = 0; at < length; at += BLOCK) {
    const n = Math.min(BLOCK, length - at), data = new Float32Array(n * 2)
    sides.forEach((s, c) => data.set(s.subarray(at, at + n), c * n))
    const block = new AudioData({ format: 'f32-planar', sampleRate: HZ, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((at / HZ) * 1e6), data })
    encoder.encode(block)
    block.close()
  }
  await encoder.flush()
  if (failed) throw failed
  encoder.close()
  if (!setup) return
  samples.forEach((s, i) => { s.at = i * 1024; s.key = true })
  return { scale: HZ, each: 1024, skip: PRIMING, samples, setup, audio: { channels: 2, rate: HZ, bitrate: setting.bitrate! } }
}

/** The film lies down or stands upright, like the window. */
export const frame = (w: number, h: number) => (w >= h ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 })
