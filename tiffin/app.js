// Noontin: fill steel tins on a table, close the handle over them, send them.
import * as THREE from 'three';

const $ = (s) => document.querySelector(s);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = () => innerWidth >= 900;

const MENU = {
  egg: ['Fried egg and beef', 'Over rice, with spring onion and sesame', 4.8],
  tomato: ['Tomato and corn', 'Black beans, lime and parsley', 3.9],
  prawn: ['Prawn noodles', 'Rice noodles, bean sprouts, crushed peanut', 5.6],
  soup: ['Lentil soup', 'Red lentils, cumin and fried bread', 3.4],
  leaf: ['Leaf salad', 'White cheese, beetroot crisps, walnut', 4.1],
  orzo: ['Tomato orzo', 'Little pasta, chilli and a lot of herbs', 4.4],
  corn: ['Corn and black beans', 'Charred corn, courgette, coriander', 3.8],
  kale: ['Chopped kale', 'Sesame, lemon and salt', 3.2],
  rice: ['Rice pudding', 'Cold, with redcurrants', 2.9],
  berries: ['Strawberry and blueberry', 'Nothing added', 3.1],
};
const KEYS = Object.keys(MENU);
const store = { get() { try { return JSON.parse(localStorage.getItem('noontin') || '[]'); } catch (e) { return []; } }, add(x) { try { localStorage.setItem('noontin', JSON.stringify([x, ...this.get()].slice(0, 12))); } catch (e) { /* private window */ } } };

let picks = ['egg', 'tomato', 'soup'];
let sel = 0;
let at = 'fill';

