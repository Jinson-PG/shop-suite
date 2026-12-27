// Hotel Dez: every room is under a clean sheet. The sheet is a real cloth
// simulation: pull it and the pegs let go one by one.
import * as THREE from 'three';

const $ = (s) => document.querySelector(s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);
const hash = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = () => innerWidth < 821;

const ROOMS = [
  ['Green room', 'Wide bed, a balcony, lamps you can reach lying down.', 118, 2], ['Lilac room', 'Morning sun, and a rug for cold feet.', 124, 2], ['Attic', 'Low roof and thick walls. The quietest bed in the house.', 98, 2],
  ['Plain room', 'White sheets, a wooden wall, nothing to dust.', 86, 1], ['Alcove', 'The bed has its own small house inside the room.', 109, 2], ['Lamp room', 'For people who read until two.', 102, 2],
  ['Long room', 'Sofa and table here, the bed round the corner.', 156, 4], ['Bath room', 'A copper bath in the window. The bed is next door.', 178, 2], ['White room', 'One bed, one lamp, one flower.', 79, 1], ['Fire room', 'A real fire. We bring the wood.', 164, 3],
];
const DAY = 864e5;
const today = new Date(); today.setHours(12, 0, 0, 0);
const abs = Math.round((today - new Date(2026, 0, 1, 12)) / DAY);
const date = (d) => new Date(today.getTime() + d * DAY);
const say = (d, o = { weekday: 'short', day: 'numeric', month: 'short' }) => date(d).toLocaleDateString('en-GB', o);
const mine = (() => { try { return JSON.parse(localStorage.getItem('dez') || '[]'); } catch (e) { return []; } })();
const booked = (r, d) => { const n = abs + d; return mine.find((m) => m.r === r && n >= m.a && n < m.b); };
const taken = (r, d) => { const len = 2 + Math.floor(hash(r + 3) * 4); return hash(Math.floor((abs + d + r * 3) / len) * 31 + r * 7.7) < 0.36 || !!booked(r, d); };
const st = { room: -1, a: 0, b: 2, guests: 2 };
const free = (r) => { for (let d = st.a; d < st.b; d += 1) if (taken(r, d)) return false; return true; };
const until = (r) => { let d = st.a; while (!taken(r, d)) d += 1; while (taken(r, d) && d < 90) d += 1; return d; };

