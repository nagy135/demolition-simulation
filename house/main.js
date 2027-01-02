import * as THREE from 'three';
import { Orbit } from '../src/ui/orbit.ts';
import { ground, inGarage } from '../src/props/home/plan.ts';
import { Lift, aimed, barred } from '../src/ui/lift.ts';
import { DOORS } from '../src/props/home/front.ts';
import { apartmentStart, aviary, birdhouse, garage, garden, gardenHouse, groundFloorStart, rear, secondFloorStart, shop, standing, street, terrace as firstTerrace, walker, workshop } from '../src/ui/walk.ts';
import { Engine } from './engine.js';
import { LAMPS } from './lamps.js';
import { BOXES, Openness, birds as flock, block, build, garageDoor } from './model.ts';

const CUT_X = 2.15, CUT_RANGE = [-9.4, 14]; // where the hill is cut open at first, and how far the cut can be dragged
const $ = (s) => document.querySelector(s), q = new URLSearchParams(location.search);
if (q.get('embed') === '1') document.body.classList.add('embed');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// anchor = where the pin stands; view = [target, azimuth, elevation, distance]; inside = where one stands in there
const PLACES = {
  1: { name: 'Clayhouse', lvl: 'street level', text: 'The long clay-coloured building beside the parking, with the garage door, brick band and one-way sloping roof. Above the garage and behind it, reached through the white door by the mosaic, is a pottery with its kiln. Click the garage door to open or close it.', pin: [-8.6, 3.93, 4], view: [[-8.6, 1.7, 4.6], 38, 19, 25], inside: workshop },
  2: { name: 'House', lvl: 'underground + 3 floors', text: 'One underground section, two normal floors and a third in the roof. Inside takes you to the living room on the first floor; the stairs there lead on up to the rooms under the roof. The ground floor has its own entrance, the brown door on the right side that stands open.', pin: [-2.6, 12.1, -2.6], view: [[0, 5.9, -3.5], 34, 17, 34], inside: apartmentStart },
  3: { name: 'Shop', lvl: '≈ 8 m above the street', text: 'The little red shed for tools and stuff, on a paved pad at the end of the garden wall.', pin: [-7.9, 10.8, -17.2], view: [[-7.3, 8.8, -16.8], 40, 26, 13], inside: shop },
  4: { name: 'First floor above the garden', lvl: '≈ 9 m above the street', text: 'One floor up from the grass, reached by the pebbled garden stairs. Yew, laurel and red berries grow below the cages.', pin: [0.6, 9.5, -19.8], view: [[1.4, 9.4, -19.6], 24, 36, 13], inside: firstTerrace },
  5: { name: 'Bird cages', lvl: '≈ 11 m above the street', text: 'Another floor up. Separate parrot aviaries jut out of the front of the Birdhouse, with bamboo growing up between them.', pin: [3.2, 13.8, -22.4], view: [[0.6, 12.4, -22.6], 26, 15, 15], inside: aviary },
  6: { name: 'Birdhouse', lvl: '≈ 11 m above the street', text: 'The building behind the cages, holding their indoor half, with nest boxes and a counter for the seed.', pin: [0.2, 15.3, -27.2], view: [[0.8, 13.1, -26], 50, 24, 22], inside: birdhouse },
  7: { name: 'Garden House', lvl: '≈ 16 m above the street', text: 'The small old wooden house at the very top of the hill. Not used.', pin: [2.7, 20, -37.9], view: [[2.8, 17.6, -37.6], 42, 20, 16], inside: gardenHouse },
};
// the floors of a building, listed below it: the view of a room there, and where one stands in it
const STOREYS = {
  1: [['garage', 'Garage', garage]],
  2: [['second', 'Second floor', secondFloorStart], ['apartment', 'First floor', apartmentStart], ['ground', 'Ground floor', groundFloorStart]],
};
const VIEWS = {
  overview: [[0.2, 6.4, -13], 34, 30, 92, 32, 1.0],
  street: [[-1.4, 5.3, .8], 28, -6, 25, 49, 1.26],
  steps: [[6.3, 3.4, -.9], 40, 50, 25, 38, 1.13],
  workshop: [[-8.75, 2.3, 2.6], 166.7, 14, 4.6, 62, 0, 'walk'],
  garage: [[-8.72, 1.45, 5.2], -7.5, 2.7, 4.5, 62, 0, 'walk'],
  garden: [[0.8, 8.8, -19], 25, 39, 34, 34, 1.1],
  uphill: [[3.6, 10.5, -20.5], 14, -10, 8.2, 62, 0, 'walk'],
  ground: [[1.5, 4.9, -5.85], 84.5, 9.5, 3.16, 72, 0, 'walk', 91],
  apartment: [[2.56, 7.88, -.95], 196.1, 10.3, 2.93, 72, 0, 'walk', 91],
  second: [[-0.6, 10.75, -5.2], 201.5, 12.9, 3.14, 72, 0, 'walk', 91],
  rear: [[2.3, 8.3, -10], 141, 5, 8.6, 60, 0, 'walk'],
  entry: [[5.4, 5.6, -5.6], 158, 24, 7.2, 72, 0, 'walk', 92],
  turns: [[6.9, 5.7, -8.9], 40, 52, 14, 38, 0.8],
  plan: [[0.2, 7, -16.5], 0, 89.4, 118, 32, .63],
  cutTall: [[0, 7.4, -15.6], 58, 19, 74, 30, 1.46],
  cut: [[0, 8.4, -14.6], 62, 14, 78, 30, 1.55],
};
const FLOORS = [['Underground', 1.9], ['Ground floor', 5.2], ['First floor', 8.2], ['Second floor', 11.1]];