// ---- Table ----
const canvas = $('#table');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#2f7d4f');
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
const loader = new THREE.TextureLoader();
let awake = 60;
const wake = (n = 60) => { awake = Math.max(awake, n); };
const pm = new THREE.PMREMGenerator(renderer);
loader.load('room.webp', (t) => { t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; scene.environment = pm.fromEquirectangular(t).texture; scene.environmentRotation.y = 1.2; wake(); });
scene.environmentIntensity = 0.95;
const sun = new THREE.DirectionalLight('#fff0d8', 2.6);
sun.position.set(-5, 9, 3.5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 26 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.02;
sun.shadow.radius = 4;
scene.add(sun);

const drawn = (w, h, f, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
// Gingham, woven: the squares are made by the crossing threads.
const weave = drawn(1024, 1024, (g, w) => {
  const im = g.createImageData(w, w);
  const green = [38, 116, 66]; const white = [250, 248, 238];
  for (let y = 0; y < w; y += 1) for (let x = 0; x < w; x += 1) {
    const warp = Math.floor(x / 128) % 2; const weft = Math.floor(y / 128) % 2;
    const top = (Math.floor(x / 4) + Math.floor(y / 4)) % 2;
    const c = (top ? warp : weft) ? green : white;
    const s = 0.9 + 0.1 * Math.sin((top ? y : x) * Math.PI / 4) + (Math.random() - 0.5) * 0.07;
    const i = (y * w + x) * 4;
    im.data[i] = c[0] * s; im.data[i + 1] = c[1] * s; im.data[i + 2] = c[2] * s; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
});
weave.repeat.set(9, 9);
const clothGeo = new THREE.PlaneGeometry(26, 26, 160, 160);
{ const p = clothGeo.attributes.position; for (let i = 0; i < p.count; i += 1) { const x = p.getX(i); const y = p.getY(i); const far = clamp(Math.hypot(x, y) / 5 - 0.35); p.setZ(i, (Math.sin(x * 0.9 + y * 0.5) * 0.05 + Math.sin(x * 0.35 - y * 1.3 + 1) * 0.06 + Math.max(0, Math.sin(x * 1.7 + y * 0.7)) ** 6 * 0.1) * far); } clothGeo.computeVertexNormals(); }
const cloth = new THREE.Mesh(clothGeo, new THREE.MeshStandardMaterial({ map: weave, roughness: 0.95, envMapIntensity: 0.5 }));
cloth.rotation.x = -Math.PI / 2;
cloth.receiveShadow = true;
scene.add(cloth);

// Spun steel has fine rings.
const rings = drawn(8, 512, (g, w, h) => { for (let y = 0; y < h; y += 1) { const v = 120 + Math.random() * 60; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, w, 1); } }, false);
rings.repeat.set(1, 2);
const steel = new THREE.MeshStandardMaterial({ color: '#d9dcde', metalness: 1, roughness: 0.42, roughnessMap: rings, bumpMap: rings, bumpScale: 0.25, side: THREE.DoubleSide });
const bright = new THREE.MeshStandardMaterial({ color: '#e6e8ea', metalness: 1, roughness: 0.16 });
const lathe = (pts, mat) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 72), mat); m.castShadow = true; m.receiveShadow = true; return m; };
const TH = 0.62;
const wall = [[0, 0], [0.8, 0], [0.88, 0.012], [0.93, 0.05], [0.95, 0.1], [0.96, 0.4], [0.965, 0.48], [1.0, 0.5], [1.012, 0.515], [1.012, 0.54], [1.0, 0.555], [1.0, TH - 0.03], [1.022, TH - 0.015], [1.022, TH + 0.01], [1.0, TH + 0.02], [0.978, TH + 0.005], [0.972, TH - 0.03], [0.93, 0.44], [0.92, 0.1], [0, 0.06]];
const foods = {};
const face = (() => { // Round patch with rings of points, so it can be raised.
  const g = new THREE.BufferGeometry();
  const seg = 72; const rr = 26; const p = []; const uv = []; const ix = [];
  for (let r = 0; r <= rr; r += 1) for (let s = 0; s <= seg; s += 1) { const a = s / seg * Math.PI * 2; const q = r / rr; p.push(Math.cos(a) * q * 0.957, 0, -Math.sin(a) * q * 0.957); uv.push(0.5 + Math.cos(a) * q * 0.485, 0.5 + Math.sin(a) * q * 0.485); if (r < rr && s < seg) { const i = r * (seg + 1) + s; ix.push(i, i + seg + 1, i + 1, i + 1, i + seg + 1, i + seg + 2); } }
  g.setIndex(ix); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return g;
})();
KEYS.forEach((k) => {
  const geo = face.clone();
  const map = loader.load(`${k}.webp`, (t) => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d'); g.filter = 'blur(1px)'; g.drawImage(t.image, 0, 0, 64, 64);
    const d = g.getImageData(0, 0, 64, 64).data; const p = geo.attributes.position; const uv = geo.attributes.uv;
    const amount = { soup: 0.05, rice: 0.05, kale: 0.12 }[k] || 0.13;
    for (let i = 0; i < p.count; i += 1) { const x = clamp(Math.floor(uv.getX(i) * 64), 0, 63); const y = clamp(Math.floor((1 - uv.getY(i)) * 64), 0, 63); const o = (y * 64 + x) * 4; const l = (d[o] * 0.4 + d[o + 1] * 0.45 + d[o + 2] * 0.15) / 255; const e = Math.hypot(p.getX(i), p.getZ(i)) / 0.957; p.setY(i, (l - 0.35) * amount * (1 - e ** 8) + 0.05 * (1 - e * e)); }
    p.needsUpdate = true; geo.computeVertexNormals(); wake();
  });
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  foods[k] = { geo, mat: new THREE.MeshPhysicalMaterial({ map, roughness: 0.55, clearcoat: k === 'soup' ? 0.6 : 0.25, clearcoatRoughness: 0.3, envMapIntensity: 0.45 }) };
});
class Tin {
  constructor(key) {
    this.g = new THREE.Group(); this.body = new THREE.Group(); this.g.add(this.body);
    this.body.add(lathe(wall, steel));
    this.food = new THREE.Mesh(foods[key].geo, foods[key].mat); this.food.position.y = 0.475; this.food.receiveShadow = true; this.food.rotation.y = Math.random() * 0.8 - 0.4; this.body.add(this.food);
    this.key = key; this.pos = V(0, 6, -2); this.s = 0.7; this.to = V(0, 0, 0); this.ts = 1; this.vel = V(0, 0, 0); this.flip = 0; this.next = null; this.lean = 0;
    scene.add(this.g);
  }
  set(key, dir) { if (still) { this.food.geometry = foods[key].geo; this.food.material = foods[key].mat; this.key = key; return; } this.next = key; this.dir = dir; this.flip = 0.001; }
  step(dt) {
    ['x', 'y', 'z'].forEach((a) => { this.vel[a] += ((this.to[a] - this.pos[a]) * 130 - this.vel[a] * 15) * dt; this.pos[a] += this.vel[a] * dt; });
    this.s += (this.ts - this.s) * Math.min(1, dt * 9);
    let hop = 0; let rot = 0;
    if (this.flip) {
      this.flip += dt * 2.1; const f = Math.min(1, this.flip); hop = Math.sin(f * Math.PI) * 1.7; rot = ease(f) * Math.PI * 2 * (this.dir || 1);
      if (f > 0.5 && this.next) { this.key = this.next; this.food.geometry = foods[this.next].geo; this.food.material = foods[this.next].mat; this.next = null; }
      if (f >= 1) { this.flip = 0; this.vel.y = -5; }
      wake();
    }
    this.g.position.set(this.pos.x, Math.max(0, this.pos.y) + hop, this.pos.z);
    this.g.scale.setScalar(this.s);
    this.body.position.y = TH / 2; this.body.children.forEach((c, i) => { c.position.y = (i ? 0.475 : 0) - TH / 2; });
    this.body.rotation.set(0, 0, -rot + this.lean);
    if (this.vel.length() > 0.01) wake(20);
  }
}
// Lid, frame and handle.
const lid = lathe([[0, 0.17], [0.3, 0.16], [0.7, 0.11], [0.9, 0.06], [0.97, 0.03], [1.03, 0.03], [1.04, 0.0], [1.03, -0.09], [1.01, -0.09], [1.0, 0], [0, 0.1]], steel);
const knob = lathe([[0, 0.34], [0.09, 0.33], [0.13, 0.28], [0.1, 0.22], [0.05, 0.19], [0.06, 0.15]], bright); lid.add(knob); scene.add(lid);
const frame = new THREE.Group(); scene.add(frame);
const ringM = lathe([[0.7, 0], [1.0, 0], [1.06, 0.015], [1.06, 0.05], [1.04, 0.05], [1.02, 0.02], [0.7, 0.015]], bright); frame.add(ringM);
const straps = [-1, 1].map((k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1, 0.2), bright); m.position.x = k * 1.075; m.castShadow = true; frame.add(m); return m; });
const handle = new THREE.Group(); frame.add(handle);
const arch = new THREE.CatmullRomCurve3([V(-1.09, 0, 0), V(-1.09, 0.5, 0), V(-0.98, 0.82, 0), V(-0.6, 0.98, 0), V(0, 1.02, 0), V(0.6, 0.98, 0), V(0.98, 0.82, 0), V(1.09, 0.5, 0), V(1.09, 0, 0)]);
const bow = new THREE.Mesh(new THREE.TubeGeometry(arch, 80, 0.045, 12), bright); bow.castShadow = true; handle.add(bow);
const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.62, 8, 20), new THREE.MeshStandardMaterial({ color: '#d8341f', roughness: 0.35 })); grip.rotation.z = Math.PI / 2; grip.position.y = 1.015; grip.castShadow = true; handle.add(grip);
[-1, 1].forEach((k) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 20), bright); m.rotation.z = Math.PI / 2; m.position.x = k * 1.11; handle.add(m); });

