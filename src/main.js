// The ClayPlay page. Crayon writes the name, the letters grow into clay, get legs and run off. Then the paper is free.
// The clay itself is claymation by Narinthon Yangngam (MIT, see lib/LICENSE).
import * as THREE from 'three';
import { mountStage } from './stage.js';
import * as claykit from './lib/claykit.js';
import { doodle, isClosed } from './lib/claydoodle.js';
import { alive } from './lib/clayalive.js';
import { thup, plop } from './sound.js';
import { blob } from './blob.js';

const $ = (s) => document.querySelector(s), { hypot, min, max, abs, sin, cos, PI, round } = Math;
const COLORS = { red: 0xe2452f, orange: 0xf3902b, yellow: 0xf7c93b, green: 0x5baa46, blue: 0x3a86d8, purple: 0x7f4c98, pink: 0xf285a8, white: 0xf6efe2, brown: 0x5a3828, black: 0x2e2b30 };
const canvas = $('#set'), ink = $('#ink'), pen = ink.getContext('2d'), lumps = $('#lumps'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LINE = 0.075, MOST = 6;
let color = 'red', stage;
const beings = [], inked = new Set(), sketch = [];

// ---- the set
const tallNow = (a) => (a < 1 ? 3.5 : 3.3);
const view = (camera, a) => { const tall = tallNow(a); claykit.frame(camera, a, a < 1 ? { target: [0, tall * 0.28, 0], dir: [0, 0.2, 1], width: 2.75, height: tall, tallFov: 30 } : { target: [0, tall * 0.23, 0], dir: [0, 0.2, 1], width: tall * 0.9, height: tall }); };
const set = {
  meta: { seconds: 0, loop: false, still: 0, light: [0xfff3e8, 2.9, [-1.1, 4.8, 2.7], 0xfffaf4, 0xf0cfb6, 1.2, 0xfff0e4, 0.8, 1.0], set: { backdrop: 0xefdcc0, size: 24, pool: 0, lampSize: 0.11, shadowSize: 5.4 }, lens: { vignette: 0, grain: 0, blur: 0 } },
  build({ scene, camera, aspect }) {
    view(camera, aspect);
    return { update: tick, resize(a) { view(camera, a); } };
  },
};

// ---- between the screen and the paper, which stands at z = 0
const ray = new THREE.Raycaster(), v3 = new THREE.Vector3(), SHEET = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), TABLE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const aim = (x, y) => ray.setFromCamera(new THREE.Vector2((x / canvas.clientWidth) * 2 - 1, 1 - (y / canvas.clientHeight) * 2), stage.camera);
/// The canvas scrolls with the page, so a place on the screen is not a place on it.
const spot = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const onSheet = (e) => { aim(...spot(e)); const p = ray.ray.intersectPlane(SHEET, v3); return p ? [p.x, max(p.y, -1)] : [0, 0]; };
const toScreen = ([x, y]) => { v3.set(x, y, 0).project(stage.camera); return [(v3.x + 1) / 2 * canvas.clientWidth, (1 - v3.y) / 2 * canvas.clientHeight]; };
const half = () => { aim(canvas.clientWidth, canvas.clientHeight * 0.7); return abs(ray.ray.intersectPlane(SHEET, v3)?.x ?? 3); };

// ---- crayon
let grains = {};
function grain(hex) {
  if (grains[hex]) return grains[hex];
  const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d'), im = g.createImageData(160, 160);
  for (let i = 0; i < im.data.length; i += 4) im.data.set([hex >> 16, (hex >> 8) & 255, hex & 255, Math.random() < 0.16 ? 90 : 215 + Math.random() * 40], i);
  g.putImageData(im, 0, 0); return (grains[hex] = pen.createPattern(c, 'repeat'));
}
function paint() {
  pen.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  const a = toScreen([0, 0]), b = toScreen([0, 1]), unit = a[1] - b[1];
  for (const { points, hex, upTo = 1, fill = 0, width = LINE } of inked) {
    const n = max(2, round(points.length * upTo)); if (points.length < 2 || upTo <= 0) continue;
    pen.strokeStyle = pen.fillStyle = grain(hex); pen.lineWidth = unit * width; pen.lineCap = pen.lineJoin = 'round'; pen.beginPath();
    points.slice(0, n).forEach((p, i) => pen[i ? 'lineTo' : 'moveTo'](...toScreen(p)));
    if (fill) { pen.globalAlpha = fill; pen.fill(); pen.globalAlpha = 1; }
    pen.stroke();
  }
}
function fit() { const k = min(devicePixelRatio || 1, 2); ink.width = canvas.clientWidth * k; ink.height = canvas.clientHeight * k; pen.setTransform(k, 0, 0, k, 0, 0); grains = {}; if (stage) { paint(); aimLamp(); } }

