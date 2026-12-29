import './style.css'
import { FPS, type PlayerActions, type PlayerState, type SceneCard, type SoundTrack } from '../contracts'
import { clamp, rng } from '../math'

const SPEEDS: [number, string, string][] = [
  [1, '1×', 'Real time'],
  [1 / 2, '1/2', 'Half speed'],
  [1 / 4, '1/4', 'Quarter speed'],
  [1 / 8, '1/8', 'Eighth speed'],
]

const icon = (d: string, fill = false) =>
  `<svg viewBox="0 0 20 20" aria-hidden="true" class="${fill ? 'solid' : ''}"><path d="${d}"/></svg>`
const ICON = {
  play: icon('M6 3.5v13l10.5-6.5z', true),
  pause: icon('M5 3.5h3.6v13H5zM11.4 3.5H15v13h-3.6z', true),
  sound: icon('M3 7.8v4.4h2.8L10 15.7V4.3L5.8 7.8zM12.8 7.4a3.6 3.6 0 0 1 0 5.2M15 5a7 7 0 0 1 0 10'),
  mute: icon('M3 7.8v4.4h2.8L10 15.7V4.3L5.8 7.8zM13 7.9l4.2 4.2M17.2 7.9L13 12.1'),
  dust: icon('M5.6 15.5a3.1 3.1 0 0 1-.5-6.2A4.6 4.6 0 0 1 14 8.2a3.7 3.7 0 0 1 .6 7.3zM7.5 12.4h2M11 10.6h1.8'),
  hide: icon('M2.5 10S5.3 5.2 10 5.2 17.5 10 17.5 10 14.7 14.8 10 14.8 2.5 10 2.5 10zM4 16L16 4'),
  full: icon('M3.5 7.5v-4h4M12.5 3.5h4v4M16.5 12.5v4h-4M7.5 16.5h-4v-4'),
  unfull: icon('M7.5 3.5v4h-4M16.5 7.5h-4v-4M12.5 16.5v-4h4M3.5 12.5h4v4'),
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, attrs: Record<string, string> = {}, ...kids: (Node | string)[]) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  for (const k in attrs) e.setAttribute(k, attrs[k])
  e.append(...kids)
  return e
}

export class UI {
  private box = el('div', 'ui')
  private cards: HTMLButtonElement[] = []
  private sceneId = ''
  private views = el('div', 'views', { role: 'group', 'aria-label': 'Camera' })
  private speeds: HTMLButtonElement[] = []
  private play: HTMLButtonElement
  private sound: HTMLButtonElement
  private dust: HTMLButtonElement
  private now = el('span', 'now')
  private total = el('span', 'total')
  private line = el('div', 'line', { role: 'slider', tabindex: '0', 'aria-label': 'Time', 'aria-valuemin': '0' })
  private trace = el('canvas', '')
  private ready = el('div', 'ready')
  private played = el('div', 'played')
  private head = el('div', 'head')
  private note = el('div', 'note')
  private status = el('div', 'sr', { role: 'status' })
  private width = 0
  private track: SoundTrack | null = null
  private s: PlayerState = { duration: 0, ready: -1, time: -1, playing: false, speed: 0, sound: false, dust: true }
  /** Where things stand after the last action, which may be newer than the last picture. */
  private at = { time: 0, playing: false, sound: false, dust: true }
  private drawn = { ready: -1, width: 0 }
  private spoken = 0
  private scrubbing = false
  private resume = false
  private clean = false
  private idle = 0

