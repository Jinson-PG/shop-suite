// Noontin: flick through the food, stack it in steel tins, lift the handle to send it.
import * as THREE from 'three';

const $ = (s) => document.querySelector(s);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = () => innerWidth >= 900 || innerWidth > innerHeight * 1.4;
const buzz = (n) => { if (navigator.vibrate) navigator.vibrate(n); };

// name, about, price, table colour, ink, hot
const MENU = {
  egg: ['Fried egg and beef', 'Over rice, with spring onion and sesame', 4.8, '#f0b323', '#1c1509', 1],
  tomato: ['Tomato and corn', 'Black beans, lime and parsley', 3.9, '#12614f', '#fff4d9', 0],
  prawn: ['Prawn noodles', 'Rice noodles, bean sprouts, crushed peanut', 5.6, '#e8563a', '#1d0b05', 1],
  soup: ['Lentil soup', 'Red lentils, cumin and fried bread', 3.4, '#2a4fa0', '#fdf1dd', 1],
  leaf: ['Leaf salad', 'White cheese, beetroot crisps, walnut', 4.1, '#d9628a', '#23060f', 0],
  orzo: ['Tomato orzo', 'Little pasta, chilli and a lot of herbs', 4.4, '#0f7f8c', '#fff6e4', 1],
  corn: ['Corn and black beans', 'Charred corn, courgette, coriander', 3.8, '#5a3a86', '#ffeeb8', 0],
  kale: ['Chopped kale', 'Sesame, lemon and salt', 3.2, '#f08a5a', '#241006', 0],
  rice: ['Rice pudding', 'Cold, with redcurrants', 2.9, '#8c1f38', '#ffe9e0', 0],
  berries: ['Strawberry and blueberry', 'Nothing added', 3.1, '#a9cfe6', '#10202c', 0],
};
const KEYS = Object.keys(MENU);
const N = KEYS.length;
const store = { get() { try { return JSON.parse(localStorage.getItem('noontin') || '[]'); } catch (e) { return []; } }, add(x) { try { localStorage.setItem('noontin', JSON.stringify([x, ...this.get()].slice(0, 12))); } catch (e) { /* private window */ } } };


let picks = [];
let at = 'pick';
let pos = 0; // which dish is in front, with fractions while it moves
let goal = 0;

const canvas = $('#table');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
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
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7, near: 1, far: 26 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.02;
sun.shadow.radius = 4;
scene.add(sun);

const drawn = (w, h, f, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
// The table is only a colour. This plane catches the shadows.
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShadowMaterial({ opacity: 0.34 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
// Lane markings for the ride.
const lane = new THREE.Group(); scene.add(lane);
const paint = new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
for (let i = 0; i < 14; i += 1) [-2.2, -5.2].forEach((z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.2), paint); m.rotation.x = -Math.PI / 2; m.position.set(i * 3 - 21, 0.004, z); lane.add(m); });

// Spun steel has fine rings.
const rings = drawn(8, 512, (g, w, h) => { for (let y = 0; y < h; y += 1) { const v = 120 + Math.random() * 60; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, w, 1); } }, false);
rings.repeat.set(1, 2);
const steel = new THREE.MeshStandardMaterial({ color: '#d9dcde', metalness: 1, roughness: 0.42, roughnessMap: rings, bumpMap: rings, bumpScale: 0.25, side: THREE.DoubleSide });
const bright = new THREE.MeshStandardMaterial({ color: '#e6e8ea', metalness: 1, roughness: 0.16 });
const geos = new Map();
const lathe = (pts, mat) => { if (!geos.has(pts)) geos.set(pts, new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 72)); const m = new THREE.Mesh(geos.get(pts), mat); m.castShadow = true; m.receiveShadow = true; return m; };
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