// ---- everybody on the paper. A script gives one pose for each step, twelve to the second.
const scripts = new Set(), run = (g) => { scripts.add(g); return g; };
// The start takes two steps for each picture.
let pace = 1;
function tick() { for (let i = 0; i < pace; i++) step(); }
function step() {
  for (const s of [...scripts]) if (s.next().done) scripts.delete(s);
  if (hand?.being) push(hand);
  for (const b of beings) if (b.d.group.visible) b.life.step();
  for (const b of title) if (b.moves || b.life.busy || b.late) { b.late = b.moves || b.life.busy; b.life.step(); }
  let wet = false; for (const l of sketch) if (l.closed && l.fill < 0.5) { l.fill += 0.1; wet = true; }
  if (wet) paint();
}
function* wait(n) { while (n-- > 0) yield; }
function* until(b) { while (b.life.busy && beings.includes(b)) yield; }
function add(d, seed) { const b = { d, seed, life: alive(d, { seed, calm: true }) }; stage.scene.add(d.group); d.group.visible = false; beings.push(b); return b; }
function leave(b) { const i = beings.indexOf(b); if (i >= 0) beings.splice(i, 1); b.d.dispose(); }
const reach = (b) => max(abs(b.d.left), abs(b.d.right));
/// Runs to `to`, on legs if there are any. Others hop.
function* go(b, to, speed) {
  b.life.freeze({}); const way = Math.sign(to - b.d.origin[0]) || 1, legs = b.d.legs.length > 0;
  for (let i = 0; (to - b.d.origin[0]) * way > 0; i++) {
    const n = Math.floor(i / pace), s = n % 4 < 2 ? 1 : -1, up = n % 2;      // each picture is a new pose, at every pace
    b.d.origin[0] += way * min(speed, abs(to - b.d.origin[0]) + 0.001); b.life.at[1] = (legs ? 0.07 : 0.16) * up;
    b.life.hold = { step: legs ? s * (up ? 0.6 : 1.1) : 0, lift: s * way * (up ? 1 : 0.3), lean: -way * 0.13 - s * 0.03, squash: up ? 1.05 : 0.94, sway: s * 0.5, look: [way, 0], mouth: speed > 0.14 ? 'oh' : 'smile' };
    yield;
  }
  b.life.at[1] = 0; b.life.hold = null;
}