let tins = picks.map((k) => new Tin(k));
let gone = [];
const pack = { shut: 0, goal: 0, swing: 0, vel: 0, lift: 0, liftGoal: 0 };
const cam = { eye: V(0, 7, 6), at: V(0, 0, 0) };

const money = (n) => `€${n.toFixed(2)}`;
const total = () => picks.reduce((a, k) => a + MENU[k][2], 0);
function layout() {
  const n = tins.length;
  tins.forEach((t, i) => {
    if (pack.goal) { t.to.set(0, 0.03 + i * TH * 0.93, 0); t.ts = 1; return; }
    const back = (i - sel - 1 + n) % n;
    if (i === sel) { t.to.set(0, 0, 1.05); t.ts = 1.06; } else { const m = n - 1; t.to.set((back - (m - 1) / 2) * (m > 2 ? 1.27 : 1.62), 0, -1.32 - Math.abs(back - (m - 1) / 2) * -0.12); t.ts = m > 2 ? 0.59 : 0.74; }
  });
  wake();
}
function write() {
  const [name, about, price] = MENU[picks[sel]];
  $('#dish').textContent = name; $('#about').textContent = `${about}. ${money(price)}`;
  $('#sum').textContent = money(total()); $('#sum2').textContent = money(total());
  $('#less').disabled = picks.length < 2; $('#more').disabled = picks.length > 3;
}
function change(d) {
  if (at !== 'fill' || tins[sel].flip) return;
  let i = KEYS.indexOf(picks[sel]);
  do i = (i + d + KEYS.length) % KEYS.length; while (picks.includes(KEYS[i]) && picks.length < KEYS.length);
  picks[sel] = KEYS[i]; tins[sel].set(KEYS[i], d); write(); wake(); $('#hint').style.opacity = 0;
  if (navigator.vibrate) navigator.vibrate(12);
}
function show(name) {
  at = name; $('#app').dataset.at = name;
  ['fill', 'send', 'ride', 'past'].forEach((k) => { $(`#${k}`).hidden = k !== name; });
  $('#back').hidden = name !== 'send'; $('#old').hidden = name !== 'fill'; $('#hint').hidden = name !== 'fill';
  pack.goal = name === 'send' || name === 'ride' ? 1 : 0;
  pack.liftGoal = name === 'ride' ? 1 : 0;
  layout(); size();
}
$('#prev').onclick = () => change(-1);
$('#next').onclick = () => change(1);
$('#more').onclick = () => { const k = KEYS.find((x) => !picks.includes(x)); picks.push(k); const t = new Tin(k); t.pos.set(0, 5, 1); tins.push(t); sel = tins.length - 1; write(); layout(); };
$('#less').onclick = () => { const [t] = tins.splice(sel, 1); picks.splice(sel, 1); t.to.set(-6, 1.5, 1.5); gone.push(t); sel = Math.min(sel, tins.length - 1); write(); layout(); };
$('#shut').onclick = () => show('send');
$('#back').onclick = () => show('fill');
document.querySelectorAll('.chips').forEach((c) => c.addEventListener('click', (e) => { if (e.target.tagName !== 'BUTTON') return; [...c.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.target))); }));
const chosen = (id) => $(`#${id} [aria-pressed=true]`).textContent;
let clock = [];
$('#order').onclick = () => {
  const place = chosen('place'); const time = chosen('time');
  store.add({ picks: [...picks], when: new Date().toISOString(), total: total() });
  show('ride');
  const steps = [...$('#steps').children];
  const say = (n, a, b) => { steps.forEach((s, i) => s.classList.toggle('on', i <= n)); $('#now').textContent = a; $('#now2').textContent = b; };
  $('#open').disabled = true;
  say(1, 'Closed and warm', `${place}, ${time}. The rider is putting on a helmet.`);
  clock = [setTimeout(() => { say(2, 'On the bicycle', 'It swings, but the latch holds.'); pack.vel += 2.4; }, 3200), setTimeout(() => { say(2, 'Two streets away', 'Wash your hands.'); pack.vel -= 2; }, 7600), setTimeout(() => { say(3, 'It is here', `${place}. Mind the lid, the steel is hot.`); pack.liftGoal = 0; $('#open').disabled = false; wake(200); if (navigator.vibrate) navigator.vibrate([40, 60, 40]); }, 12000)];
};
$('#open').onclick = () => { clock.forEach(clearTimeout); show('fill'); $('#hint').textContent = 'Eat. Then fill it for tomorrow'; $('#hint').style.opacity = 1; };
$('#old').onclick = () => {
  const l = store.get();
  $('#list').replaceChildren(...(l.length ? l.map((o) => {
    const li = document.createElement('li'); const im = document.createElement('span'); im.className = 'im';
    const keys = o.picks.filter((k) => MENU[k]);
    keys.forEach((k) => { const i = new Image(); i.src = `${k}.webp`; i.alt = MENU[k][0]; im.append(i); });
    const t = document.createElement('span'); t.textContent = `${new Date(o.when).toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short' })}, ${money(o.total)}`;
    const b = document.createElement('button'); b.textContent = 'Again';
    b.onclick = () => { tins.forEach((x) => { x.to.set(-6, 1, 0); gone.push(x); }); picks = [...keys]; sel = 0; tins = picks.map((k, i) => { const x = new Tin(k); x.pos.set(i - 1, 5 + i, 0); return x; }); write(); show('fill'); };
    li.append(im, t, b); return li;
  }) : [Object.assign(document.createElement('li'), { textContent: 'None yet. Your first lunch will be here.' })]));
  show('past');
};
$('#close').onclick = () => show('fill');

