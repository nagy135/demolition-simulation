/** Puts encoded pictures and sound into an MP4 file, with the table of contents first so that it plays while loading. */

export interface Sample {
  data: Uint8Array<ArrayBuffer>
  key: boolean
  /** when it is shown, in units of the track */
  at: number
}
export interface Track {
  /** units per second */
  scale: number
  /** units per sample */
  each: number
  samples: Sample[]
  /** what the decoder needs to know beforehand: avcC, or the AudioSpecificConfig */
  setup: Uint8Array
  video?: { width: number; height: number }
  audio?: { channels: number; rate: number; bitrate: number }
  /** units at the start that belong to the encoder, not to the film */
  skip?: number
  /** seconds to be played */
  seconds: number
}

type Part = number[] | Uint8Array
const u16 = (...v: number[]) => v.flatMap(x => [(x >> 8) & 255, x & 255])
const u32 = (...v: number[]) => v.flatMap(x => [(x >>> 24) & 255, (x >>> 16) & 255, (x >>> 8) & 255, x & 255])
const text = (s: string) => [...s].map(c => c.charCodeAt(0))
const join = (parts: Part[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) { out.set(p, at); at += p.length }
  return out
}
const box = (type: string, ...parts: Part[]) => {
  const body = join(parts)
  return join([u32(body.length + 8), text(type), body])
}
const full = (type: string, version: number, flags: number, ...parts: Part[]) => box(type, u32((version << 24) | flags), ...parts)
const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000)
const MOVIE = 48000 // units per second of the whole film

function picture({ video, setup }: Track) {
  const { width, height } = video!
  return box('avc1', [0, 0, 0, 0, 0, 0], u16(1), new Uint8Array(16), u16(width, height), u32(0x480000, 0x480000, 0), u16(1), new Uint8Array(32), u16(24, 0xffff),
    box('avcC', setup), box('colr', text('nclx'), u16(1, 1, 1), [0]))
}
function sound({ audio, setup }: Track) {
  const { channels, rate, bitrate } = audio!
  const tag = (id: number, ...parts: Part[]) => { const b = join(parts); return join([[id, b.length], b]) }
  return box('mp4a', [0, 0, 0, 0, 0, 0], u16(1), new Uint8Array(8), u16(channels, 16, 0, 0), u32(rate * 65536),
    full('esds', 0, 0, tag(3, u16(0), [0], tag(4, [0x40, 0x15, 0, 0, 0], u32(bitrate, bitrate), tag(5, setup)), tag(6, [2]))))
}

function trak(t: Track, id: number, offsets: number[]) {
  const { samples, scale, each, video } = t, n = samples.length
  const late = samples.map((s, i) => s.at - i * each), keys = samples.flatMap((s, i) => (s.key ? [i + 1] : []))
  // every sample is a chunk of its own
  const table = box('stbl',
    full('stsd', 0, 0, u32(1), video ? picture(t) : sound(t)),
    full('stts', 0, 0, u32(1, n, each)),
    ...(late.some(x => x) ? [full('ctts', 1, 0, u32(n), late.flatMap(x => u32(1, x)))] : []),
    ...(keys.length < n ? [full('stss', 0, 0, u32(keys.length, ...keys))] : []),
    full('stsc', 0, 0, u32(1, 1, 1, 1)),
    full('stsz', 0, 0, u32(0, n), samples.flatMap(s => u32(s.data.length))),
    full('stco', 0, 0, u32(n), offsets.flatMap(o => u32(o))))
  const long = Math.round(t.seconds * MOVIE)
  return box('trak',
    full('tkhd', 0, 3, u32(0, 0, id, 0, long, 0, 0), u16(0, video ? 0 : 1, video ? 0 : 0x100, 0), MATRIX, u32((video?.width ?? 0) * 65536, (video?.height ?? 0) * 65536)),
    box('edts', full('elst', 0, 0, u32(1, long, t.skip ?? 0, 0x10000))),
    box('mdia',
      full('mdhd', 0, 0, u32(0, 0, scale, n * each), u16(0x55c4, 0)),
      full('hdlr', 0, 0, u32(0), text(video ? 'vide' : 'soun'), new Uint8Array(12), text(video ? 'Video\0' : 'Sound\0')),
      box('minf', video ? full('vmhd', 0, 1, new Uint8Array(8)) : full('smhd', 0, 0, u32(0)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))), table)))
}

export function mp4(tracks: Track[]): Blob {
  // in the order they are played, so that nothing has to be fetched far ahead
  const all = tracks.flatMap((t, k) => t.samples.map((s, i) => ({ k, i, data: s.data, when: (i * t.each) / t.scale }))).sort((a, b) => a.when - b.when || a.k - b.k)
  const size = all.reduce((n, s) => n + s.data.length, 0)
  const head = (start: number) => {
    const offsets = tracks.map(t => new Array<number>(t.samples.length))
    for (const s of all) { offsets[s.k][s.i] = start; start += s.data.length }
    return join([
      box('ftyp', text('isom'), u32(512), text('isomiso2avc1mp41')),
      box('moov',
        full('mvhd', 0, 0, u32(0, 0, MOVIE, Math.round(Math.max(...tracks.map(t => t.seconds)) * MOVIE), 0x10000), u16(0x100, 0), u32(0, 0), MATRIX, new Uint8Array(24), u32(tracks.length + 1)),
        ...tracks.map((t, k) => trak(t, k + 1, offsets[k]))),
      u32(size + 8), text('mdat')])
  }
  return new Blob([head(head(0).length), ...all.map(s => s.data)], { type: 'video/mp4' })
}
