/** The recordings everything heard is made of: public/sounds, cut and layered by tools/sounds.py. */
export interface Bank {
  // single blows, several of each
  shot: AudioBuffer[] // a charge
  echo: AudioBuffer[] // many of them coming back from the hills and houses, stereo
  slam: AudioBuffer[] // tonnes landing
  crunch: AudioBuffer[] // concrete giving way
  stone: AudioBuffer[] // single blocks
  grit: AudioBuffer[] // a handful of small stuff
  tile: AudioBuffer[]
  wood: AudioBuffer[] // beams landing
  snap: AudioBuffer[] // beams breaking
  glass: AudioBuffer[]
  metal: AudioBuffer[]
  soft: AudioBuffer[]
  // these run in circles
  roar: Loop // a building on its way down
  rubble: Loop
  trickle: Loop
  ground: Loop // felt more than heard
  air: Loop // birds, a dog some streets away
}
export interface Loop {
  buffer: AudioBuffer
  from: number
  to: number
}
type Index = Record<'mono' | 'stereo', Record<string, [number, number][]>>

const LOOPS = ['roar', 'rubble', 'trickle', 'ground', 'air']
const SEAM = 0.09 // recorded on beyond both ends of a loop

export async function loadBank(ctx: BaseAudioContext): Promise<Bank> {
  const at = `${import.meta.env.BASE_URL}sounds/`
  const get = async (f: string) => {
    const r = await fetch(at + f)
    if (!r.ok) throw new Error(`${f}: ${r.status}`)
    return r
  }
  const [index, mono, stereo] = await Promise.all([
    get('bank.json').then(r => r.json() as Promise<Index>),
    ...['mono.ogg', 'stereo.ogg'].map(f => get(f).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b))),
  ]) as [Index, AudioBuffer, AudioBuffer]
  const out: Record<string, AudioBuffer[] | Loop> = {}
  for (const [tape, sounds] of [[mono, index.mono], [stereo, index.stereo]] as const)
    for (const [name, places] of Object.entries(sounds)) {
      const loop = LOOPS.includes(name)
      const pad = loop ? SEAM : 0
      const cut = places.map(([from, long]) => {
        const a = Math.round((from - pad) * tape.sampleRate), n = Math.round((long + pad * 2) * tape.sampleRate)
        const b = new AudioBuffer({ length: n, numberOfChannels: tape.numberOfChannels, sampleRate: tape.sampleRate })
        for (let c = 0; c < tape.numberOfChannels; c++) b.copyToChannel(tape.getChannelData(c).subarray(a, a + n), c)
        return b
      })
      out[name] = loop ? { buffer: cut[0], from: pad, to: pad + places[0][1] } : cut
    }
  return out as unknown as Bank
}

/** How a street among houses at the foot of a hill answers: a few walls first, then everything else, ever duller. */
export function outdoors(ctx: BaseAudioContext, rnd: () => number): AudioBuffer {
  const sr = ctx.sampleRate, n = Math.round(sr * 2.6)
  const out = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: sr })
  const walls = Array.from({ length: 9 }, (_, i) => ({ t: 0.028 + 0.042 * i + 0.03 * rnd(), g: 0.5 * 0.8 ** i * (0.6 + 0.8 * rnd()), side: rnd() }))
  for (let c = 0; c < 2; c++) {
    const d = out.getChannelData(c)
    let a = 0, b = 0, e = 0
    for (let i = 0; i < n; i++) {
      const t = i / sr
      const w = rnd() * 2 - 1
      // three bands of noise, the higher the sooner gone
      a += 0.03 * (w - a)
      b += 0.22 * (w - b)
      const tail = a * 5 * Math.exp(-t / 0.42) + (b - a) * 1.1 * Math.exp(-t / 0.24) + (w - b) * 0.35 * Math.exp(-t / 0.09)
      d[i] = tail * 0.05 * Math.min(1, t / 0.06)
    }
    for (const { t, g, side } of walls) {
      const far = 1 - Math.exp(-0.9 / (1 + t * 14)) // walls further off sound duller
      const at = Math.round((t + (c ? 0.0004 : 0) * (side - 0.5)) * sr), long = Math.round(0.012 * sr)
      e = 0
      for (let i = 0; i < long; i++) {
        e += far * ((rnd() * 2 - 1) * Math.exp(-i / (0.0028 * sr)) - e)
        d[at + i] += e * g * (c ? 0.4 + 0.6 * side : 1 - 0.6 * side)
      }
    }
    // all of it together as strong as the sound itself
    const whole = 1 / Math.sqrt(d.reduce((sum, x) => sum + x * x, 0))
    for (let i = 0; i < n; i++) d[i] *= whole
  }
  return out
}