// Swipe the front tin, tap one at the back to bring it forward.
let down = null;
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => { if (!down || at !== 'fill') { if (down && at !== 'fill') { pack.vel += (e.movementX || 0) * 0.02; wake(200); } return; } tins[sel].lean = clamp((e.clientX - down.x) * -0.004, -0.5, 0.5); wake(); });
const ray = new THREE.Raycaster();
const up = (e) => {
  if (!down) return; const dx = e.clientX - down.x; const dy = e.clientY - down.y; down = null; tins[sel].lean = 0; wake();
  if (at !== 'fill') return;
  if (Math.abs(dx) > 34 && Math.abs(dx) > Math.abs(dy)) { change(dx < 0 ? 1 : -1); return; }
  if (Math.hypot(dx, dy) > 12) return;
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
  const hit = tins.findIndex((t) => ray.intersectObject(t.g, true).length);
  if (hit >= 0 && hit !== sel) { sel = hit; tins[sel].vel.y = 6; write(); layout(); } else if (hit === sel) change(1);
};
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', () => { down = null; tins[sel].lean = 0; });
addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') change(1); if (e.key === 'ArrowLeft') change(-1); });

function size() {
  const w = canvas.clientWidth; const h = canvas.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // The tray covers the bottom, so look a little lower than the middle.
  const tray = document.querySelector('.tray:not([hidden])');
  const cover = tray ? h - tray.offsetTop : 0;
  camera.setViewOffset(w, h, 0, clamp(cover, 0, h * 0.5) / 2 - 18, w, h);
  camera.free = Math.max(200, h - cover - 90);
  camera.updateProjectionMatrix(); wake();
}
addEventListener('resize', size);