  constructor(root: HTMLElement, private scenes: SceneCard[], views: string[], private actions: PlayerActions) {
    const nav = el('nav', 'scenes', { 'aria-label': 'Scenes' })
    scenes.forEach((c, i) => {
      const b = this.button('scene', `${c.blurb}${i < 9 ? ` (${i + 1})` : ''}`, () => this.pick(i))
      if (c.preview) b.append(el('img', '', { src: c.preview, alt: '', draggable: 'false' }))
      b.append(el('span', 'words', {}, el('span', 'name', {}, c.name), el('span', 'blurb', {}, c.blurb)))
      nav.append(b)
      this.cards.push(b)
    })

    const speeds = el('div', 'speeds', { role: 'group', 'aria-label': 'Speed' })
    for (const [x, text, label] of SPEEDS) {
      const b = this.button('', label, () => actions.speed(x))
      b.setAttribute('aria-label', label)
      b.append(text)
      speeds.append(b)
      this.speeds.push(b)
    }

    this.sound = this.button('icon', 'Sound (M)', () => this.mute())
    this.sound.setAttribute('aria-label', 'Sound')
    const hide = this.button('icon', 'Hide the controls (H)', () => this.hide(true), ICON.hide)
    const full = this.button('icon', 'Full screen (F)', () => this.fullscreen(), ICON.full)
    full.hidden = !document.fullscreenEnabled
    document.addEventListener('fullscreenchange', () => {
      full.innerHTML = document.fullscreenElement ? ICON.unfull : ICON.full
      label(full, document.fullscreenElement ? 'Leave full screen (F)' : 'Full screen (F)')
    })
    this.dust = this.button('icon', 'Dust (D)', () => this.actions.dust(!this.at.dust), ICON.dust)
    const tools = el('div', 'tools', {}, this.sound, this.dust, hide, full)

    this.play = this.button('icon play', '', () => this.toggle())
    this.line.append(this.trace, el('div', 'rail'), this.ready, this.played, this.note, this.head)
    const clock = el('div', 'clock', { 'aria-hidden': 'true' }, this.now, this.total)
    const player = el('div', 'player', {}, this.play, this.line, clock)
    this.box.append(nav, el('div', 'deck', {}, this.views, speeds, tools, player), this.status)
    root.append(this.box)

    this.setViews(views)
    this.listen()
  }

  setScene(id: string) {
    this.sceneId = id
    this.scenes.forEach((c, i) => {
      const b = this.cards[i]
      if (c.id !== id) return b.removeAttribute('aria-current')
      b.setAttribute('aria-current', 'true')
      const nav = b.parentElement!
      nav.scrollTo({ left: b.offsetLeft - (nav.clientWidth - b.offsetWidth) / 2, behavior: calm() ? 'auto' : 'smooth' })
    })
  }

  /** `current` marks the view the camera is in at the start, if any. */
  setViews(names: string[], current?: string) {
    this.views.replaceChildren(
      ...names.map(n => {
        const b = this.button('', `Camera: ${n}`, () => {
          this.markView(b)
          this.actions.view(n)
        })
        b.append(n)
        b.setAttribute('aria-pressed', String(n === current))
        return b
      }),
    )
    this.views.hidden = !names.length
  }

  /** Optional: draws the scene's shaking along the timeline as it becomes known. */
  setTrack(track: SoundTrack | null) {
    this.track = track
    this.drawn.ready = -1
  }

  update(state: PlayerState) {
    const o = this.s
    const n = state
    const known = clamp(n.duration ? n.ready / n.duration : 0, 0, 1)
    const at = clamp(n.duration ? n.time / n.duration : 0, 0, 1)
    const resized = this.drawn.width !== this.width
    if (n.duration !== o.duration) {
      this.total.textContent = ` / ${n.duration.toFixed(1)} s`
      this.line.setAttribute('aria-valuemax', n.duration.toFixed(2))
    }
    const fresh = n.ready !== o.ready || n.duration !== o.duration
    if (fresh) this.ready.style.transform = `scaleX(${known})`
    if (n.time !== o.time || n.duration !== o.duration || resized) {
      this.played.style.transform = `scaleX(${at})`
      this.head.style.transform = `translateX(${(at * this.width).toFixed(2)}px)`
      const text = n.time.toFixed(2)
      if (this.now.textContent !== text) this.now.textContent = text
      const t = performance.now()
      if (!n.playing || t - this.spoken > 500) {
        this.spoken = t
        this.line.setAttribute('aria-valuenow', text)
        this.line.setAttribute('aria-valuetext', `${text} of ${n.duration.toFixed(1)} seconds`)
      }
    }
    if (fresh || n.busy !== o.busy || resized) {
      const text = n.busy ?? (known < 1 ? `Simulating, ${Math.floor(known * 100)} %` : '')
      if (this.note.textContent !== text) this.note.textContent = text
      // Sits in the empty part of the bar; near the end there is neither room nor need for it.
      const room = (1 - known) * this.width
      this.note.style.transform = `translateX(${(known * this.width + 10).toFixed(1)}px)`
      this.note.style.maxWidth = `${Math.max(0, room - 14).toFixed(0)}px`
      this.note.style.opacity = room > 110 ? '1' : '0'
      const say = n.busy ?? (known < 1 ? 'Simulating' : 'Ready')
      if (this.status.textContent !== say) this.status.textContent = say
    }
    const playing = this.scrubbing ? this.resume : n.playing
    if (this.play.dataset.on !== String(playing)) {
      this.play.dataset.on = String(playing)
      this.play.innerHTML = playing ? ICON.pause : ICON.play
      label(this.play, playing ? 'Pause (Space)' : 'Play (Space)')
    }
    if (n.speed !== o.speed) SPEEDS.forEach(([x], i) => this.speeds[i].setAttribute('aria-pressed', String(Math.abs(x - n.speed) < 1e-3)))
    if (n.sound !== o.sound || !this.sound.firstChild) {
      this.sound.innerHTML = n.sound ? ICON.sound : ICON.mute
      this.sound.setAttribute('aria-pressed', String(n.sound))
    }
    if (n.dust !== o.dust || !this.dust.hasAttribute('aria-pressed')) this.dust.setAttribute('aria-pressed', String(n.dust))
    Object.assign(o, n)
    o.busy = n.busy
    this.at.time = n.time
    this.at.playing = n.playing
    this.at.sound = n.sound
    this.at.dust = n.dust
    if (this.drawn.ready !== n.ready || resized) this.drawTrace()
  }