const AVIARY = new THREE.Vector3(0, 12.5, -23);
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: false, alpha: false, powerPreference: 'high-performance' }); }
catch (e) { $('#err').style.display = 'grid'; throw e; }
renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = true; renderer.info.autoReset = false;

const camera = new THREE.PerspectiveCamera(30, 1, 1, 9000);
const touch = matchMedia('(pointer:coarse)').matches;
const small = q.has('lite') ? q.get('lite') !== '0' : touch || Math.min(screen.width, screen.height) < 700;
const card = (() => { const g = renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; })();
// how much of the leaves, blades and pebbles is drawn
const fine = +q.get('fine') || (small ? 0.3 : /Intel|SwiftShader|llvmpipe|Mali|Adreno/i.test(card) && !/Arc/i.test(card) ? 0.5 : 1);
const pause = () => new Promise((r) => { const c = new MessageChannel(); let done = false; const go = () => { if (!done) { done = true; r(); } }; c.port1.onmessage = go; requestAnimationFrame(() => c.port2.postMessage(0)); setTimeout(go, 60); });
const progress = (v) => { $('#load i').style.transform = `scaleX(${v})`; return pause(); };
(async () => {
  await Promise.all([document.fonts.load('700 20px Barlow', 'House').catch(() => {}), progress(0.04)]);
  const engine = await Engine.create(renderer, small), open = new Openness();
  await progress(0.2);
  let n = 0;
  for (const part of build(fine)) { open.add(part.mesh); engine.add(part.mesh, part.name, part.around); await progress(0.2 + 0.06 * ++n); }
  engine.setOpenness(open, open.sweep(), open.sweep(CUT_X));
  await progress(0.98);
  start(engine, open);
  document.body.classList.add('ready');
})().catch((e) => { console.error(e); $('#err').style.display = 'grid'; });