// ---- Embroidery ----
const TW = 2048; const TH = 1280;
const art = document.createElement('canvas'); const g = art.getContext('2d');
const thread = (() => { // Satin stitch: threads side by side, no two quite alike.
  const make = (r, gr, b) => { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const k = c.getContext('2d'); k.fillStyle = `rgb(${r},${gr},${b})`; k.fillRect(0, 0, 256, 256); k.translate(128, 128); k.rotate(-0.6); for (let y = -200; y < 200; y += 3.2) { const l = 0.72 + Math.random() * 0.62; k.fillStyle = `rgb(${r * l},${gr * l},${b * l})`; k.fillRect(-200, y, 400, 2.3); k.fillStyle = 'rgba(255,255,255,.2)'; k.fillRect(-200, y, 400, 0.7); k.fillStyle = 'rgba(0,0,0,.35)'; k.fillRect(-200, y + 2.4, 400, 0.8); } return c; };
  return make(150, 26, 44);
})();
function sew(text, x, y, size, italic, part = 1, max = art.width * 0.82) {
  if (part <= 0) return size;
  const o = document.createElement('canvas'); o.width = art.width; o.height = art.height; const k = o.getContext('2d');
  const font = (s) => `${italic ? 'italic ' : ''}${s}px Goudy`;
  k.font = font(size); let w = k.measureText(text).width; let s = size; if (w > max) { s = size * max / w; k.font = font(s); w = max; }
  k.textAlign = 'center'; k.lineJoin = 'round'; k.lineWidth = s * 0.03; k.fillText(text, x, y); k.strokeText(text, x, y);
  k.globalCompositeOperation = 'source-in'; k.fillStyle = k.createPattern(thread, 'repeat'); k.fillRect(0, 0, o.width, o.height);
  const cut = x - w / 2 - 30 + (w + 60) * part;
  g.save(); g.beginPath(); g.rect(0, 0, cut, art.height); g.clip();
  g.shadowColor = 'rgba(40,20,14,.55)'; g.shadowBlur = 5; g.shadowOffsetX = 2; g.shadowOffsetY = 5; g.drawImage(o, 0, 0); g.restore();
  if (part < 1) { const ny = y - s * 0.3 + Math.sin(part * 90) * s * 0.2; g.save(); g.strokeStyle = '#8e1b2c'; g.lineWidth = 4; g.beginPath(); g.moveTo(cut, ny); g.quadraticCurveTo(cut + 90, ny - 160, cut + 190, ny - 60); g.stroke(); g.translate(cut + 190, ny - 60); g.rotate(0.5); g.fillStyle = '#c9ced2'; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 8; g.shadowOffsetY = 12; g.beginPath(); g.moveTo(-10, -5); g.lineTo(150, 0); g.lineTo(-10, 5); g.fill(); g.restore(); }
  return s;
}
function hem() { const w = art.width; const h = art.height; g.fillStyle = '#f6f2e9'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(150,130,105,.55)'; g.lineWidth = 3; g.setLineDash([13, 8]); g.strokeRect(46, 46, w - 92, h - 92); g.strokeRect(62, 62, w - 124, h - 124); g.setLineDash([]); g.fillStyle = 'rgba(150,130,105,.12)'; g.fillRect(0, 0, w, 50); g.fillRect(0, h - 50, w, 50); }
let label = { big: 'Hotel Dez', low: 'ten rooms in Lisbon' };
function embroider(part = 1) {
  hem(); const w = art.width; const h = art.height; const m = small();
  if (label.big) sew(label.big, w / 2, h * (m ? 0.46 : 0.55), label.num ? Math.min(h * 0.52, w * 0.72) : Math.min(h * 0.42, w * 0.3), !!label.italic, clamp(part * 1.5), w * 0.8);
  if (label.low) sew(label.low, w / 2, h * (m ? (label.num ? 0.67 : 0.58) : label.num ? 0.79 : 0.74), Math.min(h * 0.1, w * 0.075), true, clamp(part * 3 - 2), w * 0.8);
  tex.needsUpdate = true;
}

// ---- Cloth ----
const canvas = $('#linen'); let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { document.documentElement.classList.add('nogl'); }
const tex = new THREE.CanvasTexture(art); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
const weave = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 128; const k = c.getContext('2d'); const im = k.createImageData(128, 128); for (let y = 0; y < 128; y += 1) for (let x = 0; x < 128; x += 1) { const over = (Math.floor(x / 4) + Math.floor(y / 4)) % 2; const u = over ? Math.sin(((y % 4) + 0.5) / 4 * Math.PI) : Math.sin(((x % 4) + 0.5) / 4 * Math.PI); const v = 90 + u * 120 + (hash(over ? Math.floor(y / 4) + 9 : Math.floor(x / 4)) - 0.5) * 50; const i = (y * 128 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } k.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; })();
const scene = new THREE.Scene(); const FOV = 26; const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 30);
camera.position.z = 1 / Math.tan(FOV * Math.PI / 360);
scene.add(new THREE.HemisphereLight('#fffaf2', '#a08d7d', 1.35));
const sun = new THREE.DirectionalLight('#fff1dc', 2.5); sun.position.set(-3.4, 2.6, 2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.012; sun.shadow.radius = 5; scene.add(sun);
const wall = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), new THREE.ShadowMaterial({ opacity: 0.5 })); wall.position.z = -0.02; wall.receiveShadow = true; scene.add(wall);
const linen = new THREE.MeshStandardMaterial({ map: tex, bumpMap: weave, bumpScale: 0.7, roughness: 0.96, side: THREE.DoubleSide });
let mesh; let NX; let NY; let P; let Q; let W; let H; let links; let pin; let pinX; let uv; let asp = 1; let rest;
const hand = { on: false, x: 0, y: 0, z: 0.4, near: [], fromX: 0, fromY: 0, free: false };
let mode = 'hang'; // hang, fall, gone
let let_go = null; let t0 = 0; let calm = 0; let lump = 0; let lumpTo = 0;
function build() {
  if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); }
  W = 2 * asp * 1.16; H = 2.26; const step = small() ? 0.042 : Math.max(0.047, W / 92); NX = Math.round(W / step) + 1; NY = Math.round(H / step) + 1;
  P = new Float32Array(NX * NY * 3); Q = new Float32Array(NX * NY * 3); pin = new Uint8Array(NX).fill(1); pinX = new Float32Array(NX);
  const geo = new THREE.PlaneGeometry(W, H, NX - 1, NY - 1); mesh = new THREE.Mesh(geo, linen); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh); uv = geo.attributes.uv;
  weave.repeat.set(W * 11, H * 11);
  rest = [W / (NX - 1), H / (NY - 1)];
  const l = []; const id = (x, y) => y * NX + x; const add = (a, b, d, k) => l.push(a, b, d, k);
  for (let y = 0; y < NY; y += 1) for (let x = 0; x < NX; x += 1) { if (x < NX - 1) add(id(x, y), id(x + 1, y), rest[0], 1); if (y < NY - 1) add(id(x, y), id(x, y + 1), rest[1], 1); if (x < NX - 1 && y < NY - 1) { const d = Math.hypot(...rest); add(id(x, y), id(x + 1, y + 1), d, 0.35); add(id(x + 1, y), id(x, y + 1), d, 0.35); } if (x < NX - 2) add(id(x, y), id(x + 2, y), rest[0] * 2, 0.16); if (y < NY - 2) add(id(x, y), id(x, y + 2), rest[1] * 2, 0.16); }
  links = new Float32Array(l);
  for (let x = 0; x < NX; x += 1) pinX[x] = (x / (NX - 1) - 0.5) * W * 0.955;
  art.width = small() ? Math.round(1500 * W / H) : TW; art.height = small() ? 1500 : Math.round(TW * H / W);
}
const TOP = 1.1;
function hang(drop) { // A fresh sheet: pegged at the top, bunched up there if it still has to fall open.
  pin.fill(1); mode = 'hang'; let_go = null; hand.on = false; mesh.visible = true;
  for (let y = 0; y < NY; y += 1) for (let x = 0; x < NX; x += 1) {
    const i = (y * NX + x) * 3; const f = Math.sin(x / NX * 34) * 0.035 + Math.sin(x / NX * 13 + 1) * 0.03;
    P[i] = pinX[x]; P[i + 1] = drop ? TOP + 0.05 + (y % 6) * 0.014 + y * 0.004 : TOP - y * rest[1]; P[i + 2] = drop ? 0.1 + (Math.floor(y / 6) % 2 ? 6 - (y % 6) : y % 6) * 0.03 + f : 0.09 + f;
    if (y === 0) { P[i + 1] = TOP; P[i + 2] = 0.09 + f; }
    Q[i] = P[i]; Q[i + 1] = P[i + 1]; Q[i + 2] = P[i + 2];
  }
  if (drop) for (let i = NX * 3; i < P.length; i += 3) Q[i + 1] = P[i + 1] + 0.02;
  calm = 400;
}
function release(x) { if (mode !== 'hang') return; mode = 'fall'; let_go = { x, t: 0 }; calm = 600; }
function step(dt, t) {
  const n = NX * NY; const G = 5.2 * dt * dt; const damp = mode === 'fall' ? 0.992 : 0.982;
  for (let i = 0; i < n; i += 1) {
    const k = i * 3; const x = P[k]; const y = P[k + 1]; const z = P[k + 2];
    const wind = (Math.sin(x * 1.7 + t * 1.15) * Math.sin(y * 1.3 - t * 0.8) + Math.sin(x * 4.1 - t * 1.9 + y * 2) * 0.4) * (still ? 0 : 0.55) * dt * dt;
    P[k] = x + (x - Q[k]) * damp; P[k + 1] = y + (y - Q[k + 1]) * damp - G; P[k + 2] = z + (z - Q[k + 2]) * damp + wind + (mode === 'fall' ? 0.5 * dt * dt : 0);
    Q[k] = x; Q[k + 1] = y; Q[k + 2] = z;
  }
  if (let_go) { let_go.t += dt; const r = let_go.t * asp * 3.4; for (let x = 0; x < NX; x += 1) if (pin[x] && Math.abs(pinX[x] - let_go.x) < r) pin[x] = 0; }
  const breath = 1 + Math.sin(t * 1.5) * 0.06; const its = small() ? 9 : 8;
  for (let it = 0; it < its; it += 1) {
    for (let i = 0; i < links.length; i += 4) {
      const a = links[i] * 3; const b = links[i + 1] * 3; const dx = P[b] - P[a]; const dy = P[b + 1] - P[a + 1]; const dz = P[b + 2] - P[a + 2]; const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
      const f = (d - links[i + 2]) / d * 0.5 * links[i + 3]; P[a] += dx * f; P[a + 1] += dy * f; P[a + 2] += dz * f; P[b] -= dx * f; P[b + 1] -= dy * f; P[b + 2] -= dz * f;
    }
    for (let x = 0; x < NX; x += 1) if (pin[x]) { const k = x * 3; P[k] = pinX[x]; P[k + 1] = TOP; P[k + 2] = 0.09 + Math.sin(x / NX * 34) * 0.035 + Math.sin(x / NX * 13 + 1) * 0.03; }
    hand.near.forEach(([i, w, ox, oy]) => { if (!hand.on) return; const k = i * 3; P[k] += (hand.x + ox - P[k]) * w; P[k + 1] += (hand.y + oy - P[k + 1]) * w; P[k + 2] += (hand.z - P[k + 2]) * w; });
    if (lump > 0.01) { // Somebody asleep under it.
      const m = Math.min(1, asp * 0.72); const L = [[0.16 * m, -0.42, 0.86 * m, 0.3, 0.33 * breath], [-0.8 * m, -0.27, 0.2 * m + 0.04, 0.21, 0.27], [0.62 * m, -0.33, 0.34 * m, 0.27, 0.3]];
      L.forEach(([cx, cy, rx, ry, rz0]) => { const rz = rz0 * lump; for (let i = 0; i < n; i += 1) { const k = i * 3; const u = (P[k] - cx) / rx; const v = (P[k + 1] - cy) / ry; const r = u * u + v * v; if (r < 1) { const z = rz * Math.sqrt(1 - r); if (P[k + 2] < z) { P[k + 2] = z; Q[k] = P[k] + (Q[k] - P[k]) * 0.5; Q[k + 1] = P[k + 1] + (Q[k + 1] - P[k + 1]) * 0.5; } } } });
    }
    for (let i = 2; i < P.length; i += 3) if (P[i] < 0.02) P[i] = 0.02;
  }
}
function auto(dir = 1) { // An unseen hand takes the corner.
  const x = asp * 0.62 * dir; grab(x, -0.55, 0.3); hand.free = true; hand.path = { t: 0, x, dir };
}
function grab(x, y, r = 0.17) {
  hand.near = []; for (let i = 0; i < NX * NY; i += 1) { const dx = P[i * 3] - x; const dy = P[i * 3 + 1] - y; const d = Math.hypot(dx, dy); if (d < r) hand.near.push([i, (1 - d / r) * 0.5 + 0.12, dx * 0.55, dy * 0.55]); }
  hand.on = hand.near.length > 0; hand.x = hand.fromX = x; hand.y = hand.fromY = y; hand.z = 0.2; hand.free = false; hand.path = null; calm = 300;
}
const point = (e) => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width * 2 - 1) * asp * 0.93, (1 - (e.clientY - r.top) / r.height * 2) * 0.93]; };
canvas.addEventListener('pointerdown', (e) => { if (mode !== 'hang') return; const [x, y] = point(e); grab(x, y); try { canvas.setPointerCapture(e.pointerId); } catch (x2) { /* gone */ } });
canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect(); $('#photo').style.setProperty('--x', `${-((e.clientX - r.left) / r.width - 0.5) * 2.2}%`); $('#photo').style.setProperty('--y', `${-((e.clientY - r.top) / r.height - 0.5) * 2}%`);
  if (!hand.on || hand.free) return; const [x, y] = point(e); hand.x = x; hand.y = y; const d = Math.hypot(x - hand.fromX, y - hand.fromY); hand.z = 0.2 + Math.min(0.4, d * 0.6); calm = 300;
  if (d > (small() ? 0.26 : 0.38) && mode === 'hang') { if (st.room >= 0 && !open(st.room)) { shh(); hand.on = false; } else reveal(x); }
});
const drop = () => { if (!hand.free) { if (hand.on && mode === 'hang' && Math.hypot(hand.x - hand.fromX, hand.y - hand.fromY) < 0.04) { if (st.room < 0) go(0); else if (open(st.room)) auto2(); else shh(); } hand.on = false; } };
canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', () => { if (!hand.free) hand.on = false; });
const auto2 = () => { auto(); setTimeout(() => reveal(asp * 0.7), still ? 0 : 420); };
const hush = $('#hush'); let hushT;
const shout = (t) => { hush.textContent = t; hush.classList.add('on'); clearTimeout(hushT); hushT = setTimeout(() => hush.classList.remove('on'), 3200); };
const shh = () => shout(booked(st.room, st.a) ? 'This one is yours' : free(st.room) ? `The bed is for ${ROOMS[st.room][3]}` : `Shh. Asleep until ${say(until(st.room), { weekday: 'long' })}`);