  fail(message: string) {
    this.box.classList.add('failed')
    this.hide(false)
    this.box.querySelector('.fail')?.remove()
    const reload = this.button('', '', () => location.reload())
    reload.append('Reload the page')
    this.box.append(el('div', 'fail', { role: 'alert' }, el('p', '', {}, message), reload))
  }

  // -------------------------------------------------------------------------------------------------------------

  private button(cls: string, title: string, act: () => void, html = '') {
    const b = el('button', cls, { type: 'button' })
    if (title) label(b, title, cls.startsWith('icon'))
    b.innerHTML = html
    b.addEventListener('click', e => {
      // After a click with the mouse the space bar must mean play again, not this button.
      if (e.detail > 0) b.blur()
      act()
    })
    return b
  }

  private pick(i: number) {
    const c = this.scenes[i]
    if (c && c.id !== this.sceneId) this.actions.scene(c.id)
  }

  private toggle() {
    this.run(!this.at.playing)
  }

  private run(on: boolean) {
    this.at.playing = on
    this.actions.play(on)
  }

  private mute() {
    this.at.sound = !this.at.sound
    this.actions.sound(this.at.sound)
  }

  private seek(t: number) {
    t = clamp(t, 0, Math.min(this.s.ready, this.s.duration))
    if (t === this.at.time) return
    this.at.time = t
    this.actions.seek(t)
  }

  private markView(b: Element | null) {
    for (const v of this.views.children) if (v.getAttribute('aria-pressed') !== String(v === b)) v.setAttribute('aria-pressed', String(v === b))
  }

  private hide(on: boolean) {
    if (on === this.clean) return
    this.clean = on
    this.box.classList.toggle('off', on)
    this.rest()
  }

  /** With the controls hidden the pointer goes too, once it rests. */
  private rest() {
    clearTimeout(this.idle)
    document.documentElement.classList.remove('ui-still')
    if (this.clean) this.idle = window.setTimeout(() => document.documentElement.classList.add('ui-still'), 1200)
  }