let last = 0;
function draw(ms, force) {
  const dt = Math.min(0.033, (ms - last) / 1000 || 0.016); last = ms;
  if (awake-- <= 0 && !force) return;
  const n = tins.length;
  tins.forEach((t) => t.step(dt));
  gone = gone.filter((t) => { t.step(dt); if (t.pos.x < -5.5) { scene.remove(t.g); return false; } return true; });
  const top = 0.03 + n * TH * 0.93;
  const stacked = pack.goal && tins.every((t, i) => Math.abs(t.pos.y - t.to.y) < 0.12 && Math.hypot(t.pos.x, t.pos.z) < 0.12) ? 1 : 0;
  const was = pack.shut;
  pack.shut = clamp(pack.shut + (stacked ? dt * 0.95 : -dt * 2.4));
  if (still) pack.shut = pack.goal;
  if (pack.shut !== was) wake();
  const s = pack.shut;
  const a = ease(clamp(s / 0.4)); const b = ease(clamp((s - 0.35) / 0.3)); const c = clamp((s - 0.62) / 0.38);
  lid.visible = a > 0.001 || pack.goal > 0; lid.position.set(mix(3.4, 0, a), top + mix(2.4, 0.02, a), mix(-1, 0, a)); lid.rotation.z = (1 - a) * -1.1;
  frame.visible = b > 0.001; const fh = top + 0.02;
  straps.forEach((m) => { m.scale.y = fh; m.position.y = fh / 2; });
  frame.scale.setScalar(1); ringM.scale.set(1, 1, 1);
  straps.forEach((m, i) => { m.position.x = (i ? 1 : -1) * mix(3, 1.075, b); m.visible = b > 0.001; });
  ringM.visible = b > 0.5;
  handle.visible = b > 0.98; handle.position.y = fh - 0.12;
  const snap = c < 1 ? 1 - (1 - c) ** 3 : 1;
  handle.rotation.x = mix(-1.75, 0, snap) + (c > 0.8 ? Math.sin((c - 0.8) * 15.7) * 0.05 : 0);
  if (was < 0.995 && s >= 0.995 && navigator.vibrate) navigator.vibrate(30);
  // Carried: it hangs from the handle and swings.
  pack.lift += ((s > 0.98 ? pack.liftGoal : 0) - pack.lift) * Math.min(1, dt * 2.6);
  pack.vel += (-pack.swing * 17 - pack.vel * 0.55) * dt; if (pack.liftGoal && !still) pack.vel += Math.sin(ms / 420) * dt * 2.2;
  pack.swing += pack.vel * dt; if (!pack.liftGoal) { pack.swing *= 0.9; pack.vel *= 0.9; }
  if (pack.lift > 0.002 || pack.liftGoal) wake();
  const all = [frame, lid, ...tins.map((t) => t.g)];
  if (pack.lift > 0.002) {
    const pivot = V(0, fh + 0.95, 0); const ang = pack.swing * pack.lift * 0.5; const up2 = V(0, pack.lift * 0.75, 0);
    all.forEach((o) => { const p = o === frame ? V(0, 0, 0) : o.position.clone(); p.sub(pivot).applyAxisAngle(V(0, 0, 1), ang).add(pivot).add(up2); o.position.copy(p); o.rotation.z = ang; });
    if (!still) { weave.offset.x = (weave.offset.x + dt * pack.lift * pack.liftGoal * 0.5) % 1; }
  } else { frame.position.set(0, 0, 0); frame.rotation.z = 0; lid.rotation.z = (1 - a) * -1.1; tins.forEach((t) => { t.g.rotation.z = 0; }); }
  // Camera: above the open tins, lower for the closed stack.
  const k = ease(clamp(cam.k = (cam.k || 0) + ((pack.goal ? 1 : 0) - (cam.k || 0)) * Math.min(1, dt * 3.4)));
  if (Math.abs((pack.goal ? 1 : 0) - cam.k) > 0.002) wake();
  const t = Math.tan(camera.fov * Math.PI / 360); const full = canvas.clientHeight; const asp = camera.aspect;
  const px = full / camera.free; // window heights per free part
  const d0 = Math.max(4.35 * px / 2 / t, 3.55 / 2 / t / asp);
  const d1 = Math.max((top + 1.75 + pack.lift * 0.7) * px / 2 / t, 3.3 / 2 / t / asp);
  const e0 = V(0, 0.866, 0.5).multiplyScalar(d0).add(V(0, 0, 0.02)); const e1 = V(0.12, 0.3, 0.94).normalize().multiplyScalar(d1).add(V(0, top / 2 + 0.45, 0));
  cam.eye.lerpVectors(e0, e1, k); cam.at.lerpVectors(V(0, 0.2, 0.02), V(0, top / 2 + 0.45 + pack.lift * 0.35, 0), k);
  camera.position.copy(cam.eye); camera.lookAt(cam.at);
  renderer.render(scene, camera);
}
function mix(a, b, t) { return a + (b - a) * t; }
write(); layout(); size();
document.fonts.ready.then(size);
if (new URLSearchParams(location.search).has('step')) {
  let now = 0;
  window.step = (n) => { const act = { 1: () => $('#next').click(), 2: () => $('#more').click(), 3: () => $('#shut').click(), 4: () => $('#order').click(), 5: () => $('#open').click(), 6: () => $('#old').click() }[Math.floor(n)]; if (act) act(); const f = { 1: 14 }[Math.floor(n)] && n % 1 ? 14 : 150; for (let i = 0; i < f; i += 1) { now += 16; const r = renderer.render; if (i < f - 1) renderer.render = () => {}; draw(now, true); renderer.render = r; } };
} else { const loop = (ms) => { requestAnimationFrame(loop); if (!document.hidden) draw(ms); }; requestAnimationFrame(loop); }
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
