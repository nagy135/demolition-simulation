import './film.css'
import type { PlayerState, SoundTrack } from '../contracts'
import { blank, cutAt, Flow, isOn, setSpeed, shares, SPEEDS, turned, type Anchor, type Cut, type Film, type Point, type Shown, type Switch } from '../film/flow'
import type { Template } from '../film/templates'
import { clamp } from '../math'
import { el, icon, label, Menu, seismogram } from './ui'

const ICON = {
  camera: icon('M2.8 6h9.4v8H2.8zM12.2 9.2l5-2.7v7l-5-2.7'),
  add: icon('M10 4v12M4 10h12'),
  update: icon('M16 10a6 6 0 1 1-1.8-4.3M16.4 2.8v3.6h-3.6'),
  remove: icon('M4 5.8h12M8 5.6V3.8h4v1.8M5.4 6l.8 10.2h7.6L14.6 6'),
  reset: icon('M4 10a6 6 0 1 0 1.8-4.3M3.6 2.8v3.6h3.6M8 8l4 4M12 8l-4 4'),
  templates: icon('M3 4.5h14v11H3zM3 8h14M7 4.5L5.5 8M11.5 4.5L10 8M16 4.5L14.5 8'),
  smoke: icon('M5.6 15.5a3.1 3.1 0 0 1-.5-6.2A4.6 4.6 0 0 1 14 8.2a3.7 3.7 0 0 1 .6 7.3zM7.5 12.4h2M11 10.6h1.8'),
  charges: icon('M10 6.2a3.8 3.8 0 1 1 0 7.6 3.8 3.8 0 0 1 0-7.6zM10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2'),
  cut: icon('M3 9.2L10 3.5l7 5.7M4.8 8v8.5H10V3.5M10 16.5v2M12.6 9.5v1.6M12.6 13v1.6M15.2 9.5v1.6M15.2 13v1.6'),
  hold: icon('M5 9h10v7.5H5zM7 9V6.4a3 3 0 0 1 6 0V9'),
  play: icon('M6 3.5v13l10.5-6.5z', true),
  pause: icon('M5 3.5h3.6v13H5zM11.4 3.5H15v13h-3.6z', true),
  speed: icon('M2.5 6.5h3.2c3 0 2.4 7 5 7h1.3M15.5 10.5v6M12.5 13.5h6'),
}
/** Two points at least this far apart. */
export const GAP = 0.1
const LONGEST = 120
const HINT = 'Pick a second on the film’s line, then a moment on the timeline above, aim the camera and add a point.'
const BEGIN = 'Begin with a template, or make your own: pick a second on the film’s line, then a moment on the timeline above, aim the camera and add a point.'
const BEND = 'Press the white line and pull it down where the simulation should run slower.'
const MAKES_UP = 'The points around it hold their moments, so the rest of the way makes up for the change. Let go of a point with Hold to change that.'

type Item = Point | Anchor | Switch | Cut
/** seconds in which the cross section comes or goes by its button, and how far: past the middle of the building */
const SLIDES = 6
const MIDDLE = 0.66
const isAnchor = (i: Item): i is Anchor => 'speed' in i
const isPoint = (i: Item): i is Point => 'camera' in i
const isCut = (i: Item): i is Cut => 'share' in i
const SHOWN: [Shown, string, string][] = [['smoke', 'Smoke', 'D'], ['charges', 'Charges', 'C']]

// slow motion is where it matters, so that the line gives it more room than its share
const root = (v: number) => Math.sign(v) * Math.sqrt(Math.abs(v))
const [LOW, TOP] = SPEEDS.map(root)
/** share of the height, from the top */
const height = (v: number) => clamp((TOP - root(v)) / (TOP - LOW), 0, 1)
const speedAt = (share: number) => {
  const s = TOP - clamp(share, 0, 1) * (TOP - LOW)
  const near = [-1, -0.5, -0.25, 0, 0.1, 0.25, 0.5, 1, 2].find(v => Math.abs(root(v) - s) < 0.05)
  return near ?? Math.round(s * Math.abs(s) * 100) / 100
}
const times = (v: number) => `${(Math.abs(v) < 0.005 ? 0 : +v.toFixed(2)).toString().replace('-', '−')}×`

export interface FilmActions {
  open(on: boolean): void
  /** stores the current camera and moment as a new point */
  add(): void
  update(p: Point): void
  /** shows the film as it is at its head */
  look(): void
  changed(): void
  /** brings the building down in this way, unless it does already; says how that is called if it changes */
  pattern(id: string): string | undefined
  preview(on: boolean): void
  record(): void
  cancel(): void
  save(): void
}

