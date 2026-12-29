import { cook } from './grains'

self.onmessage = ({ data: sr }: MessageEvent<number>) => {
  for (const c of cook(sr)) self.postMessage(c, { transfer: c.channels.map(x => x.buffer) })
  self.postMessage(null)
}