// ---- clay is sculpted by workers, so that nothing on the page stops for it
const asked = new Map(), crew = []; let asks = 0;
try { for (let i = 0; i < min(4, max(1, (navigator.hardwareConcurrency || 2) - 1)); i++) { const w = new Worker(new URL('sculptor.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data }) => { asked.get(data.id)?.(data.works); asked.delete(data.id); }; w.onerror = () => { crew.length = 0; for (const done of asked.values()) done([]); asked.clear(); }; crew.push(w); } } catch { crew.length = 0; }
/// Without workers the list is empty, and the page sculpts for itself.
function commission(make, strokes) {
  const job = { works: null }, id = asks++; if (!crew.length) { job.works = []; return job; }
  job.done = new Promise((r) => asked.set(id, r)).then((works) => { job.works = works; }); crew[id % crew.length].postMessage({ id, make, strokes }); return job;
}
const press = (d, s, from) => claykit.sculpted({ from }, () => d.add(s.local ? { ...s, points: s.points.map(([x, y]) => [x - d.origin[0], y - d.origin[1]]) } : s));
function* build(d, job, strokes) { while (!job.works) yield; for (const [i, s] of strokes.entries()) press(d, s, job.works[i]); }

// ---- the name
const arc = (x, y, rx, ry, from, to) => { const n = max(5, Math.ceil(abs(to - from) / 14)); return Array.from({ length: n + 1 }, (_, i) => { const a = (from + (to - from) * i / n) * PI / 180; return [x + cos(a) * rx, y + sin(a) * ry]; }); };
// Width, lines, and where the two legs start. Each letter is one unit high.
const FONT = {
  C: [0.87, [arc(0.44, 0.5, 0.42, 0.48, 48, 312)], [0.3, 0.6]],
  L: [0.52, [[[0.04, 0.98], [0.04, 0.03], [0.54, 0.03]]], [0.1, 0.44]],
  A: [0.72, [[[0.02, 0.02], [0.36, 0.98], [0.7, 0.02]], [[0.16, 0.36], [0.56, 0.36]]], [0.03, 0.69]],
  Y: [0.68, [[[0.02, 0.98], [0.34, 0.48], [0.66, 0.98]], [[0.34, 0.5], [0.34, 0.02]]], [0.14, 0.54], 0.34],
  P: [0.56, [[[0.04, 0.02], [0.04, 0.98], ...arc(0.26, 0.71, 0.3, 0.27, 90, -90), [0.12, 0.44]]], [-0.12, 0.22], 0.04],
};
const NAME = [['C', 'red', 1.22], ['L', 'orange'], ['A', 'yellow'], ['Y', 'green'], ['P', 'blue', 1.22], ['L', 'purple'], ['A', 'pink'], ['Y', 'red']];
let show = 0;
// The title of the page is the same eight, tiny. Its button has their place, and the text in it is for those who cannot see them.
const title = [], TALL = 1.66;
const slots = () => { let x = 0; return NAME.map(([c, , k = 1]) => { const b = box(FONT[c][1][0]), at = x + (b[0] + b[2]) / 2 * k; x += FONT[c][0] * k + 0.3; return at; }).concat(x - 0.3); };
function seat() {
  const [cx, feet] = toScreen([half() < 1.5 ? half() * 0.36 : 0, 0.02]), tall = feet - toScreen([0, 1.12])[1], h = $('#hint'); h.style.height = `${tall}px`; h.style.width = `${tall * 0.8}px`; h.style.transform = `translate(${cx - tall * 0.4}px, ${feet - tall * 0.973}px)`;
  if (!title.length) return; const s = slots(), wide = s.at(-1) + 0.24, el = $('#again'), row = 52, room = canvas.clientWidth - 2 * (row + 30); el.style.height = el.style.margin = '';
  if (el.offsetHeight / TALL * wide > room) { const h = room / wide * TALL; el.style.height = `${h}px`; el.style.margin = `${(row - h) / 2}px 0`; }      // on a phone it sits between the two round buttons
  el.style.width = `${el.offsetHeight / TALL * wide}px`;
  const q = canvas.getBoundingClientRect(), b0 = el.getBoundingClientRect(), r = { left: b0.left - q.left, width: b0.width, top: b0.top - q.top, bottom: b0.bottom - q.top }, at = (x, y) => { aim(x, y); return ray.ray.intersectPlane(SHEET, new THREE.Vector3()); }, low = at(r.left + r.width / 2, r.bottom), top = at(r.left + r.width / 2, r.top); if (!low || !top) return; const unit = (top.y - low.y) / TALL;
  for (const b of title) { b.seat.scale.setScalar(unit / b.size); b.seat.position.set(low.x + (s[b.place] - (wide - 0.24) / 2) * unit, low.y, 0); }
}
/// Off the paper, and on the shelf at the top. `land` lets it fall in to its place.
function shelve(b) {
  beings.splice(beings.indexOf(b), 1); b.d.group.visible = false; b.d.origin[0] = 0; b.life.at[1] = 0; b.life.hold = null; b.seat = new THREE.Group(); b.seat.add(b.d.group); stage.scene.add(b.seat);
  b.d.group.traverse((o) => { o.castShadow = false; }); title.push(b); seat();
}
function* land(b) {
  aim(canvas.clientWidth / 2, 0); let y = (ray.ray.intersectPlane(SHEET, v3).y - b.seat.position.y) / b.seat.scale.y + 0.3, v = 0; b.moves = true;
  while (y > 0) { b.life.at[1] = y; b.life.hold = { sway: 0.9, step: 0.5, mouth: 'oh', look: [0, -0.7], squash: 1.1 }; yield; b.d.group.visible = true; v += 0.09 * b.size; y -= v; }
  b.life.at[1] = 0; b.life.hold = null; b.life.play('drop'); while (b.life.busy) yield; b.home = true;
  for (const k of [1.08, 0.8, 0.45, 0.15, 0]) { tuck(b, k); b.life.hold = { squash: 1 + 0.12 * (1 - k), look: [0, -0.8], mouth: 'oh' }; yield; }      // the legs go up into it, and it sits down
  for (const k of [0.6, 1]) { b.life.at[1] = -LEG * b.size * k; yield; }
  b.life.hold = null; b.life.play('drop'); while (b.life.busy) yield; yield* wait(4);
  for (const [shut, eyes] of [[0.5, 1], [1, 1], [1, 1.12], [1, 0.7], [1, 0.3], [1, 0]]) { b.life.hold = { shut, eyes }; yield; }                    // the eyes close and go in as well: now it is only a letter
  b.moves = false;
}
const LEG = 0.3;
function tuck(b, k) { for (const { mesh } of b.legs) { mesh.visible = k > 0; mesh.scale.y = max(k, 0.01); mesh.position.y = b.hip * (1 - k); } }
function* intro() {
  stage.clock.fps = 24; pace = 2;                          // the name runs at four times the speed of the play after it
  const mine = ++show, wide = canvas.clientWidth / canvas.clientHeight, two = wide < 1, rows = two ? [NAME.slice(0, 4), NAME.slice(4)] : [NAME];
  const gap = 0.33, width = max(...rows.map((r) => r.reduce((s, [c, , k = 1]) => s + FONT[c][0] * k + gap, -gap))), size = min(two ? 0.68 : 0.86, (half() * 2 - (two ? 0.45 : 1)) / width), leg = LEG * size, all = [];
  rows.forEach((row, r) => {
    const base = two ? (r ? 0.3 : 1.55) : 0.55; let x = -row.reduce((s, [c, , k = 1]) => s + FONT[c][0] * k + gap, -gap) * size / 2;
    for (const [c, name, k = 1] of row) {
      const [w, lines, feet, stem] = FONT[c], z = size * k, put = ([u, v]) => [x + u * z, v * z + base];
      all.push({ base, name, lines: lines.map((l) => ({ points: dense(l.map(put)), hex: COLORS[name], upTo: 0, width: 0.17 * size })), legs: feet.map((u) => [put([stem ?? u, 0.05]), put([u, -leg / z])]) });
      x += (w * k + gap) * size;
    }
  });
  const letters = all.map((l, k) => { const make = { seed: 3 + k * 5, line: 0.095 * size }, strokes = [...l.lines.map((q) => q.points), ...l.legs].map((points) => ({ points, color: COLORS[l.name] })); return { ...l, d: doodle([], make), strokes, job: commission(make, strokes) }; });
  let made = 0; const guests = invite();
  for (const l of letters) for (const q of l.lines) inked.add(q);
  // The crayon writes, and the clay for it is made out of sight at the same time.
  run((function* () { for (const l of letters) { yield* build(l.d, l.job, l.strokes); made++; yield; } })());
  for (let i = 0; i < letters.length * 2.5 + 5; i++) {
    letters.forEach((l, k) => { const t = (i - k * 2.5) / 5; l.lines.forEach((q, j) => { q.upTo = min(1, max(0, t * l.lines.length - j)); }); });
    paint(); yield;
  }
  while (made < letters.length) yield;
  if (mine !== show) return;
  const cast = letters.map((l, k) => { const b = add(l.d, 3 + k * 5); b.legs = b.d.pieces.slice(-2); for (const p of b.d.pieces.slice(1, -2)) p.attach = null; for (const p of b.legs) p.mesh.visible = false; b.life.at[1] = l.base - leg; b.place = k; b.size = size; b.hip = leg + 0.05 * size; b.lines = l.lines; b.high = l.base > 1; return b; });
  for (const b of cast) { run((function* () { b.d.group.visible = true; b.life.play('born'); yield; for (const q of b.lines) inked.delete(q); paint(); })()); yield* wait(1); }
  for (const b of cast) yield* until(b);
  if (calm) { yield* wait(30); for (const b of cast) { shelve(b); b.d.group.visible = true; tuck(b, 0); b.life.at[1] = -LEG * b.size; b.life.hold = { eyes: 0 }; b.life.step(); } settled(); stage.clock.fps = 12; pace = 1; ready(); yield* friends(mine, guests); return; }
  yield* wait(2);
  for (const b of cast) {                                  // legs, and what a surprise they are
    run((function* () {
      const from = b.life.at[1]; b.life.freeze({ look: [0, -1], mouth: 'oh', squash: 0.93 }); yield; yield;
      for (const p of b.legs) p.mesh.visible = true;
      for (const k of [0.4, 0.85, 1.2, 1.08, 1]) { b.life.at[1] = from + leg * k; yield; }
      if (b.high) { b.life.hold = { look: [0, -0.9] }; b.down = true; while (!b.clear) yield; }      // on a phone the name has two rows, and the lower one goes first
      if (from > 0.05) { let y = from + leg, v = 0; while (y > 0) { v += 0.05; y = max(0, y - v); b.life.at[1] = y; b.life.hold = { sway: 0.8, mouth: 'oh', look: [0, -0.7], squash: 1.08 }; yield; } }
      b.life.at[1] = 0; b.life.hold = null; b.life.play('drop'); b.down = true; yield* until(b); b.landed = true;
    })());
    yield;
  }
  while (!cast.every((b) => b.down && !b.life.busy)) yield;
  yield* wait(4);
  const order = [...cast].sort((a, b) => b.d.origin[0] - a.d.origin[0]), last = cast[0];
  for (const high of [false, true]) {
    const row = order.filter((b) => b.high === high); if (!row.length) continue;
    if (high) { while (beings.some((b) => !b.high)) yield; for (const b of row) b.clear = true; while (!row.every((b) => b.landed)) yield; }
    for (const b of row) if (b !== last) { run((function* () { yield* go(b, half() + reach(b) + 0.4, 0.17); shelve(b); yield* land(b); })()); yield* wait(4); }
  }
  last.life.freeze({ look: [1, 0] }); yield* wait(8);      // C is left alone, sees the others up there, and runs too
  last.life.freeze({ look: [0.4, 1], mouth: 'oh' }); yield* wait(10);
  last.life.hold = null; last.life.play('amazed'); yield* until(last);
  yield* go(last, half() + reach(last) + 0.4, 0.21); shelve(last); run(land(last)); while (!cast.every((b) => b.home)) yield;
  stage.clock.fps = 12; pace = 1; settled(); ready(); yield* wait(10);
  if (mine === show) yield* friends(mine, guests);
}
const dense = (l) => l.flatMap(([x, y], i) => { if (!i) return [[x, y]]; const [u, v] = l[i - 1], n = max(1, Math.ceil(hypot(x - u, y - v) / 0.03)); return Array.from({ length: n }, (_, k) => [u + (x - u) * (k + 1) / n, v + (y - v) * (k + 1) / n]); });

// Two who live in the app come to look at the free paper.
const ring = (x, y, rx, ry) => arc(x, y, rx, ry, 100, 455);
const CAST = [
  { seed: 4, name: 'blue', side: -1, lines: [ring(0, 0.62, 0.36, 0.4), [[-0.16, 0.3], [-0.17, 0]], [[0.16, 0.3], [0.17, 0]], [[-0.3, 0.6], [-0.58, 0.42]], [[0.3, 0.62], [0.56, 0.9]]] },
  { seed: 9, name: 'red', side: 1, lines: [[[-0.36, 0.72], [-0.34, 1.12], [-0.12, 0.97], [0.12, 0.97], [0.34, 1.12], [0.36, 0.72], [0.3, 0.37], [0, 0.27], [-0.3, 0.37], [-0.36, 0.7]], [[-0.17, 0.42], [-0.18, 0.04]], [[0.17, 0.42], [0.18, 0.04]], ring(0, 0.43, 0.13, 0.07)] },
];
const invite = () => (half() < 1.5 ? CAST.slice(0, 1) : CAST).map(({ seed, name, side, lines }) => {
  const away = side * (half() + 0.7), strokes = lines.map((l, k) => ({ points: dense(l).map(([x, y]) => [x + away, y]), color: COLORS[k === 3 && name === 'red' ? 'white' : name] }));
  return { seed, side, strokes, job: commission({ seed }, strokes) };
});
function* friends(mine, guests) {
  for (const { seed, side, strokes, job } of guests) {
    const d = doodle([], { seed }); yield* build(d, job, strokes); yield;
    if (mine !== show) { d.dispose(); return; }
    const b = add(d, seed); d.group.visible = true; b.guest = true;
    run((function* () { const home = side * min(half() * 0.62, 1.9); if (calm) d.origin[0] = home; else yield* go(b, home, 0.08); if (!beings.includes(b)) return; b.life.play('wave'); yield* until(b); free(b); })());
    yield* wait(8);
  }
}
/// The window has a new size: a guest without a place leaves, and nobody stands outside.
function gather() {
  const h = half(); if (scripts.size) return;
  for (const b of [...beings]) { if (b.guest && b.seed === CAST[1].seed && h < 1.5) leave(b); else if (abs(b.d.origin[0]) > h * 0.7) b.d.origin[0] = Math.sign(b.d.origin[0]) * h * 0.62; }
}
const free = (b) => { const life = alive(b.d, { seed: b.seed }); life.at = b.life.at; b.life = life; };

const settled = () => document.documentElement.classList.add('clay');
const opened = () => document.documentElement.classList.add('open');
/// The lamp above the floor comes on, with one flicker.
function* lampOn() { aimLamp(); for (const v of calm ? [1] : [0.35, 0.1, 0.5, 0.75, 0.9, 1]) { claykit.spot.value.x = v; yield; } }
/// The round light holds both guests, on each size of screen.
function aimLamp() { const h = half(); claykit.spot.value.y = h < 1.5 ? h * 1.15 : min(h * 0.62, 1.9) + 0.95; claykit.spot.value.z = tallNow(canvas.clientWidth / canvas.clientHeight) * 1.25; }
function ready() {
  opened();
  document.documentElement.classList.add('ready'); run(lampOn());
}

// ---- drawing and pressing
let hand = null;
let growing = 0;
const hint = () => { $('#hint').classList.toggle('off', !!(sketch.length || hand?.line || growing || beings.some((b) => b.made && !b.going))); };
const tidyUp = () => { hint(); $('#grow').disabled = !sketch.length; $('#undo').disabled = $('#reset').disabled = !sketch.length && !beings.some((b) => b.made && !b.going); };
const refresh = () => { stage.renderer.shadowMap.needsUpdate = true; stage.redraw(); };
canvas.addEventListener('pointerdown', (e) => {
  if (hand || !e.isPrimary || !document.documentElement.classList.contains('ready')) return;
  canvas.setPointerCapture(e.pointerId); const p = onSheet(e);
  const hit = sketch.some((l) => l.points.some((q) => hypot(q[0] - p[0], q[1] - p[1]) < 0.3)) ? null : touched(e);
  if (hit) { grab(e, hit); return; }
  const line = { points: [p], hex: COLORS[color], fill: 0 }; hand = { id: e.pointerId, line, x: e.clientX, y: e.clientY, at: e.timeStamp }; inked.add(line); hint();
});
canvas.addEventListener('pointermove', (e) => {
  if (hand?.id !== e.pointerId) return;
  if (hand.line) { for (const q of e.getCoalescedEvents?.() ?? [e]) { const p = onSheet(q), l = hand.line.points, [x, y] = l.at(-1); if (hypot(p[0] - x, p[1] - y) > 0.012) l.push(p); } paint(); return; }
  const dx = onSheet(e)[0] - hand.from; if (abs(dx) > 0.12 || hand.moves) { hand.moves = true; hand.to = hand.home + dx; }
});
const up = (e) => {
  if (hand?.id !== e.pointerId) return; const h = hand; hand = null;
  if (h.being) { release(h); return; }
  // A quick flick up on the empty paper is somebody who wants to see the rest of the page.
  if (e.pointerType === 'touch' && !sketch.length && e.timeStamp - h.at < 400 && h.y - e.clientY > 110 && abs(e.clientX - h.x) < (h.y - e.clientY) * 0.3) { inked.delete(h.line); paint(); hint(); $('#film').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); return; }
  const l = h.line, span = l.points.reduce((s, p, i) => (i ? s + hypot(p[0] - l.points[i - 1][0], p[1] - l.points[i - 1][1]) : 0), 0);
  if (span < 0.08) {                                       // a tap on the drawing is a dot, for an eye
    const [x, y] = l.points[0]; if (!sketch.some((q) => q.points.some((p) => hypot(p[0] - x, p[1] - y) < 0.7))) { inked.delete(l); paint(); hint(); return; }
    l.points = ring(x, y, 0.035, 0.035);
  }
  l.closed = isClosed(l.points); sketch.push(l); tidyUp(); paint();
};
canvas.addEventListener('pointerup', up);
// The browser took the finger to scroll with it: the line that it began is not a drawing.
canvas.addEventListener('pointercancel', (e) => { if (hand?.id !== e.pointerId || hand.being) { up(e); return; } inked.delete(hand.line); hand = null; paint(); tidyUp(); });

function touched(e) {
  aim(...spot(e)); const hit = ray.intersectObjects(beings.filter((b) => b.d.group.visible && !b.going).map((b) => b.d.group), true)[0]; if (!hit) return null;
  let o = hit.object; while (o && !beings.some((b) => b.d.group === o)) o = o.parent;
  return { being: beings.find((b) => b.d.group === o), hit };
}
function grab(e, { being, hit }) {
  hand = { id: e.pointerId, being, age: 0, from: onSheet(e)[0], home: being.d.origin[0] };
  const piece = hit.object.userData.piece;
  if (piece?.base) {                                       // the same spot on the clay at rest, because it is bent into a pose now
    const g = hit.object.geometry.attributes.position, { a, b, c } = hit.face, w = new THREE.Vector3(), P = [a, b, c].map((i) => new THREE.Vector3().fromBufferAttribute(g, i));
    THREE.Triangle.getBarycoord(hit.object.worldToLocal(hit.point.clone()), ...P, w); const mix = (r) => [0, 1, 2].map((k) => r[a * 3 + k] * w.x + r[b * 3 + k] * w.y + r[c * 3 + k] * w.z), n = mix(piece.baseN), l = hypot(...n) || 1, r = min(0.17, 0.07 + max(being.d.width, being.d.height) * 0.07);
    if (being.d.marks.length > 5) being.d.marks.shift();
    hand.mark = { r, depth: r * 0.3, path: [{ p: mix(piece.base), n: n.map((v) => v / l) }] }; being.d.marks.push(hand.mark);
  }
  thup(); push(hand); being.life.step(); refresh();
}
// It sinks under the finger and throws its arms and legs about.
function push(h) {
  const b = h.being, k = min(1, ++h.age / 9), wave = sin(h.age * 2.1), side = h.from < b.d.origin[0] ? 1 : -1;
  if (h.moves) {
    if (h.mark) { h.mark.depth = 0; b.d.marks.splice(b.d.marks.indexOf(h.mark), 1); b.d.remark(); h.mark = null; }
    b.d.origin[0] = h.to; b.life.at[1] = 0.18; b.life.freeze({ squash: 1.08, sway: wave * 0.8, step: sin(h.age * 1.6), lean: 0.05 * wave, mouth: 'oh' }); return;
  }
  b.life.freeze({ squash: 0.93 - 0.24 * k, bend: side * 0.05 + 0.04 * wave * k, sway: (0.4 + 0.7 * k) * wave, step: (0.4 + 0.7 * k) * sin(h.age * 2.1 + 0.8), shut: h.age % 9 > 6 ? 0.8 : 0.1, mouth: 'oh' });
  if (h.mark) { h.mark.depth = min(h.mark.r * 0.6, h.mark.r * (0.3 + h.age * 0.04)); b.d.remark(); }
}
function release({ being: b, mark, age, moves }) {
  b.life.hold = null; b.life.at[1] = 0; plop(); free(b); b.life.play(moves ? 'drop' : age > 9 ? 'spring' : 'giggle');
  if (mark) run((function* () { for (let i = 0; i < 12 && beings.includes(b); i++) { mark.depth += (mark.r * 0.1 - mark.depth) * 0.3; b.d.remark(); yield; } })());
}

// ---- crayon becomes clay. Lines that meet are one creature.
const box = (pts) => pts.reduce((b, [x, y]) => [min(b[0], x), min(b[1], y), max(b[2], x), max(b[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
const holds = (a, b) => { if (!a.closed) return false; const p = box(a.points), q = box(b.points); return q[0] > p[0] && q[2] < p[2] && q[1] > p[1] && q[3] < p[3]; };
const meets = (a, b) => holds(a, b) || holds(b, a) || dense(a.points).some(([x, y]) => dense(b.points).some(([u, v]) => hypot(x - u, y - v) < 0.14));
const areaOf = (l) => { const b = box(l.points); return (b[2] - b[0]) * (b[3] - b[1]); };
function grow() {
  const left = sketch.splice(0); tidyUp();
  while (left.length) { const g = [left.shift()]; for (let i = 0; i < g.length; i++) for (let k = left.length - 1; k >= 0; k--) if (meets(g[i], left[k])) g.push(...left.splice(k, 1)); growing++; run(raise(g)); }
  hint();
}
function* raise(lines) {
  let under = 0.02 - min(...lines.map((l) => box(l.points)[1]));      // drawn below the ground: it slides up onto it first
  while (under > 0) { const s = min(under, 0.12); under = under - s < 1e-6 ? 0 : under - s; for (const l of lines) l.points = l.points.map(([x, y]) => [x, y + s]); paint(); yield; }
  const order = [...lines], body = [...lines].sort((a, b) => (b.closed - a.closed) || areaOf(b) - areaOf(a))[0];
  lines.sort((a, b) => (b === body) - (a === body) || order.indexOf(a) - order.indexOf(b));
  const seed = 1 + Math.floor(Math.random() * 250), d = doodle([], { seed });
  const strokes = lines.map((l) => {                       // a mark in the color of the clay under it is dark, or it does not show
    const on = lines.slice(0, lines.indexOf(l)).findLast((q) => holds(q, l)), hex = on && on.hex === l.hex ? (l.hex === COLORS.black ? 0xf1e6d0 : COLORS.black) : l.hex;
    return { points: l.points.map(([x, y]) => [x, y]), color: hex, local: l !== body };
  });
  yield* build(d, commission({ seed }, strokes), strokes); yield;
  while (beings.length >= MOST) { const b = beings.find((q) => q.guest) ?? beings[0]; beings.splice(beings.indexOf(b), 1); beings.unshift(b); b.going = true; const s = go(b, (b.d.origin[0] < 0 ? -1 : 1) * (half() + reach(b) + 0.3), 0.2); while (!s.next().done) yield; leave(b); }
  const b = add(d, seed), low = max(0, box(body.points)[1] + d.foot); b.life.at[1] = low; d.group.visible = true; b.life.play('born'); plop(); yield;
  for (const l of lines) inked.delete(l); paint(); yield* until(b);
  if (low > 0.02) { b.life.freeze({ squash: 1.08, sway: 0.6, look: [0, -0.6], mouth: 'oh' }); let y = low, v = 0; while (y > 0) { v += 0.055 + low * 0.03; y = max(0, y - v); b.life.at[1] = y; yield; } b.life.hold = null; }
  thup(0.8); b.life.play('drop'); yield* until(b); free(b); b.life.play('wave'); b.made = true; growing--; tidyUp();
}

// ---- the page
const lump = blob(canvas, { still: calm, ground: () => toScreen([0, 0])[1] + canvas.getBoundingClientRect().top });
function choose(name) { color = name; for (const b of lumps.children) b.ariaPressed = String(b.dataset.name === name); lump.wear(Object.keys(COLORS).indexOf(name), '#' + COLORS[name].toString(16).padStart(6, '0')); }
Object.keys(COLORS).forEach((name, n) => {
  const b = document.createElement('button'); b.type = 'button'; b.ariaLabel = `${name} clay`; b.dataset.name = name; b.style.setProperty('--n', n); b.classList.toggle('pale', name === 'white' || name === 'yellow');
  b.innerHTML = '<i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 13 10 18.5 20 6.5"/></svg></i>'; b.onclick = () => { choose(name); thup(0.5); }; lumps.append(b);
});
choose(color);
$('#grow').onclick = grow;
// One step back: the last line, or the last creature if there are no lines.
$('#undo').onclick = () => { if (sketch.length) { inked.delete(sketch.pop()); paint(); } else { const b = beings.findLast((q) => q.made && !q.going); if (b) leave(b); refresh(); } plop(); tidyUp(); };
// Empty paper: whoever was drawn runs off, and the two from the app are there again.
$('#reset').onclick = () => {
  for (const l of sketch.splice(0)) inked.delete(l); paint(); plop();
  for (const b of beings.filter((q) => q.made && !q.going)) { b.going = true; run((function* () { yield* go(b, (b.d.origin[0] < 0 ? -1 : 1) * (half() + reach(b) + 0.4), 0.2); leave(b); })()); }
  tidyUp(); const gone = invite().filter((g) => !beings.some((b) => b.guest && b.seed === g.seed)); if (gone.length) run(friends(show, gone));
};
$('#again').onclick = () => {
  if (scripts.size) return;
  for (const b of [...beings]) leave(b); for (const l of sketch.splice(0)) inked.delete(l); tidyUp(); document.documentElement.classList.remove('ready', 'clay'); claykit.spot.value.x = 0; for (const b of title.splice(0)) { b.d.dispose(); b.seat.removeFromParent(); } paint(); run(intro());
};
try {
  stage = await mountStage({ scene: set, canvas, maxPixels: 3.2e6 });
  fit(); let size = [canvas.clientWidth, canvas.clientHeight].join();
  addEventListener('resize', () => requestAnimationFrame(() => { const now = [canvas.clientWidth, canvas.clientHeight].join(); if (now === size) return; size = now; fit(); seat(); gather(); refresh(); }));
  // Out of sight, the clay rests.
  if (!calm) new IntersectionObserver(([e]) => { if (e.isIntersecting) stage.play(); else stage.pause(); }).observe(canvas);
  // One creature nobody sees gets the shaders ready while the loader is up. It stays, or they are thrown away.
  const strokes = [{ points: arc(0, 0.6, 0.3, 0.3, 0, 355), color: COLORS.red }], job = commission({ seed: 1 }, strokes); await job.done;
  const d = doodle([], { seed: 1 }), life = alive(d, { seed: 1, calm: true }); press(d, strokes[0], job.works[0]); stage.scene.add(d.group); life.freeze({ shut: 0.5 }); life.step(); refresh(); d.group.visible = false; refresh();
  stage.renderer.getContext().finish(); opened(); run(intro());
  if (calm) setInterval(() => { if (scripts.size || hand || sketch.length || beings.some((b) => b.life.busy)) { tick(); refresh(); } }, 1000 / 12);     // the page stands still until something happens
} catch (e) { console.error(e); ready(); }                 // without WebGL the words are still there