/** The bar for making a film: its own seconds, points in them where the camera and the moment are given, and a line
 *  for how fast the simulation runs. */
export class FilmBar {
  readonly button = this.make('', 'Recorder (R)', () => this.open(!this.on), ICON.camera)
  readonly box = el('div', 'film', { role: 'group', 'aria-label': 'Recorder' })
  on = false
  film: Film = blank()
  /** the second of the film that is worked on */
  at = 0
  private lane = el('div', 'lane', { role: 'slider', tabindex: '0', 'aria-label': 'Second of the film', 'aria-valuemin': '0' })
  private curve = el('div', 'curve', { role: 'group', 'aria-label': 'Speed of the simulation' })
  private shown = { smoke: this.strip(0), charges: this.strip(1) }
  /** how far the cross section has come: marks that are pulled up and down, like those of the speed */
  private slide = {
    lane: el('div', 'shown slide', { role: 'group', 'aria-label': 'Cross section', title: 'Cross section: press where it should have come how far, the top is all the way through' }),
    fill: el('div', 'fill'),
    button: this.make('icon', 'Let the cross section slide in from here on, or out again (X)', () => this.saw(), ICON.cut),
  }
  /** the smoke there is: it comes and goes on a slope */
  private fill = el('div', 'fill')
  private ghost = el('div', 'ghost')
  private lanes = el('div', 'lanes')
  /** what happens in the simulation, stretched where it runs slowly */
  private trace = el('canvas', '')
  private track: SoundTrack | null = null
  private pace = el('span', '')
  private head = el('div', 'head', {}, this.pace)
  private word = el('span', '')
  private says = el('div', 'says', { role: 'status' }, this.word)
  private now = el('span', 'now')
  private long = el('input', '', { type: 'number', min: '1', max: String(LONGEST), step: '1', 'aria-label': 'Length of the film in seconds', title: 'Length of the film in seconds' })
  private again = this.make('', '', () => this.act.save())
  /** what a reset has just taken away, until something else is done */
  private before?: { film: Film; at: number }
  private undoes = this.make('', 'Bring back the film as it was before', () => this.undo(), '', 'Undo')
  private plays = this.make('icon play', 'Play the film (Space)', () => this.toggle(), ICON.play)
  private bends = this.make('icon', 'Add a speed point here (V)', () => this.bend(), ICON.speed)
  private adds = this.make('', 'Store this camera and this moment of the simulation here (K)', () => this.act.add(), ICON.add, 'Add')
  private updates = this.make('', 'Give this point the camera and the moment you see now', () => { const p = this.point; if (p) this.act.update(p) }, ICON.update, 'Update')
  private holds = this.make('', '', () => this.hold(), ICON.hold, 'Hold')
  private removes = this.make('', 'Remove this point (Delete)', () => this.remove(), ICON.remove, 'Remove')
  private resets = this.make('', 'Remove all points and switches and set the speed back to 1× everywhere', () => this.reset(), ICON.reset, 'Reset all')
  private templates: Template[] = []
  private chooses = this.make('templates', 'Templates: camera paths that are ready to record', () => this.choose(), ICON.templates)
  private menu = new Menu(this.chooses, 'Templates', 'templates', id => this.load(id))
  private records = this.make('record', '', () => (this.busy === undefined ? this.act.record() : this.act.cancel()))
  private marks = new Map<Item, HTMLButtonElement>()
  private paths: SVGPathElement[]
  private state?: PlayerState
  private known?: { flow: Flow; duration: number }
  private seen = ''
  private version = 0
  private busy?: number
  private flying = false
  private message = ''
  private picked?: Item
  private held?: { item: Item; x: number; y: number; at: number; share: number; moved: boolean; slid: boolean }
  private dragged = false