// ---- Rooms ----
const open = (r) => free(r) && ROOMS[r][3] >= st.guests;
function reveal(x) {
  if (mode !== 'hang') return; const first = st.room < 0; if (first) { st.room = Math.max(0, ROOMS.findIndex((_, i) => open(i))); setPhoto(st.room); }
  release(x); lumpTo = 0; $('#photo').style.setProperty('--s', '1'); write();
}
const setPhoto = (r) => { const p = $('#photo'); p.src = `r${r}.webp`; p.alt = ROOMS[r][0]; };
let wait = [];
function go(r) { // Throw a clean sheet over, then pull it off if the room is free.
  hush.classList.remove('on'); clearTimeout(hushT);
  wait.forEach(clearTimeout); wait = []; $('#cal').hidden = true; $('#who').hidden = true; $('#dates').setAttribute('aria-expanded', 'false');
  const fromCover = st.room < 0 && mode === 'hang'; st.room = r; write(); const ok = open(r);
  const own = booked(r, st.a);
  if (fromCover && ok) { setPhoto(r); auto2(); return; }
  label = own ? { big: own.who, italic: true, low: `${ROOMS[r][0]}, ${own.n} ${own.n === 1 ? 'night' : 'nights'}` } : { big: String(r + 1), num: true, low: ok ? ROOMS[r][0] : free(r) ? `for ${ROOMS[r][3]} only` : 'please do not disturb' };
  embroider(); hang(true); lumpTo = ok || free(r) || own ? 0 : 1; lump = 0;
  wait.push(setTimeout(() => { setPhoto(r); $('#photo').style.setProperty('--s', '1.09'); }, 480));
  if (ok) wait.push(setTimeout(auto2, still ? 300 : 1500)); else if (!own) wait.push(setTimeout(shh, 1100));
}
function write() {
  const r = st.room; const n = st.b - st.a;
  const f0 = small() ? { day: 'numeric', month: 'short' } : undefined; $('#from').textContent = say(st.a, f0); $('#to').textContent = say(st.b, f0); $('#g').textContent = `${st.guests} ${st.guests === 1 ? 'guest' : 'guests'}`;
  const f = ROOMS.filter((_, i) => open(i)).length;
  [...$('#rooms').children].forEach((b, i) => { b.setAttribute('aria-current', String(i === r)); b.classList.toggle('t', !open(i)); b.setAttribute('aria-label', `Room ${i + 1}, ${ROOMS[i][0]}, ${open(i) ? 'free' : 'not free'}`); });
  if (r < 0) { $('#cost').innerHTML = ''; $('#text').textContent = `Ten rooms in Lisbon, ${f} free on your nights. Pull the sheet.`; return; }
  const [name, text, p] = ROOMS[r]; $('#name').textContent = name; $('#text').textContent = open(r) ? text : booked(r, st.a) ? 'Yours. We put the key in the blue pot by the door.' : free(r) ? `This bed is for ${ROOMS[r][3]}. Try another number.` : `Taken on your nights. Free again on ${say(until(r), { weekday: 'long', day: 'numeric', month: 'long' })}.`;
  $('#cost').innerHTML = open(r) ? `€${p * n}<small>${n} ${n === 1 ? 'night' : 'nights'} at €${p}</small>` : '';
  $('#book').textContent = open(r) ? 'Take this room' : 'Next free room';
}
ROOMS.forEach((_, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = i + 1; b.onclick = () => go(i); $('#rooms').append(b); });
const nextFree = () => { for (let k = 1; k <= 10; k += 1) { const i = (Math.max(-1, st.room) + k) % 10; if (open(i)) return i; } return -1; };
$('#book').onclick = () => { if (st.room >= 0 && open(st.room)) { $('#who').hidden = false; $('#cal').hidden = true; $('#n').focus(); return; } const i = nextFree(); if (i < 0) shout('No room is free on those nights'); else go(i); };
$('#guests').onclick = () => { st.guests = st.guests % 4 + 1; write(); if (st.room >= 0 && !open(st.room) && mode !== 'hang') go(st.room); };
addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT') return; if (e.key === 'ArrowRight') go((st.room + 1) % 10); if (e.key === 'ArrowLeft') go((st.room + 9) % 10); if (e.key === 'Escape') { $('#cal').hidden = true; $('#who').hidden = true; } });
$('#no').onclick = () => { $('#who').hidden = true; };
$('#who').addEventListener('submit', (e) => { // The name is stitched on the sheet while they watch.
  e.preventDefault(); hush.classList.remove('on'); const who = $('#n').value.trim(); if (!who) return; $('#who').hidden = true; const r = st.room; const n = st.b - st.a;
  mine.push({ r, who, n, a: abs + st.a, b: abs + st.b }); try { localStorage.setItem('dez', JSON.stringify(mine.slice(-8))); } catch (x) { /* private window */ }
  wait.forEach(clearTimeout); wait = []; label = { big: who, italic: true, low: `${ROOMS[r][0]}, ${say(st.a, { day: 'numeric', month: 'long' })}, ${n} ${n === 1 ? 'night' : 'nights'}` };
  hem(); tex.needsUpdate = true; lumpTo = 0; hang(true); sewing = still ? 0 : 0.0001; if (still) embroider(); write(); $('#cost').textContent = `€${ROOMS[r][2] * n}`; $('#name').textContent = `See you, ${who}`;
});
let sewing = 0;