// Steam, only over the hot ones.
const fog = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, a: { value: 0 } },
  vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 u; uniform float t, a;
    float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    void main(){
      vec2 p = u; p.x += (n(vec2(u.y*2.2 - t*.35, t*.12)) - .5) * .55 * u.y;
      float w = n(vec2(p.x*5., p.y*2.1 - t*.55)) * .6 + n(vec2(p.x*11. + 4., p.y*4. - t*.9)) * .4;
      float edge = smoothstep(.0, .3, p.x) * smoothstep(1., .7, p.x) * smoothstep(0., .22, u.y) * smoothstep(1., .35, u.y);
      gl_FragColor = vec4(1., .99, .97, smoothstep(.42, .85, w) * edge * a);
    }`,
});
const steam = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.5), fog); steam.renderOrder = 5; scene.add(steam);

const shelf = KEYS.map((k) => { const t = new Tin(k); t.g.position.y = -50; return t; });
let tins = [];
let gone = [];
let away = 0;
let hop = 0;
const pack = { shut: 0, goal: 0, swing: 0, vel: 0, lift: 0, liftGoal: 0, ride: 0 };
const cam = { eye: V(0, 7, 6), at: V(0, 0, 0), k: 0, tx: 0, ty: 0, x: 0, y: 0 };

const money = (n) => `€${n.toFixed(2)}`;
const total = () => picks.reduce((a, k) => a + MENU[k][2], 0);
const front = () => KEYS[((Math.round(goal) % N) + N) % N];

// ---- Colour follows the finger ----
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const ROAD = ['#a63a2a', '#fff3e6'];
let shown = '';
function colour() {
  const i = Math.floor(pos); const f = ease(clamp((pos - i - 0.25) * 2));
  const a = MENU[KEYS[((i % N) + N) % N]]; const b = MENU[KEYS[(((i + 1) % N) + N) % N]];
  const r = rgb(ROAD[0]); const A = rgb(a[3]); const B = rgb(b[3]);
  const bg = `rgb(${A.map((v, j) => Math.round(mix(mix(v, B[j], f), r[j], pack.ride))).join()})`;
  const ink = pack.ride > 0.5 ? ROAD[1] : f > 0.5 ? b[4] : a[4];
  if (bg + ink === shown) return; shown = bg + ink;
  const st = document.documentElement.style; st.setProperty('--bg', bg); st.setProperty('--ink', ink);
  $('meta[name=theme-color]').content = bg;
}
let told = '';
function write() {
  const k = front(); const [name, about, price] = MENU[k]; const inside = picks.includes(k);
  if (told !== k) { $('#dish').textContent = name; $('#about').textContent = about; told = k; }
  const p = $('#put'); p.classList.toggle('in', inside); p.disabled = !inside && picks.length > 3;
  p.children[0].textContent = inside ? 'Take it out' : picks.length > 3 ? 'The tin is full' : 'Put it in my tin'; p.children[1].textContent = money(price);
  $('#sum').textContent = money(total()); $('#shut').disabled = !picks.length;
  $('#shut span').textContent = picks.length ? 'Close tin' : 'Your tin is empty';
}
function stack() {
  const box = $('#stack'); const have = [...box.children];
  have.forEach((b) => { if (!picks.includes(b.dataset.k)) b.remove(); });
  picks.forEach((k) => { if (have.some((b) => b.dataset.k === k)) return; const b = document.createElement('button'); b.dataset.k = k; b.style.backgroundImage = `url(${k}.webp)`; b.setAttribute('aria-label', `Show ${MENU[k][0]}`); b.onclick = () => go(KEYS.indexOf(k)); box.append(b); });
}
function go(i) { let d = ((i - goal) % N + N) % N; if (d > N / 2) d -= N; turn(d); }
function turn(d) { if (at !== 'pick') return; goal = Math.round(goal) + Math.round(d); if (still) pos = goal; write(); wake(); }
function put() {
  if (at !== 'pick') return; const k = front();
  if (picks.includes(k)) picks = picks.filter((x) => x !== k);
  else {
    if (picks.length > 3) return;
    picks.push(k); buzz(14);
    if (!still) { // a copy drops into the stack, a fresh one takes its place
      const t = new Tin(k); t.pos.copy(shelf[KEYS.indexOf(k)].g.position); t.s = t.ts = 1; t.food.rotation.y = shelf[KEYS.indexOf(k)].food.rotation.y; t.to.set(wide() ? -2.4 : -0.9, 0.6, 7); t.ts = 0.3; gone.push(t); hop = 1;
    }
  }
  stack(); write(); wake(120);
}
function show(name) {
  const was = at; at = name; $('#app').dataset.at = name;
  ['pick', 'send', 'ride', 'past'].forEach((k) => { $(`#${k}`).hidden = k !== name; });
  $('#back').hidden = name !== 'send'; $('#old').hidden = name !== 'pick';
  if (name === 'send' && was === 'pick') tins = picks.map((k, i) => { const t = new Tin(k); t.pos.set(i % 2 ? 1.4 : -1.4, 5 + i * 2.2, 0); t.s = 1; t.to.set(0, 0.03 + i * TH * 0.93, 0); return t; });
  if (name === 'pick') { tins.forEach((t) => scene.remove(t.g)); tins = []; pack.shut = 0; pack.lift = 0; pack.swing = 0; pack.vel = 0; }
  pack.goal = name === 'send' || name === 'ride' ? 1 : 0;
  pack.liftGoal = name === 'ride' ? 1 : 0;
  if (name === 'send') { $('#grip').value = 0; $('#word').style.opacity = 1; }
  write(); size(); wake(200);
}
$('#put').onclick = put;
$('#shut').onclick = () => show('send');
$('#back').onclick = () => show('pick');
$('#close').onclick = () => show('pick');