function start(engine, open) {
  const scene = engine.scene;
  // birds: one mesh each, so that they can move
  const birds = flock().map((b, i) => {
    const o = new THREE.Group(), wings = []; o.scale.setScalar(0.88); o.position.set(...b.at); o.rotation.y = b.yaw; scene.add(o);
    engine.add(b.mesh, 'bird', false, o);
    for (const [k, w] of b.wings.entries()) { const g = new THREE.Group(); g.position.set(...w.at); o.add(g); engine.add(w.mesh, 'wing', false, g); wings[k] = g; }
    return { o, wings, x: b.at[0], y: b.at[1], z: b.at[2], ry: b.yaw, fly: b.fly, ph: i * 1.7, sp: 0.8 + ((i * 37) % 10) / 14 };
  });
  engine.setLamps(LAMPS);

  /* ----- section cut and evening ----- */
  const st = { cut: 0, eve: 0, cutT: 0, eveT: 0 }; let clipping = false, planeX = 21, cutX = CUT_X, litX = CUT_X;
  const applyState = () => {
    const c = walk.active ? 0 : st.cut; planeX = 21 + (cutX - 21) * c; clipping = c > 0.001;
    engine.slice(clipping, planeX); engine.earth(clipping ? block(planeX - 0.004) : null); engine.light(st.eve, c);
  };

  /* ----- camera ----- */
  const controls = new Orbit(renderer.domElement);
  controls.limits.maxDistance = 360;
  controls.limits.maxPitch = THREE.MathUtils.degToRad(VIEWS.plan[2]);
  controls.earth = (x, z) => clipping && x > planeX ? 0 : ground(x, z);
  controls.onChange = ({ eye, target, fov }) => {
    camera.position.fromArray(eye);
    camera.lookAt(...target);
    camera.fov = THREE.MathUtils.radToDeg(fov);
    camera.near = THREE.MathUtils.clamp(camera.position.distanceTo(new THREE.Vector3(...target)) * 0.025, 0.06, 2); // nearer than this the depths of distant things run together
    camera.updateProjectionMatrix();
    wake(300);
  };
  let view = null, viewTouched = 0;
  // The panel: open at the side on a large screen, on a phone only while one chooses, at the bottom if it is held upright.
  const tight = matchMedia('(max-width:640px),(max-height:500px)'), sheet = matchMedia('(max-width:640px) and (min-height:501px)');
  const unfolded = () => document.body.classList.contains('menu');
  const beside = () => unfolded() && !sheet.matches ? $('#panel').getBoundingClientRect().right : 0;
  const pose = ([t, az, el, dist, fov = 34, need = 1.2, walk, wide = 76]) => {
    if (t === VIEWS.overview[0] && innerWidth < innerHeight) {
      az = 14; el = 37; need = .78; dist = 96;
      t = [1.6, 7, -14];
    }
    if (t === VIEWS.steps[0] && innerWidth < innerHeight) {
      az = 18; el = 62; need = .69; dist = 29;
    }
    // Keep the eye on the street even when fitting the facade to a narrow screen.
    if (t === VIEWS.street[0]) {
      // a narrow screen gets a wider lens: further back stand trees
      const asp = innerWidth / innerHeight;
      if (asp < 0.95) { const T = new THREE.Vector3(-0.6, 5.2, 0.8), d = 25; return { T, a: 20 * Math.PI / 180, e: Math.asin((3 - T.y) / d), d, fov: Math.min(76, 2 * Math.atan(0.345 / asp) * 180 / Math.PI) }; }
      fov = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * Math.max(1, need / asp)) * 180 / Math.PI;
      need = 0;
      el = Math.asin((3 - t[1]) / dist) * 180 / Math.PI;
    }
    const a = az * Math.PI / 180, e = el * Math.PI / 180, asp = innerWidth / innerHeight, T = new THREE.Vector3(...t);
    if (t === VIEWS.cut[0] || t === VIEWS.cutTall[0]) { // the whole section beside the panel, on an upright screen below it
      const left = t === VIEWS.cut[0] ? beside() : 0, d = dist * Math.max(1, need * innerHeight / (innerWidth - left));
      const aside = left / innerHeight * d * Math.tan(fov * Math.PI / 360);
      T.x -= Math.cos(a) * aside; T.z += Math.sin(a) * aside;
      return { T, a, e, d, fov };
    }
    const d = dist * Math.max(1, need / asp);
    // eye-level views stay where the photographer stood; narrow frames get a wider lens instead of backing into a wall
    if (walk) return { T, a, e, d: dist, fov: THREE.MathUtils.clamp(2 * Math.atan(Math.tan(fov * Math.PI / 360) * Math.max(1, 1.1 / asp)) * 180 / Math.PI, fov, wide) };
    return { T, a, e, d, fov };
  };
  const put = ({ T, a, e, d, fov }, seconds = 0) => {
    const eye = new THREE.Vector3().setFromSphericalCoords(d, Math.PI / 2 - e, a).add(T);
    controls.set({ eye: eye.toArray(), target: T.toArray(), fov: THREE.MathUtils.degToRad(fov) }, seconds);
  };
  const cutView = () => VIEWS[innerWidth < innerHeight * 1.1 ? 'cutTall' : 'cut'];
  const go = (v, ms = 850) => {
    flight = null;
    if (walk.active) { // from where the visitor stands
      const from = walk.camera;
      walk.leave();
      controls.set(from);
    }
    endSpin();
    view = v;
    viewTouched = controls.touched;
    document.body.classList.toggle('walk', !!v[6]);
    document.body.classList.toggle('full', v === VIEWS.overview || v === VIEWS.cut || v === VIEWS.cutTall);
    put(pose(v), ms / 1000);
  };
  // Turntable for stills: {spin: degrees}. 0 = overview side, 90 = camera moved to the right, 180 = from the top of the hill. Site only, no labels.
  const spinFit = () => { // one distance and aim point for the full circle, so frames line up
    if (fitted && fitted.k === innerWidth / innerHeight) return fitted;
    const el = 38 * Math.PI / 180, pts = [[-14, 0, 10], [16, 0, 12], [-12, 12, -42], [15, 12, -42], [-12, 21, -41], [14, 21, -41], [-20, 8, 0], [18, 9, 2]].map((p) => new THREE.Vector3(...p));
    const ty = Math.tan(15 * Math.PI / 180), tx = ty * innerWidth / innerHeight; axes = [];
    for (let a = 0; a < 6.283; a += 0.2) { const f = new THREE.Vector3(Math.cos(el) * Math.sin(a), Math.sin(el), Math.cos(el) * Math.cos(a)), r = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), u = f.clone().cross(r); axes.push([f, r, u]); }
    let best = { d: 1e9 }; const q = new THREE.Vector3();
    for (let x = -4; x <= 4; x += 1) for (let y = -6; y <= 8; y += 1) for (let z = -20; z <= -2; z += 1.5) { let d = 0; for (const [f, r, u] of axes) for (const p of pts) { q.set(p.x - x, p.y - y, p.z - z); d = Math.max(d, q.dot(f) + Math.max(Math.abs(q.dot(r)) / tx, Math.abs(q.dot(u)) / ty) * 1.04); if (d > best.d) break; } if (d < best.d) best = { d, T: new THREE.Vector3(x, y, z) }; }
    return (fitted = { ...best, e: el, k: innerWidth / innerHeight });
  };
  let spinning = null, fitted = null;
  const spin = (deg) => {
    if (!Number.isFinite(deg)) return;
    walk.leave();
    setActive(0); mark(''); if (st.cutT) toggle('cut', false, true); st.cut = 0; st.eve = st.eveT; applyState();
    view = null; flight = null; spinning = deg; document.body.classList.add('bare'); for (const k in poles) poles[k].visible = false;
    camera.setViewOffset(innerWidth, innerHeight, 0, 0, innerWidth, innerHeight);
    const { T, d, e } = spinFit(); put({ T, d, e, a: (36 + deg) * Math.PI / 180, fov: 30 }); draw(1); wake(400);
    if (parent !== window) requestAnimationFrame(() => requestAnimationFrame(() => parent.postMessage({ source: 'opus-house', spin: deg }, '*')));
  };
  const endSpin = () => { if (spinning === null) return; spinning = null; document.body.classList.remove('bare'); for (const k in poles) poles[k].visible = true; camera.clearViewOffset(); };

  /* ----- UI ----- */
  const pins = {}, items = {}, floors = []; let active = 0;
  const DOOR = '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5M9 17l5-5-5-5M14 12H3"/></svg>';
  const el = (h) => { const t = document.createElement('template'); t.innerHTML = h; return t.content.firstChild; };
  const enter = (name) => `<button class="in" title="Go inside" aria-label="Inside, ${name}">${DOOR}<span>Inside</span></button>`;
  for (const k of [7, 6, 5, 4, 3, 2, 1]) {
    const p = PLACES[k], li = el(`<li><button aria-pressed="false"><i>${k}</i><span>${p.name}</span></button>${enter(p.name)}</li>`), b = el(`<button class="pin" tabindex="-1" aria-label="${k}, ${p.name}"><i><span>${k}</span></i><em>${p.name}</em></button>`);
    items[k] = li.firstChild; pins[k] = b; $('#hill').append(li); $('#pins').append(b);
    li.firstChild.onclick = b.onclick = () => focus(k);
    li.lastChild.onclick = (e) => inside(p.inside, !e.detail);
    li.onpointerenter = () => b.classList.add('on'); li.onpointerleave = () => b.classList.toggle('on', active === k);
    for (const [view, name, at] of STOREYS[k] ?? []) {
      const row = el(`<li class="sub"><button data-view="${view}"><span>${name}</span></button>${enter(name)}</li>`);
      row.lastChild.onclick = (e) => inside(at, !e.detail);
      $('#hill').append(row);
    }
  }
  FLOORS.forEach(([t, y]) => { const f = el(`<div class="floor">${t}</div>`); $('#pins').append(f); floors.push({ f, p: new THREE.Vector3(CUT_X, y, -4.6) }); });
  const pinPos = Object.fromEntries(Object.entries(PLACES).map(([k, p]) => [k, new THREE.Vector3(...p.pin)]));
  const mark = (name) => { document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === name)); title(); };
  const title = () => { const now = $('#list button[aria-pressed=true]'), name = (now?.querySelector('span') ?? now)?.textContent ?? ''; $('#more small').textContent = name; $('#more').setAttribute('aria-label', 'Places and views' + (name && `, ${name}`)); };
  const setActive = (k) => {
    active = k; for (const i in items) { items[i].setAttribute('aria-pressed', +i === k); pins[i].classList.toggle('on', +i === k); }
    $('#card').classList.toggle('show', !!k);
    if (k) { const p = PLACES[k]; $('#card h2').innerHTML = `${p.name}<small>${p.lvl}</small>`; $('#card p').textContent = p.text; }
    title();
  };
  const focus = (k) => { if (!PLACES[k]) return; setActive(k); mark(''); go([...PLACES[k].view, 34, 1.15]); };
  const setView = (n) => { if (!Object.hasOwn(VIEWS, n) || n.startsWith('cut')) return; setActive(0); if (st.cutT) toggle('cut', false, true); mark(n); go(VIEWS[n]); };
  // Into a place and on from there on foot. Leaving the walk shows again what was seen before, Reset flies back to the start.
  let flight = null;
  const inside = (at, keyboard) => {
    if (walk.active) go(view ?? VIEWS.overview, 0);
    endSpin();
    flight = { at, keyboard, place: active, mark: $('#panel [aria-pressed=true][data-view]')?.dataset.view ?? '', view: controls.touched === viewTouched ? view : null, cut: st.cutT, camera: structuredClone(controls.camera) };
    view = null;
    if (st.cutT) toggle('cut', false, true);
    setActive(0); mark('');
    const { eye, target, fov } = standing(at);
    controls.set({ eye, target, fov }, 2.4);
    flight.touched = controls.touched;
    wake();
  };
  const arrive = () => {
    const { at, view: before, cut, camera: from, keyboard, place, mark: marked } = flight; flight = null;
    controls.set(from, 0, true);
    view = before; viewTouched = controls.touched;
    if (cut) toggle('cut', true, true);
    setActive(place); mark(marked);
    walk.enter(at);
    if (keyboard) $('#labels').focus();
  };
  function toggle(n, on, quiet) {
    if (n === 'cut') { st.cutT = +on; document.body.classList.toggle('cut', on); if (!quiet) { if (on) moveCut(CUT_X); setActive(0); mark(on ? '' : 'overview'); go(on ? cutView() : VIEWS.overview); } }
    else { st.eveT = +on; document.body.classList.toggle('evening', on); }
    $(`[data-t=${n}]`).setAttribute('aria-pressed', on); title();
    if (calm) { st.cut = st.cutT; st.eve = st.eveT; applyState(); } wake();
  }
  $('[data-t=evening]').onclick = () => toggle('evening', !st.eveT);
  const unfold = (on) => {
    document.body.classList.toggle('menu', on); $('#more').setAttribute('aria-expanded', on);
    if (view === VIEWS.cut && controls.touched === viewTouched && !walk.active) put(pose(view), 0.45); // the section takes the room there is
    wake();
  };
  tight.onchange = () => unfold(!tight.matches);
  let swipe = null, swiped = false;
  $('#more').onpointerdown = (e) => { swiped = false; swipe = e.pointerType === 'mouse' ? null : e.clientY; };
  $('#more').onpointerup = (e) => { const by = swipe === null ? 0 : e.clientY - swipe; swipe = null; if (Math.abs(by) > 14) { swiped = true; unfold(sheet.matches ? by < 0 : by > 0); } };
  $('#more').onclick = () => { if (!swiped) unfold(!unfolded()); swiped = false; };
  $('#list').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (tight.matches) unfold(false); // where there is little room the choice is to be seen
    if (b.dataset.view) setView(b.dataset.view); else if (b.dataset.t) toggle(b.dataset.t, b.getAttribute('aria-pressed') !== 'true');
  };
  $('#card button').onclick = () => setView('overview');
  addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.key >= '1' && e.key <= '7') focus(+e.key); else if (e.key === 'Escape') setView('overview'); });
  // Same-origin control messages
  addEventListener('message', ({ data, origin }) => {
    if (origin !== location.origin) return;
    if (!data || typeof data !== 'object') return;
    if (typeof data.view === 'string') setView(data.view);
    if (data.spin !== undefined && data.spin !== null) { spin(+data.spin); return; }
    if (Number.isInteger(+data.focus) && +data.focus) focus(+data.focus);
    if (typeof data.cutaway === 'boolean') toggle('cut', data.cutaway);
    if (typeof data.evening === 'boolean') toggle('evening', data.evening);
  });

  /* ----- the handle that moves the cut ----- */
  const grip = $('#grip'), foot = new THREE.Vector3(), ahead = new THREE.Vector3(); let pulled = null, cutDirty = false;
  const moveCut = (x) => {
    cutX = THREE.MathUtils.clamp(x, ...CUT_RANGE); cutDirty = true;
    grip.setAttribute('aria-valuenow', cutX.toFixed(1)); grip.setAttribute('aria-valuetext', `${(cutX - CUT_RANGE[0]).toFixed(1)} metres from the left edge`);
    wake();
  };
  grip.setAttribute('aria-valuemin', CUT_RANGE[0]); grip.setAttribute('aria-valuemax', CUT_RANGE[1]);
  const onScreen = (p) => { p.project(camera); p.x = (p.x + 1) / 2 * innerWidth; p.y = (1 - p.y) / 2 * innerHeight; return p; };
  /** Where the handle is, on the bare earth of the section, and the way of one metre from there in pixels. */
  const alongCut = () => { onScreen(foot.set(planeX, 5.5, -25)); onScreen(ahead.set(planeX + 0.5, 5.5, -25)); return [(ahead.x - foot.x) * 2, (ahead.y - foot.y) * 2]; };
  const placeGrip = () => {
    const [x, y] = alongCut(), side = beside(), panel = $('#panel').getBoundingClientRect(), shown = panel.height > 0;
    const top = shown && !side && !sheet.matches ? panel.bottom + 46 : 110, low = shown && sheet.matches ? panel.top - 68 : innerHeight - 74;
    const clampTo = (a, lo, hi) => Math.min(Math.max(a, lo), Math.max(lo, hi));
    grip.style.transform = `translate(${clampTo(foot.x, side + 84, innerWidth - 84).toFixed(1)}px,${clampTo(foot.y, top, low).toFixed(1)}px)`;
    grip.firstChild.style.transform = `rotate(${(Math.atan2(y, x) * 180 / Math.PI).toFixed(1)}deg)`;
  };
  grip.onpointerdown = (e) => { if (e.button !== 0 || pulled) return; grip.setPointerCapture(e.pointerId); pulled = { id: e.pointerId, x: e.clientX, y: e.clientY }; };
  grip.onpointermove = (e) => {
    if (e.pointerId !== pulled?.id) return;
    const [x, y] = alongCut(), long = Math.hypot(x, y) || 1, by = ((e.clientX - pulled.x) * x + (e.clientY - pulled.y) * y) / long;
    pulled.x = e.clientX; pulled.y = e.clientY;
    if (by) { grip.classList.add('used'); moveCut(cutX + by / Math.max(long, 6)); } // seen from the front a metre is next to nothing
  };
  grip.onpointerup = grip.onpointercancel = grip.onlostpointercapture = (e) => { if (e.pointerId === pulled?.id) { pulled = null; wake(); } };
  grip.onkeydown = (e) => {
    const to = { ArrowLeft: cutX - 0.5, ArrowDown: cutX - 0.5, ArrowRight: cutX + 0.5, ArrowUp: cutX + 0.5, PageDown: cutX - 3, PageUp: cutX + 3, Home: CUT_RANGE[0], End: CUT_RANGE[1] }[e.key];
    if (to === undefined || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault(); grip.classList.add('used'); moveCut(to);
  };

  /* ----- click the buildings themselves ----- */
  const ray = new THREE.Raycaster(), slab = new THREE.Box3(), at = new THREE.Vector3();
  const reach = (b, far = Infinity) => { slab.min.set(...b.lo); slab.max.set(...b.hi); if (clipping) { if (slab.min.x >= planeX) return Infinity; slab.max.x = Math.min(slab.max.x, planeX); } const p = ray.ray.intersectBox(slab, at); const d = p ? p.distanceTo(ray.ray.origin) : Infinity; return d < far ? d : Infinity; };
  const hit = (e) => {
    ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera);
    let best = Infinity, place = 0; for (const b of BOXES) { const d = reach(b); if (d < best) { best = d; place = b.place; } } return place;
  };
  // the door of the garage: a click on it, or on the opening it has left, sends it up or down
  const lift = new Lift(), leaf = scene.getObjectByName('garageDoor');
  const onDoor = (e) => {
    ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera);
    const o = ray.ray.origin, d = aimed(o.toArray(), ray.ray.direction.toArray(), lift.up); if (d === Infinity || (clipping && o.x + ray.ray.direction.x * d > planeX)) return false;
    return inGarage(o.x, o.y, o.z) || BOXES.every((b) => b.place === 1 || reach(b, d) === Infinity);
  };
  const toggleDoor = () => { lift.toggle(); wake(); };
  let down = null; const cv = renderer.domElement;
  /** The pin under a finger; a mouse clicks the pins themselves. */
  const pinned = (e) => {
    if (e.pointerType === 'mouse' || !document.body.classList.contains('labels')) return 0;
    let best = 26, place = 0;
    for (const k in pins) { const r = pins[k].getBoundingClientRect(), d = Math.hypot(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2); if (r.width && pins[k].style.visibility !== 'hidden' && d < best) { best = d; place = +k; } }
    return place;
  };
  cv.addEventListener('pointerdown', (e) => { if (tight.matches && unfolded()) { unfold(false); down = null; return; } down = e.isPrimary && e.button === 0 ? [e.clientX, e.clientY] : null; });
  cv.addEventListener('pointercancel', () => { down = null; });
  cv.addEventListener('pointermove', e => {
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) >= 5) down = null;
  });
  cv.addEventListener('pointerup', (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) { const k = pinned(e); if (!k && onDoor(e)) { toggleDoor(); cv.title = lift.title; } else if (k || hit(e)) focus(k || hit(e)); } down = null; });
  let hov = 0, hovT = 0;
  cv.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch' || performance.now() - hovT < 60) return; hovT = performance.now(); const k = hit(e), door = onDoor(e); cv.title = door ? lift.title : ''; cv.classList.toggle('hot', !!k || door); if (k !== hov) { if (hov && hov !== active) pins[hov].classList.remove('on'); if (k) pins[k].classList.add('on'); hov = k; } });
  cv.addEventListener('pointerleave', () => { if (hov && hov !== active) pins[hov].classList.remove('on'); hov = 0; });

  /* ----- loop: full rate while something moves, ~20 fps for the birds otherwise ----- */
  let awake = 0; function wake(ms = 1600) { awake = Math.max(awake, performance.now() + ms); }
  const v = new THREE.Vector3(), poles = {}, anchors = {}; let occT = 0;
  const spot = new THREE.Vector3(), LEFTMOST = {}; for (const { place: k, lo } of BOXES) LEFTMOST[k] = Math.min(LEFTMOST[k] ?? Infinity, lo[0]);
  const poleMat = new THREE.LineBasicMaterial({ color: '#a84b2a' });
  for (const k in pinPos) { const a = pinPos[k], g = new THREE.BufferGeometry().setFromPoints([a, a.clone().add(new THREE.Vector3(0, 1.5, 0))]); anchors[k] = a; poles[k] = new THREE.Line(g, poleMat); scene.add(poles[k]); pinPos[k] = a.clone().add(new THREE.Vector3(0, 1.5, 0)); }
  const place = (node, p, dx, dy) => { v.copy(p).project(camera); const ok = v.z < 1; node.style.visibility = ok ? '' : 'hidden'; if (ok) node.style.transform = `translate(${((v.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - v.y) / 2 * innerHeight).toFixed(1)}px) translate(${dx},${dy})`; };
  const showLabels = on => {
    if (home) $('#labels').setAttribute('aria-pressed',on);
    document.body.classList.toggle('labels',on);
    for(const k in poles) poles[k].visible = on;
    wake();
  };
  // One button: at the start it shows the places, from anywhere else it leads back there, where they are shown already.
  let home = null;
  const atStart = () => {
    if (walk.active || flight || spinning !== null || st.cutT) return false;
    if (view === VIEWS.overview && controls.touched === viewTouched) return true;
    const { T, a, e, d } = pose(VIEWS.overview), { eye, target } = controls.camera;
    return T.distanceTo(v.set(...target)) < 1.5 && v.setFromSphericalCoords(d, Math.PI / 2 - e, a).add(T).distanceTo(at.set(...eye)) < 1.5;
  };
  const labelButton = () => {
    const b = $('#labels'), on = document.body.classList.contains('labels'), now = atStart();
    if (now === home) return;
    home = now;
    b.classList.toggle('reset', !now);
    b.querySelector('span').textContent = now ? 'Places' : 'Reset';
    b.setAttribute('aria-label', now ? 'Places' : 'Reset: back to the start'); b.title = now ? 'Show the places' : 'Back to the start';
    if (now) b.setAttribute('aria-pressed', on); else b.removeAttribute('aria-pressed');
  };
  $('#labels').onclick = () => {
    if (atStart()) { const on = !document.body.classList.contains('labels'); showLabels(on); if (tight.matches) unfold(on); return; }
    const far = walk.active || flight;
    setActive(0); if (st.cutT) toggle('cut', false, true); mark('overview'); go(VIEWS.overview, far ? 2200 : 1100);
    if (tight.matches) unfold(false);
    showLabels(true);
  };
  showLabels(false);
  /* ----- walk at eye level ----- */
  // Start close to the selected view. From the street, straight ahead is the open gate.
  const terrace = [7.05, 2.45, 0.4, 0.2];
  const uphill = [6.35, -15.3, 0, 0.32];
  const starts = {
    steps: terrace, entry: [7.46, -4.74, 1.44, -0.07], turns: [7.78, -6.3, -0.1, 0.27],
    workshop, garage, garden, uphill, rear, ground: groundFloorStart, apartment: apartmentStart, second: secondFloorStart,
    1: [-4.6, 9.3, 0.74, 0.1], 3: [-3.6, -14.3, 0.77, 0.13], 4: uphill,
    5: [1.9, -20.48, 0, 0.55], 6: [6.4, -25.7, 1.1, 0.12], 7: [6.53, -36.1, 1.06, 0.16],
  };
  const walk = walker(cv, () => {
    const name = Object.keys(VIEWS).find(key => VIEWS[key] === view);
    return starts[active || name] || street;
  }, on => {
    if (on) {
      endSpin();
    } else {
      controls.onChange(controls.camera);
    }
    for (const { name, x, z, yaw } of DOORS) {
      const door = scene.getObjectByName(name);
      const pivot = new THREE.Vector3(x, 0, z);
      door.rotation.y = on ? yaw : 0;
      door.position.copy(pivot).sub(pivot.clone().applyQuaternion(door.quaternion));
    }
    engine.shadowDirty = true;
    for (const k in poles) poles[k].visible = !on && document.body.classList.contains('labels');
    if (st.cut || clipping) applyState();
  }, controls.onChange, { tap: (clientX, clientY) => { if (onDoor({ clientX, clientY })) toggleDoor(); }, bars: (x, z, to) => !lift.passable && barred(x, z, to) });
  $('.tools').prepend(walk.button);

  // while something moves the picture may have fewer pixels, so that it stays fluent; standing still it has all of them
  const best = Math.min(devicePixelRatio, small || fine === 1 ? 2 : 1.5); let most = best, quick = small ? Math.min(best, 1.25) : best, ratio = 0, sharp = false, slow = 0;
  const draw = (r) => {
    if (r !== ratio) { ratio = r; renderer.setPixelRatio(r); renderer.setSize(innerWidth, innerHeight, false); }
    return engine.render(camera);
  };
  const resize = () => {
    ratio = 0; camera.aspect = innerWidth / innerHeight;
    if (walk.active) { walk.resize(); return; }
    if (spinning !== null) spin(spinning);
    if (view && controls.touched === viewTouched) put(pose(view));
    wake();
  };
  addEventListener('resize', resize);
  let last = performance.now(), lastDraw = 0;
  const frame = (t) => {
    requestAnimationFrame(frame);
    const dt = Math.min(t - last, 100); last = t;
    if (walk.active) walk.update(dt / 1000);
    else if (spinning === null) {
      controls.update(dt / 1000);
      if (flight && flight.touched !== controls.touched) flight = null; // a hand on the camera ends the flight
      if (flight && !controls.gliding) arrive();
    }
    { const { x, y, z } = camera.position; lift.visit(flight?.at === garage || view === VIEWS.garage || inGarage(x, y, z)); if (lift.step(dt / 1000)) { engine.move(leaf, garageDoor(lift.up)); wake(); } }
    labelButton();
    // the birds are only worth a picture when one can see them
    const idle = t > awake, near = camera.position.distanceTo(AVIARY) < 34;
    if (idle && sharp && (calm || !near || quick < best * 0.7 || t - lastDraw < (small ? 110 : 60))) return;
    const gap = t - lastDraw; lastDraw = t;
    if (!idle && gap < 200) { slow += (gap - slow) * 0.12; if (slow > 26 && quick > best * 0.4) { most = quick * 0.94; quick = Math.max(best * 0.4, quick * 0.86); slow = 18; } else if (slow < 18.5 && quick < most) quick = Math.min(most, quick * 1.004); }
    const step = (k, sp) => { if (st[k] !== st[k + 'T']) { const df = st[k + 'T'] - st[k], s = dt * sp; st[k] = Math.abs(df) <= s ? st[k + 'T'] : st[k] + Math.sign(df) * s; applyState(); wake(); } };
    if (cutDirty) { cutDirty = false; if (clipping) applyState(); }
    else if (cutX !== litX && !pulled && st.cutT) { engine.relight(open.sweep(litX = cutX)); wake(); } // the rooms opened now get their daylight
    step('cut', 0.0009); step('eve', 0.0013);
    if (!calm) for (const b of birds) {
      const s = t * 0.001 * b.sp + b.ph, w = b.wings;
      if (b.fly) { const f = (s * 0.8) % 6.283; b.o.position.set(b.x + Math.cos(f) * 0.3, b.y - 0.45 + Math.sin(f * 2) * 0.18, b.z + 0.2 + Math.sin(f) * 0.5); b.o.rotation.y = -f; const q = Math.sin(t * 0.03) * 0.9; w[0].rotation.z = -0.9 - q; w[1].rotation.z = 0.9 + q; }
      else { const hop = Math.max(0, Math.sin(s * 1.3) - 0.93) * 2.2; b.o.position.y = b.y + hop; b.o.rotation.y = b.ry + Math.sin(s * 0.6) * 0.5; b.o.rotation.z = Math.sin(s * 2.1) * 0.05; }
    }
    sharp = idle; if (draw(idle ? best : quick)) wake(100);
    if (walk.active) return;
    for (const k in pins) { // a pin keeps to what the cut has left of its building
      const x = clipping ? Math.min(0, planeX - 0.3 - anchors[k].x) : 0, gone = clipping && planeX < LEFTMOST[k] + 0.5;
      poles[k].position.x = x; poles[k].visible = !gone && document.body.classList.contains('labels'); pins[k].style.display = gone ? 'none' : '';
      place(pins[k], spot.copy(pinPos[k]).setX(pinPos[k].x + x), '-50%', '-36px');
    }
    if (document.body.classList.contains('labels') && t - occT > 220) { occT = t; for (const k in pins) { v.copy(anchors[k]).setX(anchors[k].x + poles[k].position.x).sub(camera.position); const d = v.length(); ray.set(camera.position, v.normalize()); const h = BOXES.some((b) => reach(b, d - 0.6) < Infinity); pins[k].classList.toggle('behind', h); } }
    if (st.cutT) { const open = Math.abs(planeX) < 5.2; floors.forEach(({ f, p }) => { f.style.display = open ? '' : 'none'; p.x = planeX; place(f, p, '-50%', '-50%'); }); placeGrip(); }
  };
  unfold(!tight.matches); applyState(); resize();
  const s0 = q.get('spin');
  const v0 = q.get('view'), f0 = +q.get('focus');
  if (q.has('cutaway')) { toggle('cut', true); go(cutView(), 0); }
  else if (s0 !== null) spin(+s0);
  else if (PLACES[f0]) { focus(f0); go(view, 0); }
  else if (v0 && VIEWS[v0]) { setView(v0); go(view, 0); }
  else { mark('overview'); go(VIEWS.overview, 0); }
  if (q.has('evening')) toggle('evening', true);
  requestAnimationFrame(frame);
  window.__model = { spin, engine, renderer, camera, controls, scene, st, fine, card, idle: () => performance.now() > awake && st.cut === st.cutT && st.eve === st.eveT && sharp, put: (eye, target, fov = 50) => { flight = null; walk.leave(); endSpin(); view = null; controls.set({ eye, target, fov: THREE.MathUtils.degToRad(fov) }); }, get ratio() { return ratio; }, get slow() { return slow; }, walk, inside, focus, setView, lift };

}