// ---- Nights ----
const cal = $('#cal'); let shown = 0; let pick = 0;
function month() {
  const first = new Date(today.getFullYear(), today.getMonth() + shown, 1, 12); const lead = (first.getDay() + 6) % 7; const len = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(); const base = Math.round((first - today) / DAY);
  cal.innerHTML = `<header><button type="button" aria-label="Earlier" ${shown ? '' : 'disabled'}>&#8592;</button><span>${first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</span><button type="button" aria-label="Later">&#8594;</button></header><div class="d">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x) => `<span>${x}</span>`).join('')}${'<i></i>'.repeat(lead)}</div><p>${pick ? 'Now the day you leave' : 'First the day you arrive'}</p>`;
  const [l, r] = cal.querySelectorAll('header button'); l.onclick = () => { shown -= 1; month(); }; r.onclick = () => { if (shown < 3) shown += 1; month(); };
  for (let k = 0; k < len; k += 1) { const d = base + k; const b = document.createElement('button'); b.type = 'button'; b.textContent = k + 1; b.disabled = d < 0 || (pick && (d <= st.a || d > st.a + 14)); if (d === st.a || (!pick && d === st.b)) b.className = 'end'; else if (!pick && d > st.a && d < st.b) b.className = 'in'; b.setAttribute('aria-label', say(d, { weekday: 'long', day: 'numeric', month: 'long' })); b.onclick = () => { if (!pick) { st.a = d; st.b = d + 1; pick = 1; month(); write(); } else { st.b = d; pick = 0; write(); cal.hidden = true; $('#dates').setAttribute('aria-expanded', 'false'); if (st.room >= 0) go(st.room); } }; cal.querySelector('.d').append(b); }
}
$('#dates').onclick = () => { cal.hidden = !cal.hidden; $('#dates').setAttribute('aria-expanded', String(!cal.hidden)); $('#who').hidden = true; pick = 0; shown = 0; if (!cal.hidden) month(); };