// ---- Lift to send ----
const pull = $('#grip');
pull.addEventListener('input', () => {
  const v = pull.value / 100; pack.liftGoal = v * 0.85; $('#word').style.opacity = 1 - v * 2.2; wake(120);
  if (pull.value > 96) send();
});
pull.addEventListener('change', () => { if (at !== 'send') return; pack.liftGoal = 0; pull.value = 0; $('#word').style.opacity = 1; wake(160); });
let clock = [];
let trip = 0;
function send() {
  if (at !== 'send') return;
  const place = $('#place').value; const time = $('#time').value;
  store.add({ picks: [...picks], when: new Date().toISOString(), total: total(), place, time });
  buzz([20, 40, 60]); show('ride'); trip = 0.001; pack.vel += 2;
  const say = (a, b) => { $('#now').textContent = a; $('#now2').textContent = b; };
  $('#open').disabled = true; clock.forEach(clearTimeout);
  say('Off it goes', `To ${place} for ${time}, by bicycle.`);
  clock = [setTimeout(() => { say('It swings a bit', 'The latch holds.'); pack.vel += 2.4; }, 3600), setTimeout(() => { say('Two streets away', 'Wash your hands.'); pack.vel -= 2; }, 7600), setTimeout(() => { trip = 0; $('#bar').style.width = '100%'; say('It is here', 'Mind the lid.'); pack.liftGoal = 0; $('#open').disabled = false; wake(200); buzz([40, 60, 40]); }, 12000)];
}
$('#open').onclick = () => { clock.forEach(clearTimeout); go2(picks[0]); picks = []; stack(); show('pick'); };
const go2 = (k) => { at = 'pick'; go(KEYS.indexOf(k)); pos = goal; };
$('#old').onclick = () => {
  const l = store.get();
  $('#list').replaceChildren(...(l.length ? l.map((o) => {
    const li = document.createElement('li'); const im = document.createElement('span'); im.className = 'im';
    const keys = o.picks.filter((k) => MENU[k]);
    keys.forEach((k) => { const i = new Image(); i.src = `${k}.webp`; i.alt = MENU[k][0]; im.append(i); });
    const t = document.createElement('p'); t.textContent = `${new Date(o.when).toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })}, ${money(o.total)}`;
    const b = document.createElement('button'); b.textContent = 'Same again';
    b.onclick = () => { picks = [...keys]; stack(); go2(keys[0]); show('pick'); show('send'); };
    li.append(im, b, t); return li;
  }) : [Object.assign(document.createElement('li'), { textContent: 'None yet. Send one and it will be kept here.' })]));
  show('past');
};