  private fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen()
    else document.documentElement.requestFullscreen?.().catch(() => {})
  }

  private listen() {
    new ResizeObserver(() => (this.width = this.line.clientWidth)).observe(this.line)

    const line = this.line
    const to = (e: PointerEvent) => {
      const r = line.getBoundingClientRect()
      this.seek(((e.clientX - r.left) / r.width) * this.s.duration)
    }
    line.addEventListener('pointerdown', e => {
      if (e.button || !this.s.duration) return
      line.setPointerCapture(e.pointerId)
      this.resume = this.at.playing
      this.scrubbing = true
      line.classList.add('held')
      if (this.resume) this.run(false)
      to(e)
    })
    line.addEventListener('pointermove', e => this.scrubbing && to(e))
    line.addEventListener('lostpointercapture', () => {
      if (!this.scrubbing) return
      this.scrubbing = false
      line.classList.remove('held')
      if (this.resume) this.run(true)
    })

    window.addEventListener('keydown', e => this.key(e))

    // Moving the camera by hand leaves the named view; a click on the bare picture brings hidden controls back.
    let from: [number, number] | null = null
    const outside = (e: Event) => !this.box.contains(e.target as Node)
    window.addEventListener('pointerdown', e => (from = outside(e) ? [e.clientX, e.clientY] : null), true)
    window.addEventListener('pointermove', e => {
      if (this.clean) this.rest()
      if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 4) {
        from = null
        this.markView(null)
      }
    }, true)
    window.addEventListener('pointerup', () => {
      if (from && this.clean) this.hide(false)
      from = null
    }, true)
    window.addEventListener('wheel', e => outside(e) && this.markView(null), { capture: true, passive: true })
  }

  private key(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || this.box.classList.contains('failed')) return
    const t = e.target as HTMLElement
    if (t.closest?.('input, textarea, select, [contenteditable]')) return
    const button = !!t.closest?.('button')
    const frame = Math.round(this.at.time * FPS)
    const step = (n: number) => {
      if (this.at.playing) this.run(false)
      this.seek((frame + n) / FPS)
    }
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
    const i = this.scenes.findIndex(c => c.id === this.sceneId)
    const n = this.scenes.length
    if (k === ' ') {
      if (button) return
      if (!e.repeat) this.toggle()
    } else if (k === 'ArrowLeft' || k === 'ArrowDown') step(e.shiftKey ? -10 : -1)
    else if (k === 'ArrowRight' || k === 'ArrowUp') step(e.shiftKey ? 10 : 1)
    else if (k === 'PageDown') step(-FPS)
    else if (k === 'PageUp') step(FPS)
    else if (k === 'Home') this.seek(0)
    else if (k === 'End') this.seek(this.s.duration)
    else if (e.repeat) return
    else if (k === 'n') this.pick((i + 1) % n)
    else if (k === 'p') this.pick((i - 1 + n) % n)
    else if (k >= '1' && k <= '9' && k.length === 1) this.pick(+k - 1)
    else if (k === 'h') this.hide(!this.clean)
    else if (k === 'Escape' && this.clean) this.hide(false)
    else if (k === 'm') this.mute()
    else if (k === 'd') this.actions.dust(!this.at.dust)
    else if (k === 'f') this.fullscreen()
    else return
    e.preventDefault()
  }

  /** The shaking of the ground, as on the strip of a seismograph: how hard it is hit, and a stroke per charge. */
  private drawTrace() {
    this.drawn.ready = this.s.ready
    this.drawn.width = this.width
    const c = this.trace
    const dpr = Math.min(devicePixelRatio || 1, 3)
    const w = Math.round(this.width * dpr)
    const h = Math.round(c.clientHeight * dpr)
    if (!w || !h) return
    if (c.width !== w || c.height !== h) {
      c.width = w
      c.height = h
    }
    const g = c.getContext('2d')!
    g.clearRect(0, 0, w, h)
    const track = this.track
    const { duration, ready } = this.s
    if (!track || !duration) return
    const frames = Math.min(Math.floor(ready * FPS), track.rumble.length)
    const strength = (f: number) => Math.sqrt(track.rumble[f]) + 0.45 * Math.sqrt(track.crack[f])
    let peak = 0.12
    for (let f = 0; f < frames; f++) peak = Math.max(peak, strength(f))
    const pen = Math.max(1, Math.round(dpr))
    const mid = h / 2
    const perColumn = ((pen * 2) / w) * duration * FPS
    const random = rng(7)
    g.fillStyle = getComputedStyle(c).color
    for (let x = 0; x < w; x += pen * 2) {
      const up = 0.35 + 0.65 * random()
      const down = 0.35 + 0.65 * random()
      const f0 = (x / w) * duration * FPS
      if (f0 >= frames) break
      let a = 0
      for (let f = Math.floor(f0); f <= Math.min(frames - 1, Math.floor(f0 + perColumn)); f++) a = Math.max(a, strength(f))
      a *= (mid - pen) / peak
      if (a > 0.5) g.fillRect(x, mid - a * up, pen, a * (up + down))
    }
    let last = -9
    for (const b of track.blasts) {
      const x = Math.round((b.time / duration) * w)
      if (b.time > ready || x < last + pen * 2) continue
      g.fillRect(x, 0, pen, h)
      last = x
    }
  }
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** The title names the shortcut in brackets; the spoken name leaves it out. */
function label(b: HTMLElement, title: string, spoken = true) {
  b.title = title
  if (spoken) b.setAttribute('aria-label', title.replace(/ \([^)]*\)$/, ''))
}