// ---- Run ----
let was = '';
function size() {
  const w = canvas.clientWidth; const h = canvas.clientHeight; if (!w || `${w}` === was && small()) { if (renderer) { renderer.setSize(w, h, false); } } asp = w / h;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); renderer.setSize(w, h, false); camera.aspect = asp; camera.updateProjectionMatrix();
  Object.assign(sun.shadow.camera, { left: -asp * 1.5 - 0.4, right: asp * 1.5 + 0.4, top: 2, bottom: -2, near: 0.5, far: 10 }); sun.shadow.camera.updateProjectionMatrix();
  const key = `${w}`; if (key !== was) { was = key; const gone = mode === 'gone'; build(); hang(false); embroider(); for (let i = 0; i < 70; i += 1) step(1 / 60, i / 60); if (gone) { mode = 'gone'; mesh.visible = false; } } calm = 300;
}
function sync() { const a = mesh.geometry.attributes.position; a.array.set(P); a.needsUpdate = true; mesh.geometry.computeVertexNormals(); }
let last = 0; let bank = 0;
function frame(ms) {
  const dt = clamp((ms - last) / 1000, 0, 0.05); last = ms; if (mode === 'gone' && calm <= 0) return; calm -= 1;
  if (mode !== 'gone') {
    bank += dt; let n = 0; while (bank > 1 / 60 && n < 3) { bank -= 1 / 60; n += 1; t0 += 1 / 60; tick(1 / 60); } if (n === 3) bank = 0; if (n) sync();
  }
  renderer.render(scene, camera);
}
function tick(dt) {
  if (hand.path) { const h = hand.path; h.t += dt; const k = h.t; hand.x = h.x - h.dir * ease(clamp(k / 0.9)) * asp * 1.1; hand.y = -0.55 + Math.sin(clamp(k / 0.5) * 1.57) * 0.28 - Math.max(0, k - 0.45) * 3.4; hand.z = 0.25 + Math.sin(clamp(k / 0.9) * 3.14) * 0.5; if (k > 1.05) { hand.on = false; hand.path = null; hand.free = false; } }
  lump += (lumpTo - lump) * dt * 2.2;
  if (sewing) { sewing = Math.min(1, sewing + dt / 3.6); if (sewing > 0.2) { const p = (sewing - 0.2) / 0.8; if (Math.floor(p * 70) !== Math.floor((p - dt / 2.9) * 70) || p >= 1) embroider(p); } if (sewing >= 1) sewing = 0; }
  step(dt, t0);
  if (mode === 'fall') { let top = -9; for (let i = 1; i < P.length; i += 3) if (P[i] > top) top = P[i]; if (top < -1.35 || (let_go && let_go.t > 4)) { mode = 'gone'; mesh.visible = false; hand.on = false; calm = 2; } }
}
if (renderer) {
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.setClearColor(0, 0);
  size(); write(); addEventListener('resize', size);
  Promise.allSettled([document.fonts.load('40px Goudy'), document.fonts.load('italic 40px Goudy')]).then(() => { embroider(); calm = 300; });
  if (new URLSearchParams(location.search).has('step')) { const st2 = { 0: () => {}, 1: () => go(Math.max(0, nextFree())), 3: () => go(ROOMS.findIndex((_, i) => !free(i))), 5: () => { go(nextFree()); }, 6: () => { wait.forEach(clearTimeout); $('#n').value = 'Meera'; $('#who').requestSubmit(); } }; window.step = (n, s) => { if (st2[n]) st2[n](); for (let i = 0; i < s * 60; i += 1) { t0 += 1 / 60; if (mode !== 'gone') tick(1 / 60); } sync(); renderer.render(scene, camera); }; window.pull = auto2; } else { const loop = (ms) => { requestAnimationFrame(loop); if (!document.hidden && scrollY < innerHeight) frame(ms); }; requestAnimationFrame(loop); }
} else { $('#photo').src = 'r0.webp'; write(); }