// ---- Fingers ----
let down = null;
const span = () => canvas.clientWidth / (wide() ? 4.2 : 1.35); // pixels per dish
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, p: pos, t: performance.now(), v: 0, lx: e.clientX }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  if (!wide() || e.pointerType !== 'mouse') { /* touch: the tilt sensor does this */ } else { cam.tx = (e.clientX / innerWidth - 0.5) * 0.5; cam.ty = (e.clientY / innerHeight - 0.5) * 0.3; wake(40); }
  if (!down) return;
  if (at !== 'pick') { pack.vel += (e.movementX || 0) * 0.02; wake(200); return; }
  down.v = down.v * 0.7 + (e.clientX - down.lx) * 0.3; down.lx = e.clientX;
  if (Math.abs(e.clientX - down.x) > 6) { down.moved = true; pos = down.p - (e.clientX - down.x) / span(); goal = pos; write(); wake(); }
});
const ray = new THREE.Raycaster();
const up = (e) => {
  if (!down) return; const d = down; down = null; wake(); if (at !== 'pick') return;
  const dx = e.clientX - d.x; const dy = e.clientY - d.y;
  if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx) * 1.4) { goal = Math.round(d.p); if (dy > 0 !== picks.includes(front())) put(); return; }
  if (d.moved) { let n = Math.round(pos - d.v * 0.035); const s = Math.round(d.p); if (n === s && Math.abs(dx) > 40) n = s - Math.sign(dx); goal = n; write(); buzz(8); return; }
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
  const hit = shelf.findIndex((t) => t.g.visible && ray.intersectObject(t.g, true).length);
  if (hit >= 0) { if (KEYS[hit] === front()) put(); else go(hit); }
};
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', () => { down = null; goal = Math.round(goal); write(); wake(); });
let wheel = 0;
canvas.addEventListener('wheel', (e) => { e.preventDefault(); const now = performance.now(); if (now - wheel < 260) return; const v = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (Math.abs(v) > 8) { wheel = now; turn(Math.sign(v)); } }, { passive: false });
addEventListener('keydown', (e) => { if (e.target.matches('input,select')) return; if (e.key === 'ArrowRight') turn(1); if (e.key === 'ArrowLeft') turn(-1); });
// Tilt the phone and you look round the tin.
let level = null;
addEventListener('deviceorientation', (e) => { if (e.gamma === null || still) return; if (!level) level = [e.gamma, e.beta]; level[0] += (e.gamma - level[0]) * 0.01; level[1] += (e.beta - level[1]) * 0.01; const x = clamp((e.gamma - level[0]) / 25, -1, 1) * 0.55; const y = clamp((e.beta - level[1]) / 25, -1, 1) * 0.4; if (Math.abs(x - cam.tx) + Math.abs(y - cam.ty) > 0.01) wake(30); cam.tx = x; cam.ty = y; });

function size() {
  const w = canvas.clientWidth; const h = canvas.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const tray = document.querySelector('.tray:not([hidden])');
  const cover = tray && !wide() ? h - tray.offsetTop : 0;
  camera.setViewOffset(w, h, wide() ? -w * 0.1 : 0, clamp(cover, 0, h * 0.6) / 2 - (wide() ? 0 : at === 'pick' ? 52 : 26), w, h);
  camera.free = Math.max(180, h - cover - (wide() ? 120 : 66));
  camera.updateProjectionMatrix(); wake();
}
addEventListener('resize', size);
$('#place').addEventListener('change', size);