  constructor(private act: FilmActions) {
    this.button.id = 'recorder'
    this.button.append(el('span', '', {}, 'Recorder'))
    this.button.setAttribute('aria-pressed', 'false')
    this.again.append('Save again')
    this.again.hidden = true
    this.undoes.hidden = true
    this.says.append(this.again, this.undoes)
    this.curve.innerHTML = '<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><path class="area"/><path class="idle"/><path class="pace"/></svg>'
    this.paths = [...this.curve.querySelectorAll('path')]
    for (const [v, text] of [[1, '1×'], [0, '0']] as const) {
      const g = el('div', 'guide', {}, el('span', '', {}, text))
      g.style.top = `${height(v) * 100}%`
      this.curve.append(g)
    }
    this.ghost.hidden = true
    this.curve.append(this.ghost)
    this.lane.append(this.trace)
    const both = SHOWN.map(([what]) => this.shown[what])
    this.shown.smoke.lane.append(this.fill)
    this.slide.lane.append(this.slide.fill)
    this.lanes.append(this.lane, this.curve, el('div', 'both', {}, ...both.map(s => s.lane), this.slide.lane), this.head)
    const less = this.make('icon', 'One second shorter', () => this.setLength(Math.ceil(this.film.length) - 1)), more = this.make('icon', 'One second longer', () => this.setLength(Math.floor(this.film.length) + 1))
    less.append('−')
    more.append('+')
    this.box.append(this.says, this.plays, this.lanes, el('div', 'run', {}, this.menu.box, this.chooses, el('span', 'clock', {}, this.now, ' /'), el('div', 'long', {}, less, this.long, el('span', '', {}, 's'), more), this.records),
      this.bends, el('div', 'turns', {}, ...both.map(s => s.button), this.slide.button), el('div', 'names', { 'aria-hidden': 'true' }, ...SHOWN.map(([, name]) => el('span', '', {}, name)), el('span', '', {}, 'Cross section')), el('div', 'acts', {}, this.adds, this.updates, this.holds, this.removes, this.resets))
    this.chooses.append(el('span', '', {}, 'Templates'))
    this.box.hidden = true
    this.long.addEventListener('change', () => this.setLength(this.long.valueAsNumber))
    this.long.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'Escape') this.long.blur() })
    this.listen()
    // the picture stays clear of the bar
    new ResizeObserver(() => document.body.style.setProperty('--film', this.on ? `${this.box.offsetHeight + 8}px` : '0px')).observe(this.box)
    window.addEventListener('keydown', e => {
      if (this.busy === undefined) return
      e.stopImmediatePropagation()
      if (e.key === 'Escape') act.cancel()
      else if ((e.target as HTMLElement).closest?.('.record')) return // Enter and the space bar press it
      e.preventDefault()
    }, true)
  }

  /** The simulation's time in the course of this film. */
  get flow(): Flow {
    const duration = this.state?.duration ?? 0
    if (this.known?.duration !== duration) this.known = { flow: new Flow(this.film, duration), duration }
    return this.known!.flow
  }

  /** The head stands on something that is being edited, and got there with it: playing starts at the beginning then. */
  get parked() { return !!this.picked && Math.abs(this.picked.at - this.at) < 0.001 }

  setTrack(track: SoundTrack | null) {
    this.track = track
    this.seen = ''
  }

  /** the point at the head */
  get point(): Point | undefined {
    return this.film.points.find(p => Math.abs(p.at - this.at) < 0.02)
  }
  private get current(): Item | undefined {
    return this.picked && Math.abs(this.picked.at - this.at) < 0.02 ? this.picked : this.point
  }

  open(on: boolean) {
    if (on === this.on || this.busy !== undefined) return
    this.on = on
    this.menu.unfold(false)
    this.box.hidden = !on
    document.body.classList.toggle('filming', on)
    this.button.setAttribute('aria-pressed', String(on))
    this.button.querySelector('span')!.textContent = on ? 'Exit recorder' : 'Recorder'
    label(this.button, on ? 'Exit recorder (R)' : 'Recorder (R)')
    this.act.open(on)
    this.seen = ''
  }

  /** What there is to begin with in this scene. */
  setTemplates(list: Template[]) {
    this.templates = list
    this.menu.unfold(false)
    this.chooses.hidden = !list.length
  }

  /** Another film altogether. */
  setFilm(film: Film) {
    this.film = film
    this.at = 0
    this.picked = undefined
    this.say('')
    this.refresh()
  }

  addPoint(p: Point) {
    this.steady(() => {
      this.film.points.push(p)
      this.film.points.sort((a, b) => a.at - b.at)
    })
    this.at = p.at
    this.picked = p
    this.touch()
  }

  /** Holds one point at another moment. */
  setMoment(p: Point, time: number) { this.steady(() => (p.time = time)) }

  /** Whatever is given a moment, the other points go on showing what they were made for: those that would be moved
   *  along hold their moments from now on. */
  private steady(change: () => void) {
    const { points } = this.film, { flow } = this, before = points.map(p => [p, flow.time(p.at)] as const)
    change()
    this.known = undefined
    const after = this.flow
    for (const [p, time] of before) if (p.time === undefined && Math.abs(after.time(p.at) - time) > 0.02) p.time = time
    this.known = undefined
  }

  /** Something in the film is different now. */
  touch() {
    this.say('')
    this.refresh()
    this.act.changed()
  }

  /** Something to tell; `again` offers the finished film once more. */
  say(text: string, again = false) {
    this.message = text
    this.again.hidden = !again
    this.forget()
    this.seen = ''
  }

  /** `share` of the film that is written, undefined: none is. */
  setRecording(share?: number) {
    this.busy = share
    this.menu.unfold(false)
    this.seen = ''
  }

  setFlying(on: boolean) {
    this.flying = on
    this.seen = ''
  }

  toggle() {
    if (this.plays.disabled) return
    this.act.preview(!this.flying)
  }

  update(state: PlayerState) {
    this.state = state
    if (!this.on) return
    const { film } = this, { length, points, line } = film
    this.head.style.left = `${(this.at / length) * 100}%`
    const second = this.at.toFixed(2)
    if (this.now.textContent !== second) {
      this.now.textContent = second
      this.lane.setAttribute('aria-valuenow', second)
      this.lane.setAttribute('aria-valuetext', `${second} of ${length} seconds`)
    }
    for (const [what] of SHOWN) {
      const { button } = this.shown[what], on = String(isOn(film[what], this.at))
      if (button.getAttribute('aria-pressed') !== on) button.setAttribute('aria-pressed', on)
    }
    const open = String(cutAt(film.cut, this.at) > 0)
    if (this.slide.button.getAttribute('aria-pressed') !== open) this.slide.button.setAttribute('aria-pressed', open)
    const pace = times(this.flow.stuck(this.at) ? 0 : this.flow.speed(this.at))
    if (this.pace.textContent !== pace) this.pace.textContent = pace
    const { duration } = state, all = state.ready >= duration && !state.busy, now = this.current
    const key = [this.version, duration, all, Math.floor(state.ready * 4), this.lane.clientWidth, now && [...this.marks.keys()].indexOf(now), points.length].join()
    if (key === this.seen) return
    this.seen = key
    const { flow } = this, writing = this.busy !== undefined
    points.forEach((p, i) => {
      const b = this.marks.get(p)
      if (!b) return
      const moment = `${flow.time(p.at).toFixed(1)} s`
      b.style.left = `${(p.at / length) * 100}%`
      b.replaceChildren(String(i + 1), el('span', '', {}, moment))
      b.classList.toggle('holds', p.time !== undefined)
      label(b, `Point ${i + 1} at second ${p.at.toFixed(2)}, ${p.time === undefined ? 'shows' : 'holds'} ${moment} of the simulation: drag to move it in the film`)
    })
    line.forEach((a, i) => {
      const b = this.marks.get(a)
      if (!b) return
      const v = flow.speed(a.at)
      b.style.left = `${(a.at / length) * 100}%`
      b.style.top = `${height(v) * 100}%`
      b.replaceChildren(el('span', '', {}, times(v)))
      b.classList.toggle('low', height(v) < 0.3)
      label(b, `Speed ${i + 1} at second ${a.at.toFixed(2)}, ${times(v)}: drag up or down for faster or slower`)
    })
    for (const [what, name] of SHOWN) {
      const list = film[what], part = (at: number) => `${(at / length) * 100}%`
      if (what === 'smoke') this.fill.style.clipPath = `polygon(0 100%, ${shares(list, length).map(([at, x]) => `${part(at)} ${(1 - x) * 100}%`).join()}, 100% 100%)`
      else this.shown[what].lane.style.backgroundImage = `linear-gradient(90deg, ${list.map((s, i) => `${s.on ? 'var(--dim)' : 'transparent'} ${part(s.at)} ${part(list[i + 1]?.at ?? length)}`).join()})`
      this.shown[what].button.disabled = writing
      for (const s of list.slice(1)) {
        const b = this.marks.get(s)
        if (!b) continue
        b.style.left = part(s.at)
        label(b, `${name} ${s.on ? 'on' : 'off'} from second ${s.at.toFixed(2)}: drag to move`)
      }
    }
    const { cut } = film
    this.slide.button.disabled = writing
    this.slide.fill.style.clipPath = `polygon(0 100%, ${Array.from({ length: 101 }, (_, i) => `${i}% ${(1 - cutAt(cut, (i / 100) * length)) * 100}%`).join()}, 100% 100%)`
    for (const c of cut) {
      const b = this.marks.get(c)
      if (!b) continue
      b.style.left = `${(c.at / length) * 100}%`
      b.style.top = `${(1 - c.share) * 100}%`
      label(b, `Cross section ${Math.round(c.share * 100)} % through at second ${c.at.toFixed(2)}: drag to move it, up or down for more or less`)
    }
    for (const [i, b] of this.marks) {
      b.setAttribute('aria-pressed', String(i === now))
      b.disabled = writing
    }
    this.draw(flow)
    seismogram(this.trace, this.track, state.ready, share => flow.time(share * length))
    this.lane.style.setProperty('--second', `${100 / length}%`)
    this.lane.setAttribute('aria-valuemax', String(length))
    if (document.activeElement !== this.long) this.long.value = String(length)
    this.long.disabled = writing
    for (const b of this.box.querySelectorAll<HTMLButtonElement>('.long button')) b.disabled = writing
    const point = now && isPoint(now) ? now : undefined
    this.adds.disabled = this.bends.disabled = writing || !duration
    this.chooses.disabled = writing || !duration
    this.updates.disabled = writing || !point
    this.removes.disabled = writing || !now || (isAnchor(now) && (now === line[0] || now === line[line.length - 1]))
    const only = !!point && point.time !== undefined && points.filter(p => p.time !== undefined).length === 1
    this.resets.disabled = writing || this.empty
    this.holds.disabled = writing || !point || only
    this.holds.setAttribute('aria-pressed', String(point?.time !== undefined))
    this.holds.title = only ? 'One point has to hold its moment, the others follow from it' : 'On: this point shows the same moment of the simulation whatever the speeds. Off: the moment follows from the speeds before it'
    this.plays.disabled = writing || !duration || !!state.busy
    const face = String(this.flying)
    if (this.plays.dataset.on !== face) {
      this.plays.dataset.on = face
      this.plays.innerHTML = this.flying ? ICON.pause : ICON.play
      label(this.plays, this.flying ? 'Pause the film (Space)' : 'Play the film (Space)')
    }
    this.records.disabled = !writing && (!all || !points.length)
    this.records.textContent = writing ? `Cancel, ${Math.floor(this.busy! * 100)} % done` : `Record ${length} s`
    this.records.title = writing ? 'Stop without a film (Esc)' : !points.length ? 'Add a point first' : all ? 'Save the film as an MP4' : 'Possible as soon as everything is simulated'
    this.word.textContent = writing ? 'Writing the film. Leave this tab in front, it is quickest that way.' : this.message || (!points.length ? (this.templates.length ? BEGIN : HINT) : this.even ? BEND : '')
    this.says.hidden = !this.word.textContent
  }

  /** The speed as it really is, with the stretches where the simulation has come to its start or end left pale. */
  private draw(flow: Flow) {
    const N = 400, { length } = this.film, zero = height(0) * 100
    let run = '', idle = '', area = `M0 ${zero}`, before = ''
    for (let i = 0; i <= N; i++) {
      const at = (i / N) * length, stuck = flow.stuck(at), here = `${(i / N) * 1000} ${(height(flow.speed(at)) * 100).toFixed(2)}`
      if (before) stuck ? (idle += `M${before}L${here}`) : (run += `M${before}L${here}`)
      area += `L${here.split(' ')[0]} ${stuck ? zero : here.split(' ')[1]}`
      before = here
    }
    ;[area + `L1000 ${zero}Z`, idle, run].forEach((d, i) => this.paths[i].setAttribute('d', d))
  }

  /** Letters the player has no use for. */
  key(k: string): boolean {
    if (!this.on) return false
    if (k === 'k') this.act.add()
    else if (k === 'v') this.bend()
    else if (k === 'x') this.saw()
    else if (k === 'Delete' || k === 'Backspace') this.remove()
    else return false
    return true
  }

  /** Goes to a second of the film and shows what is there. */
  seek(at: number, item?: Item) {
    this.at = clamp(at, 0, this.film.length)
    this.picked = item
    this.act.look()
  }

  /** Longer: more room at the end. Shorter: only the end is cut off, unless there are points; those move together. */
  private setLength(seconds: number) {
    const { film } = this, { points, line } = film
    this.seen = ''
    if (!Number.isFinite(seconds)) return
    const length = clamp(Math.round(seconds * 10) / 10, 1, LONGEST), last = points.at(-1)?.at ?? 0
    if (length === film.length) return
    if (length < last) for (const i of [...points, ...line, ...film.smoke, ...film.charges, ...film.cut]) i.at *= length / last
    const end = line[line.length - 1]
    film.line = line.filter((a, i) => !i || a === end || a.at < length - GAP / 2)
    end.at = film.length = length
    for (const [what] of SHOWN) film[what] = film[what].filter((s, i) => !i || s.at < length - GAP / 2)
    film.cut = film.cut.filter(c => c.at <= length)
    this.at = Math.min(this.at, length)
    this.touch()
  }

  /** Whether the point shows a moment of its own, or the one that time has come to. */
  private hold() {
    const p = this.point
    if (!p) return
    if (p.time === undefined) p.time = this.flow.time(p.at)
    else { delete p.time; this.settle() }
    this.touch()
    this.act.look()
  }

  /** Where nothing is held any more a setting is a speed again and must be one there is. */
  private settle() {
    for (const a of this.film.line) a.speed = clamp(a.speed, ...SPEEDS)
  }

  private remove() {
    const { film } = this, i = this.current
    if (!i || this.removes.disabled) return
    if (isAnchor(i)) film.line = film.line.filter(a => a !== i)
    else if (isCut(i)) film.cut = film.cut.filter(c => c !== i)
    else if (!isPoint(i)) { const what = this.whose(i); film[what] = turned(film[what], i.at, !i.on, GAP / 2) }
    else {
      const { flow } = this
      film.points = film.points.filter(p => p !== i)
      const [first] = film.points
      if (first && film.points.every(p => p.time === undefined)) first.time = flow.time(first.at)
      this.settle()
    }
    this.picked = undefined
    this.touch()
  }

  /** the speed line as it is at first */
  private get even() { const { line } = this.film; return line.length === 2 && line.every(a => a.speed === 1) }
  private get empty() { const { points, smoke, charges, cut } = this.film; return !points.length && !cut.length && this.even && smoke.length + charges.length === 2 && smoke[0].on && !charges[0].on }

  private whose(s: Switch): Shown { return this.film.smoke.includes(s) ? 'smoke' : 'charges' }
  /** Smoke or charges are to be seen from here on, or no longer. The camera stays where it is, and a film that is playing goes on. */
  turn(what: Shown, on?: boolean, at = this.at): Switch | undefined {
    const { film } = this
    if (this.busy !== undefined) return
    film[what] = turned(film[what], at, on ?? !isOn(film[what], at), GAP)
    this.picked = film[what].find((s, i) => i && s.at === at)
    this.touch()
    return this.picked as Switch | undefined
  }

  /** The cross section begins to slide from here on: in, or out again if there is one. Marks on its way give way to it. */
  private saw() {
    const { film, at } = this
    if (this.busy !== undefined || !this.state?.duration) return
    const from = cutAt(film.cut, at), to = Math.min(film.length, at + SLIDES)
    if (to - at < GAP) return this.say('The film ends here. Pick an earlier second for the cross section.')
    film.cut = [...film.cut.filter(c => c.at < at - GAP || c.at > to + GAP), { at, share: from }, { at: to, share: from > 0 ? 0 : MIDDLE }].sort((a, b) => a.at - b.at)
    this.touch()
    this.act.look()
  }

  /** Everything away, to begin anew. The film stays as long as it is. */
  private reset() {
    if (this.resets.disabled) return
    this.replace(blank(this.film.length), 'All points, speeds and switches are reset.')
  }
  /** Another film in place of this one, which can be had back until something else is done. */
  private replace(by: Film, text: string) {
    const { film, at } = this
    this.setFilm(by)
    this.act.changed()
    this.act.look()
    this.say(text)
    this.before = { film, at }
    this.undoes.hidden = false
  }

  private choose() {
    // marked as long as nothing in it has been changed
    const same = JSON.stringify(this.film)
    this.menu.fill(this.templates, this.templates.find(t => JSON.stringify(t.film) === same)?.id)
    this.menu.toggle()
  }
  private load(id: string) {
    const t = this.templates.find(x => x.id === id)
    // a copy: the template stays as it is, whatever is done to the film
    if (!t || this.busy !== undefined) return
    const other = this.act.pattern(t.pattern)
    this.replace(structuredClone(t.film), `“${t.name}” is loaded. ${other ? 'The building is being simulated this way now, then it is ready to play.' : 'Play it, change what you like, or record it as it is.'}`)
  }

  private undo() {
    const { before } = this
    if (!before || this.busy !== undefined) return
    this.setFilm(before.film)
    this.at = before.at
    this.act.changed()
    this.act.look()
  }
  private forget() {
    this.before = undefined
    this.undoes.hidden = true
  }

  /** A new point on the speed line, which stays as it is until the point is moved. */
  private bend(at = this.at): Anchor | undefined {
    const { film, flow } = this, near = film.line.find(a => Math.abs(a.at - at) < GAP)
    if (near) { this.seek(near.at, near); this.seen = ''; return near }
    const a: Anchor = { at, speed: flow.speed(at) }
    film.line.push(a)
    film.line.sort((p, q) => p.at - q.at)
    if (flow.due(at) !== undefined) setSpeed(film, a, a.speed, this.state!.duration)
    this.picked = a
    this.touch()
    this.seek(at, a)
    return a
  }

  /** One mark for every point. */
  private refresh() {
    this.known = undefined
    this.version++
    const { points, line, smoke, charges, cut } = this.film, items: Item[] = [...points, ...line, ...smoke.slice(1), ...charges.slice(1), ...cut]
    for (const [i, b] of this.marks) if (!items.includes(i)) { b.remove(); this.marks.delete(i) }
    for (const i of items) if (!this.marks.has(i)) {
      const b = this.make(isAnchor(i) ? 'anchor' : isCut(i) ? 'anchor cut' : isPoint(i) ? 'mark' : 'switch', '', () => { if (!this.dragged) this.seek(i.at, i) })
      this.marks.set(i, b)
      this.grip(b, i)
      ;(isAnchor(i) ? this.curve : isPoint(i) ? this.lane : isCut(i) ? this.slide.lane : this.shown[this.whose(i)].lane).append(b)
    }
    // in the order of time for the tab key, too; moving a mark that is being held would let go of it
    for (const [lane, list] of [[this.lane, points], [this.curve, line], [this.shown.smoke.lane, smoke.slice(1)], [this.shown.charges.lane, charges.slice(1)], [this.slide.lane, cut]] as const) {
      const order = list.map(i => this.marks.get(i)!)
      if ([...lane.querySelectorAll('button')].some((b, i) => b !== order[i])) lane.append(...order)
    }
    this.seen = ''
  }

  // -------------------------------------------------------------------------------------------------------------

  /** `x`, `y`: shares of the lanes */
  private move(item: Item, at: number, share?: number) {
    const { film } = this, list: Item[] = isAnchor(item) ? film.line : isPoint(item) ? film.points : isCut(item) ? film.cut : film[this.whose(item)], i = list.indexOf(item)
    if (!isAnchor(item) || (i && i < list.length - 1)) {
      const low = i ? list[i - 1].at + GAP : 0, high = i < list.length - 1 ? list[i + 1].at - GAP : film.length
      item.at = clamp(at, low, Math.max(low, high))
    }
    this.known = undefined
    if (this.before) this.say('')
    if (isAnchor(item) && share !== undefined) {
      setSpeed(film, item, speedAt(share), this.state!.duration)
      this.known = undefined
      this.message = this.flow.due(item.at) === undefined ? '' : MAKES_UP
      this.again.hidden = true
    }
    if (isCut(item) && share !== undefined) item.share = clamp(Math.round((1 - share) * 100) / 100, 0, 1)
    this.version++
    this.seek(item.at, item)
  }

  private take(e: PointerEvent, item: Item) {
    const b = this.marks.get(item)!
    this.held = { item, x: e.clientX, y: e.clientY, at: item.at, share: this.level(item) ?? 0, moved: false, slid: false }
    this.dragged = false
    b.setPointerCapture(e.pointerId)
  }

  /** where a mark is on its lane that can be pulled up and down, as a share from the top */
  private level(item: Item) { return isAnchor(item) ? height(this.flow.speed(item.at)) : isCut(item) ? 1 - item.share : undefined }

  private grip(b: HTMLButtonElement, item: Item) {
    b.addEventListener('pointerdown', e => { if (!e.button && this.busy === undefined) this.take(e, item) })
    b.addEventListener('pointermove', e => {
      const h = this.held
      if (!h || h.item !== item || !this.state) return
      const dx = e.clientX - h.x, dy = e.clientY - h.y
      if (!h.moved && Math.hypot(dx, dy) < 4) return
      h.moved = this.dragged = true
      // up and down without slipping sideways
      const lane = isAnchor(item) ? this.curve : isCut(item) ? this.slide.lane : undefined
      h.slid ||= !lane || Math.abs(dx) > 10
      this.move(item, h.at + (h.slid ? (dx / this.lane.clientWidth) * this.film.length : 0), lane && h.share + dy / lane.clientHeight)
    })
    b.addEventListener('lostpointercapture', () => {
      if (this.held?.moved) this.act.changed()
      this.held = undefined
    })
    b.addEventListener('keydown', e => {
      this.dragged = false
      const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
      if (!by || e.ctrlKey || e.metaKey || e.altKey || !this.state) return
      const far = e.shiftKey ? 5 : 1
      const level = this.level(item)
      if (by[1] && level === undefined) return
      e.preventDefault()
      e.stopPropagation()
      this.move(item, item.at + by[0] * 0.1 * far, by[1] && level !== undefined ? level + by[1] * 0.03 * far : undefined)
      this.act.changed()
    })
  }

  private listen() {
    const { lanes, lane, curve, ghost } = this
    const second = (e: PointerEvent) => { const r = lane.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1) * this.film.length }
    /** pixels between the pointer and the speed line */
    const off = (e: PointerEvent) => { const r = curve.getBoundingClientRect(); return Math.abs(e.clientY - r.top - height(this.flow.speed(second(e))) * r.height) }
    let scrubbing = false
    lanes.addEventListener('pointerdown', e => {
      if (e.button || this.busy !== undefined || !this.state?.duration || (e.target as HTMLElement).closest('button')) return
      if (curve.contains(e.target as Node) && off(e) < (e.pointerType === 'touch' ? 18 : 10)) {
        const a = this.bend(second(e))
        ghost.hidden = true
        if (a) this.take(e, a)
        return
      }
      if (this.slide.lane.contains(e.target as Node)) {
        const r = this.slide.lane.getBoundingClientRect(), at = second(e), near = this.film.cut.find(c => Math.abs(c.at - at) < GAP)
        const c: Cut = near ?? { at, share: 0 }
        c.share = clamp(Math.round((1 - (e.clientY - r.top) / r.height) * 100) / 100, 0, 1)
        if (!near) this.film.cut = [...this.film.cut, c].sort((a, b) => a.at - b.at)
        this.touch()
        this.seek(c.at, c)
        this.take(e, c)
        return
      }
      const what = SHOWN.find(([w]) => this.shown[w].lane.contains(e.target as Node))?.[0]
      if (what) {
        const at = second(e), s = this.turn(what, undefined, at)
        this.seek(at, s)
        if (s) this.take(e, s)
        return
      }
      scrubbing = true
      lanes.setPointerCapture(e.pointerId)
      this.seek(second(e))
    })
    lanes.addEventListener('pointermove', e => {
      if (scrubbing) return this.seek(second(e))
      const over = !this.held && this.busy === undefined && !!this.state?.duration && e.pointerType !== 'touch' && curve.contains(e.target as Node) && !(e.target as HTMLElement).closest('button') && off(e) < 10
      ghost.hidden = !over
      if (!over) return
      const at = second(e)
      ghost.style.left = `${(at / this.film.length) * 100}%`
      ghost.style.top = `${height(this.flow.speed(at)) * 100}%`
    })
    lanes.addEventListener('pointerleave', () => (ghost.hidden = true))
    lanes.addEventListener('lostpointercapture', e => { if (e.target === lanes) scrubbing = false })
    lane.addEventListener('keydown', e => {
      if (e.target !== lane || e.ctrlKey || e.metaKey || e.altKey) return
      const far = e.shiftKey ? 1 : 0.1
      const to = { ArrowLeft: this.at - far, ArrowDown: this.at - far, ArrowRight: this.at + far, ArrowUp: this.at + far, Home: 0, End: this.film.length }[e.key]
      if (to === undefined) return
      e.preventDefault()
      e.stopPropagation()
      this.seek(to)
    })
  }

  /** The line for smoke or charges, and the button in front of it. */
  private strip(k: number) {
    const [what, name, letter] = SHOWN[k]
    return {
      lane: el('div', 'shown', { role: 'group', 'aria-label': name, title: `${name}: press where to switch on or off` }),
      button: this.make('icon', `Switch ${name.toLowerCase()} on or off here (${letter})`, () => { this.turn(what) }, ICON[what]),
    }
  }

  private make(cls: string, title: string, act: () => void, html = '', text = '') {
    const b = el('button', cls, { type: 'button' })
    if (title) label(b, title)
    b.innerHTML = html
    if (text) { b.append(el('span', '', {}, text)); b.setAttribute('aria-label', text) }
    b.addEventListener('click', e => {
      if (e.detail > 0) b.blur() // the space bar means play again
      act()
    })
    return b
  }
}