let last = 0;
function draw(ms, force) {
  const dt = Math.min(0.033, (ms - last) / 1000 || 0.016); last = ms;
  const hot = at === 'pick' && !still && MENU[front()][5];
  if (awake-- <= 0 && !force && !hot) return;
  // The row of tins.
  if (!down) { pos += (goal - pos) * Math.min(1, dt * 9); if (Math.abs(goal - pos) > 0.0005) wake(); else pos = goal; }
  const out = at === 'send' || at === 'ride' ? 1 : 0;
  away += (out - away) * Math.min(1, dt * 6); if (Math.abs(out - away) > 0.002) wake(); else away = out;
  hop = Math.max(0, hop - dt * 1.9); if (hop) wake();
  const gap = wide() ? 2.5 : 2.12;
  shelf.forEach((t, i) => {
    let d = ((i - pos) % N + N) % N; if (d > N / 2) d -= N;
    const near = 1 - clamp(Math.abs(d)); const g = t.g;
    g.visible = Math.abs(d) < (wide() ? 3.6 : 1.7) && away < 0.98;
    g.position.set(d * gap * (wide() && d < 0 ? (camera.aspect > 1.9 ? 3.4 : 2.1) : 1) + (d < -0.001 ? -1 : 1) * away * 9, still ? 0 : (near === 0 ? 0 : hop > 0.66 ? 0 : near * Math.max(0, hop - 0.05) * 2.4) * (hop ? 1 : 0), Math.abs(d) * -0.12);
    g.scale.setScalar(mix(0.86, 1.04, ease(near)) * (hop > 0.66 && near > 0.5 && !still ? 0.001 : 1));
    // They roll as they slide, like tins do.
    t.body.children[1].rotation.y = d * -1.15 + 0.2; t.body.children[0].position.y = 0; t.body.children[1].position.y = 0.475;
  });
  gone = gone.filter((t) => { t.step(dt); wake(); if (t.pos.z > 6.2) { scene.remove(t.g); return false; } return true; });
  tins.forEach((t) => t.step(dt));
  steam.visible = at === 'pick'; fog.uniforms.t.value = ms / 1000;
  const fa = hot && Math.abs(goal - pos) < 0.2 && !hop ? 0.55 : 0; fog.uniforms.a.value += (fa - fog.uniforms.a.value) * Math.min(1, dt * 2.5);

  const n = tins.length; const top = 0.03 + n * TH * 0.93;
  const stacked = pack.goal && n && tins.every((t) => Math.abs(t.pos.y - t.to.y) < 0.12 && Math.hypot(t.pos.x, t.pos.z) < 0.12) ? 1 : 0;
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
  pack.vel += (-pack.swing * 17 - pack.vel * 0.55) * dt; if (at === 'ride' && pack.liftGoal && !still) pack.vel += Math.sin(ms / 420) * dt * 2.2;
  pack.swing += pack.vel * dt; if (!pack.liftGoal) { pack.swing *= 0.9; pack.vel *= 0.9; }
  if (pack.lift > 0.002 || pack.liftGoal) wake();
  const all = [frame, lid, ...tins.map((t) => t.g)];
  if (pack.lift > 0.002) {
    const pivot = V(0, fh + 0.95, 0); const ang = pack.swing * pack.lift * 0.5; const up2 = V(0, pack.lift * 0.75, 0);
    all.forEach((o) => { const p = o === frame ? V(0, 0, 0) : o.position.clone(); p.sub(pivot).applyAxisAngle(V(0, 0, 1), ang).add(pivot).add(up2); o.position.copy(p); o.rotation.z = ang; });
  } else { frame.position.set(0, 0, 0); frame.rotation.z = 0; lid.rotation.z = (1 - a) * -1.1; tins.forEach((t) => { t.g.rotation.z = 0; }); }
  // The ride: the road comes up and the markings pass.
  const rg = at === 'ride' && trip ? 1 : 0; pack.ride += (rg - pack.ride) * Math.min(1, dt * 2.2); if (Math.abs(rg - pack.ride) > 0.002) wake(); else pack.ride = rg;
  paint.opacity = pack.ride * 0.92; lane.visible = pack.ride > 0.01; if (!still) lane.position.x = (lane.position.x - dt * 7.5 * pack.ride) % 3;
  if (trip) { trip += dt; $('#bar').style.width = `${clamp(trip / 12) * 100}%`; wake(); } else if (at !== 'ride') $('#bar').style.width = 0;
  colour();
  // Camera: above the open tins, low for the closed stack.
  cam.x += (cam.tx - cam.x) * Math.min(1, dt * 5); cam.y += (cam.ty - cam.y) * Math.min(1, dt * 5);
  cam.k += ((pack.goal ? 1 : 0) - cam.k) * Math.min(1, dt * 3.4); const k = ease(clamp(cam.k));
  if (Math.abs((pack.goal ? 1 : 0) - cam.k) > 0.002) wake();
  const t = Math.tan(camera.fov * Math.PI / 360); const asp = camera.aspect; const px = canvas.clientHeight / camera.free;
  const d0 = Math.max((wide() ? 3.4 : 2.5) * px / 2 / t, (wide() ? 6 : 2.72) / 2 / t / asp);
  const d1 = Math.max((top + 2.3) * px / 2 / t, 3.3 / 2 / t / asp);
  const e0 = V(cam.x * 2.2, 0.84, 0.54 + cam.y).normalize().multiplyScalar(d0); const e1 = V(0.12 + cam.x, 0.3 - cam.y * 0.2, 0.94).normalize().multiplyScalar(d1).add(V(0, top / 2 + 0.7, 0));
  cam.eye.lerpVectors(e0, e1, k); cam.at.lerpVectors(V(0, 0.3, 0), V(0, top / 2 + 0.7, 0), k);
  camera.position.copy(cam.eye); camera.lookAt(cam.at);
  steam.position.set(0, 1.5, -0.25); steam.quaternion.copy(camera.quaternion);
  renderer.render(scene, camera);
}
write(); size();
document.fonts.ready.then(size);
if (new URLSearchParams(location.search).has('step')) {
  let now = 0;
  window.step = (f = 150) => { for (let i = 0; i < f; i += 1) { now += 16; const r = renderer.render; if (i < f - 1) renderer.render = () => {}; draw(now, true); renderer.render = r; } };
} else { const loop = (ms) => { requestAnimationFrame(loop); if (!document.hidden) draw(ms); }; requestAnimationFrame(loop); }
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
