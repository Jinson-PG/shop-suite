// Twenty-Eight Dental: brush the teeth, tap the one that hurts, book the chair.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const $ = (s) => document.querySelector(s);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = () => innerWidth < 821;
const hash = (n) => { const x = Math.sin(n * 127.1 + 3.3) * 43758.5453; return x - Math.floor(x); };

const CARE = {
  white: ['Whitening', 'One hour with a cold gel. You leave about four shades lighter.', 190, 'They are yellow'],
  chip: ['Chip repair', 'We rebuild the corner in white filling and polish it. No needle in most cases.', 95, 'A piece broke off'],
  fill: ['Filling', 'Numb first, then twenty minutes. You can eat the same evening.', 80, 'Sweet things hurt'],
  root: ['Root canal', 'Two visits. The pain is gone after the first one.', 340, 'It throbs at night'],
  crown: ['Crown', 'A new cap for a worn tooth, made to match its neighbours.', 420, 'It is worn down'],
  out: ['Taking one out', 'When nothing else helps. You may keep it.', 110, 'It has to go'],
  clean: ['Check and clean', 'Every six months. We count all of them, out loud.', 60, 'Nothing hurts'],
};
const WHICH = ['white', 'chip', 'chip', 'fill', 'root', 'crown', 'out'];

const canvas = $('#mouth');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene();
const pm = new THREE.PMREMGenerator(renderer);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.02).texture;
scene.environmentIntensity = 0.62;
const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
const sun = new THREE.DirectionalLight('#fff6e6', 2.3);
sun.position.set(-4, 6.5, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 4, bottom: -4, near: 1, far: 22 });
scene.add(sun);
const head = new THREE.Group(); scene.add(head);
const jaws = [new THREE.Group(), new THREE.Group()]; jaws.forEach((j) => head.add(j));

// ---- A tooth is a soft block, pressed into shape. ----
function toothGeo(w, h, d, type) {
  const g = new THREE.SphereGeometry(1, 40, 34); const p = g.attributes.position;
  const sq = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  for (let i = 0; i < p.count; i += 1) {
    let x = sq(p.getX(i), 0.52); let y = sq(p.getY(i), 0.6); let z = sq(p.getZ(i), 0.58);
    const m = Math.hypot(x, z); if (m > 1.12) { x *= 1.12 / m; z *= 1.12 / m; }
    const t = (y + 1) / 2; // 0 at the biting edge, 1 in the gum
    let sx = mix(1, 0.74, t ** 2.2); let sz = mix(1, 0.86, t);
    if (type === 'front') { sz = mix(0.42, 1, clamp(t * 1.5) ** 0.8); z += (1 - t) * 0.1; if (z > 0) z -= Math.abs(Math.sin(x * 4.7)) * 0.03 * (1 - t); y += t < 0.2 ? Math.abs(x) ** 4 * 0.08 : 0; }
    if (type === 'dog') { sz = mix(0.5, 1, clamp(t * 1.4)); sx *= mix(0.72, 1, clamp(t * 2.4)); y -= (1 - clamp(Math.abs(x) * 1.3)) * 0.17 * (1 - t); }
    if (type === 'pre') { y -= t < 0.35 ? (Math.abs(z) ** 1.5 * 0.2 - 0.09) * (1 - t / 0.35) : 0; }
    if (type === 'molar') { y -= t < 0.35 ? ((Math.abs(x) * Math.abs(z)) ** 0.8 * 0.36 - 0.11) * (1 - t / 0.35) : 0; if (z > 0) z -= Math.exp(-x * x * 26) * 0.07; }
    p.setXYZ(i, x * w / 2 * sx, y * h / 2, z * d / 2 * sz);
  }
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3), 3));
  return g;
}
const SIZE = [[[0.86, 1.12, 0.6, 'front'], [0.66, 1.0, 0.56, 'front'], [0.77, 1.14, 0.7, 'dog'], [0.71, 0.9, 0.82, 'pre'], [0.7, 0.86, 0.84, 'pre'], [1.0, 0.82, 1.02, 'molar'], [0.96, 0.78, 1.0, 'molar']],
  [[0.56, 0.95, 0.52, 'front'], [0.6, 0.97, 0.54, 'front'], [0.68, 1.08, 0.66, 'dog'], [0.7, 0.9, 0.76, 'pre'], [0.72, 0.86, 0.8, 'pre'], [1.06, 0.8, 1.0, 'molar'], [1.0, 0.77, 0.98, 'molar']]];
const enamel = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.4, sheenColor: new THREE.Color('#ffe9c9'), sheenRoughness: 0.5 });
const gumMat = new THREE.MeshPhysicalMaterial({ color: '#e0647a', roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.18 });
const CLEAN = new THREE.Color('#fdfaf0'); const DIRT = new THREE.Color('#d6ad4c'); const DARK = new THREE.Color('#9a6a2a');
const teeth = [];
const arc = (a, k) => V(Math.sin(a) * (k ? 2.62 : 2.78), 0, (Math.cos(a) - 1) * (k ? 3.0 : 3.15));
jaws.forEach((jaw, k) => {
  const up = k ? -1 : 1; // upper jaw first
  const path = [];
  [-1, 1].forEach((side) => {
    let a = 0;
    SIZE[k].forEach(([w, h, d, type], i) => {
      const r = 2.85; const step = w * 0.985 / r * (1 - i * 0.012); const at = a + step / 2; a += step;
      const g = toothGeo(w, h, d, type); if (k) g.scale(1, -1, 1); if (k) { g.index.array.reverse(); g.computeVertexNormals(); }
      const m = new THREE.Mesh(g, enamel); m.castShadow = true; m.receiveShadow = true;
      const p = arc(at * side, k); const t = new THREE.Group(); t.position.set(p.x, up * (h / 2 - 0.02) * 1, p.z); t.rotation.y = at * side * 1.02; t.rotation.z = (hash(i + side * 3 + k * 9) - 0.5) * 0.055; t.rotation.x = up * -0.05 + (hash(i * 5 + side) - 0.5) * 0.04; t.add(m); jaw.add(t);
      const n = g.attributes.position.count; const dirt = new Float32Array(n);
      for (let v = 0; v < n; v += 1) { const y = g.attributes.position.getY(v) * up / h + 0.5; const x = g.attributes.position.getX(v); dirt[v] = clamp(0.38 + y * 0.55 + Math.sin(x * 9 + i * 4 + y * 7) * 0.16 + Math.sin(y * 17 + x * 5 + side) * 0.12); }
      const o = { t, m, g, dirt, base: t.position.clone(), care: WHICH[i], k, i, side, out: 0, spin: 0, gold: 0, sum: dirt.reduce((q, e) => q + e, 0), hop: 0 };
      m.userData.o = o; teeth.push(o); shade(o);
      // Gum swells round each root.
      const b = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), gumMat); b.scale.set(w * 0.545, 0.36, d * 0.68); b.position.set(p.x, up * (h * 0.93), p.z); b.rotation.y = t.rotation.y; b.castShadow = true; b.receiveShadow = true; jaw.add(b);
      path.push([at * side, h]);
    });
  });
  path.sort((q, e) => q[0] - e[0]);
  const curve = new THREE.CatmullRomCurve3(path.map(([q, h]) => { const p = arc(q, k); return V(p.x, up * (h + 0.28), p.z); }));
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 120, 0.46, 20), gumMat); tube.castShadow = true; tube.receiveShadow = true; jaw.add(tube);
  [0, 1].forEach((e) => { const c = new THREE.Mesh(new THREE.SphereGeometry(0.46, 20, 16), gumMat); c.position.copy(curve.getPoint(e)); jaw.add(c); });
});
function shade(o) {
  const c = o.g.attributes.color; const t = new THREE.Color(); const gold = new THREE.Color('#e9b11c');
  for (let v = 0; v < o.dirt.length; v += 1) { const q = o.dirt[v]; t.copy(CLEAN).lerp(DIRT, clamp(q * 1.25)).lerp(DARK, clamp((q - 0.7) * 1.7)); if (o.gold) t.lerp(gold, o.gold); c.setXYZ(v, t.r, t.g, t.b); }
  c.needsUpdate = true;
}
const total = teeth.reduce((q, o) => q + o.sum, 0);

// ---- Brush ----
const brush = new THREE.Group(); scene.add(brush);
{
  const red = new THREE.MeshPhysicalMaterial({ color: '#c5162e', roughness: 0.25, clearcoat: 1 }); const white = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.3, clearcoat: 0.6 });
  const c = new THREE.CatmullRomCurve3([V(0.55, 0, 0.1), V(1.1, -0.02, 0.12), V(1.9, -0.12, 0.3), V(3.2, -0.34, 0.5), V(5.4, -0.62, 0.55)]);
  const h = new THREE.TubeGeometry(c, 60, 0.15, 16); const p = h.attributes.position; for (let i = 0; i < p.count; i += 1) { const x = p.getX(i); const q = c.getPoint(clamp((x - 0.55) / 4.85)); const w = x < 1.7 ? 0.62 : mix(0.75, 1.35, clamp((x - 1.7) / 1.4)); p.setXYZ(i, x, q.y + (p.getY(i) - q.y) * w * 1.15, q.z + (p.getZ(i) - q.z) * w * 0.8); } h.computeVertexNormals();
  const a = new THREE.Mesh(h, red); const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.78, 8, 20), white); b.rotation.z = Math.PI / 2; b.scale.set(1.15, 1, 0.5); b.position.set(0.05, 0, 0.1);
  const n = 11 * 5; const f = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.036, 0.042, 0.36, 7), new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.6 }), n); const m = new THREE.Matrix4(); const e = new THREE.Euler();
  for (let i = 0; i < n; i += 1) { const x = -0.43 + (i % 11) * 0.095; const y = -0.16 + Math.floor(i / 11) * 0.08; e.set(Math.PI / 2 + (hash(i) - 0.5) * 0.16, 0, (hash(i + 99) - 0.5) * 0.16); m.makeRotationFromEuler(e); m.setPosition(x, y, -0.12); f.setMatrixAt(i, m); f.setColorAt(i, new THREE.Color(i % 11 > 2 && i % 11 < 8 && Math.floor(i / 11) % 2 ? '#2b9c86' : '#ffffff')); }
  [a, b, f].forEach((o) => { o.castShadow = true; brush.add(o); });
}
const FO = 170; const foam = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.18, clearcoat: 1, transparent: true, opacity: 0.93 }), FO); foam.frustumCulled = false; scene.add(foam);
const suds = Array.from({ length: FO }, () => ({ life: 0, p: V(0, 0, 0), v: V(0, 0, 0), s: 0 })); let sud = 0;

// ---- Hands ----
const ptr = new THREE.Vector2(9, 9); const ray = new THREE.Raycaster();
const want = V(3.4, -1.6, 2.4); let touch = null; let speed = 0; let over = false; let began = 0; let wonAt = 0; let left = total;
const set = (e) => { const r = canvas.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); over = true; awake = 90; };
let awake = 200;
canvas.addEventListener('pointerdown', (e) => { set(e); touch = { x: e.clientX, y: e.clientY, far: 0 }; });
canvas.addEventListener('pointermove', (e) => { set(e); if (touch) touch.far += Math.hypot(e.movementX || 0, e.movementY || 0); });
canvas.addEventListener('pointerleave', () => { over = false; });
canvas.addEventListener('pointercancel', () => { touch = null; });
canvas.addEventListener('pointerup', (e) => { if (touch && touch.far < 12) { set(e); ray.setFromCamera(ptr, camera); const h = ray.intersectObjects(teeth.map((o) => o.m))[0]; if (h) pick(h.object.userData.o); else shut(); } touch = null; if (e.pointerType !== 'mouse') over = false; });

let chosen = null; const card = $('#card'); const ok = $('#ok'); let when = { d: 0, h: '' };
const press = (box, b) => [...box.children].forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
function hours() {
  const box = $('.hours'); box.replaceChildren(); const day = new Date(Date.now() + (when.d + 1) * 864e5); const list = day.getDay() === 6 ? ['9:00', '10:30', '12:00', '13:15'] : ['7:30', '11:00', '15:30', '19:00'];
  list.forEach((h, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = h; b.disabled = hash(day.getDate() * 5 + i) < 0.34; b.onclick = () => { when.h = h; press(box, b); }; box.append(b); });
  const f = [...box.children].find((b) => !b.disabled) || box.lastChild; f.disabled = false; f.click();
}
{ let n = 0; const box = $('.days'); for (let i = 0; n < 4; i += 1) { const d = new Date(Date.now() + (i + 1) * 864e5); if (d.getDay() === 0) continue; const b = document.createElement('button'); b.type = 'button'; b.textContent = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' }); b.onclick = () => { when.d = i; when.name = d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); press(box, b); hours(); }; box.append(b); n += 1; } box.firstChild.click(); }
function pick(o, care) {
  chosen = o; const key = care || o.care; const c = CARE[key]; ok.hidden = true; card.hidden = true; void card.offsetWidth; card.hidden = false; card.dataset.k = key;
  $('#card h2').textContent = c[0]; $('.what').textContent = c[1]; $('.cost').textContent = `€${c[2]}`; [...$('.quick').children].forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === key))); awake = 200; size();
}
function shut() { chosen = null; card.hidden = true; ok.hidden = true; [...$('.quick').children].forEach((b) => b.setAttribute('aria-pressed', 'false')); awake = 200; size(); }
$('#x').onclick = shut;
const find = (k) => teeth.find((o) => o.care === k && o.k === 0 && o.side === -1) || teeth.find((o) => o.k === 0 && o.i === 6 && o.side === -1);
Object.entries(CARE).forEach(([k, c]) => {
  const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.textContent = c[3]; b.setAttribute('aria-pressed', 'false'); b.onclick = () => pick(k === 'clean' ? teeth.find((o) => o.k === 1 && o.i === 0) : find(k), k); $('.quick').append(b);
  const li = document.createElement('li'); li.innerHTML = `<button type="button">${c[0]}</button><b>€${c[2]}</b>`; li.firstChild.onclick = () => { scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }); b.click(); }; $('#prices').append(li);
});
card.addEventListener('submit', (e) => {
  e.preventDefault(); const o = chosen; const c = CARE[card.dataset.k]; $('#ok h2').textContent = `See you ${when.name.split(' ')[0]}, ${$('#n').value.trim()}`; $('#ok p').textContent = `${c[0]}, ${when.name} at ${when.h}. €${c[2]}. We have marked the tooth in gold so nobody drills the wrong one.`;
  card.hidden = true; ok.hidden = false; chosen = null; o.gold = 1; o.dirt.fill(0); shade(o); o.hop = 1; awake = 300; $('#ok button').focus({ preventScroll: true });
});
$('#ok button').onclick = () => { teeth.forEach((o) => { o.gold = 0; for (let v = 0; v < o.dirt.length; v += 1) o.dirt[v] = clamp(0.4 + Math.random() * 0.12 + 0.4 * hash(v * 0.01 + o.i)); shade(o); }); began = 0; wonAt = 0; $('#say').textContent = 'Lunch happened. Brush again.'; shut(); };

function size() {
  document.body.classList.toggle('busy', !card.hidden || !ok.hidden);
  const w = canvas.clientWidth; const h = canvas.clientHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small() ? 2 : 1.75)); renderer.setSize(w, h, false); camera.aspect = w / h;
  const t = Math.tan(camera.fov * Math.PI / 360); const open = !card.hidden || !ok.hidden;
  camera.d = small() ? 6.5 / 2 / t / camera.aspect : Math.max(5.0 / 2 / t, 11.6 / 2 / t / camera.aspect);
  camera.setViewOffset(w, h, small() ? 0 : open ? w * 0.1 : -w * 0.15, small() ? (open ? h * 0.2 : h * 0.02) : -h * 0.04, w, h); camera.updateProjectionMatrix(); awake = 90;
}
addEventListener('resize', size);
const near = V(0, 0, 0); const tmp = V(0, 0, 0); const mat = new THREE.Matrix4(); const back = V(3.6, -1.9, 2.2);
let last = 0; const was = V(0, 0, 0);
function frame(ms, dt) {
  const s = ms / 1000;
  // Where the bristles touch.
  const plane = new THREE.Plane(V(0, 0, 1), -0.75); ray.setFromCamera(ptr, camera);
  if (over && card.hidden && ok.hidden) { const hit = ray.intersectObjects(teeth.map((o) => o.m))[0]; if (hit) want.copy(hit.point).add(tmp.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).multiplyScalar(0.26)); else ray.ray.intersectPlane(plane, want); } else want.copy(back).add(tmp.set(small() ? -1.7 : 0.6, small() ? -0.7 : 0, 0));
  was.copy(brush.position); brush.position.lerp(want, 1 - Math.exp(-dt * 16)); const vx = (brush.position.x - was.x) / dt; const vy = (brush.position.y - was.y) / dt; speed = mix(speed, Math.hypot(vx, vy), 0.25);
  const scrub = clamp(speed / 5); brush.rotation.set(-0.5 + clamp(vy * 0.03, -0.3, 0.3), mix(brush.rotation.y, -clamp(brush.position.x * 0.24, -0.75, 0.75), 0.12), mix(brush.rotation.z, clamp(-vy * 0.03, -0.35, 0.35) - 0.16, 0.15)); if (scrub > 0.1) awake = 60;
  // Brush off the stain near the bristles.
  if (over && speed > 0.35) {
    if (!began) began = s;
    teeth.forEach((o) => {
      o.t.getWorldPosition(tmp); if (tmp.distanceTo(brush.position) > 1.5) return;
      near.copy(brush.position); near.z -= 0.2; o.m.worldToLocal(near); const p = o.g.attributes.position; let ch = false;
      for (let v = 0; v < o.dirt.length; v += 1) { if (o.dirt[v] <= 0) continue; const dx = (p.getX(v) - near.x) / 0.62; const dy = (p.getY(v) - near.y) / 0.36; const dz = (p.getZ(v) - near.z) / 0.75; const q = dx * dx + dy * dy + dz * dz; if (q < 1) { o.dirt[v] = Math.max(0, o.dirt[v] - (1 - q) * dt * 7 * clamp(speed / 2.5)); ch = true; } }
      if (ch) { shade(o); if (Math.random() < 0.5) { const f = suds[sud = (sud + 1) % FO]; f.life = 1; f.p.copy(brush.position).add(V((Math.random() - 0.5) * 0.95, (Math.random() - 0.5) * 0.36, -0.06 + Math.random() * 0.12)); f.v.set((Math.random() - 0.5) * 0.4, -0.1, 0.12); f.s = 0.04 + Math.random() ** 2 * 0.13; } }
    });
    left = teeth.reduce((q, o) => q + o.dirt.reduce((a, b) => a + b, 0), 0);
    // The backs do not count.
    const pc = clamp((1 - left / total) / 0.5); $('#pc b').textContent = Math.floor(pc * 100);
    if (pc >= 0.995 && !wonAt) { wonAt = s; $('#say').textContent = `Clean. That took you ${Math.round(s - began)} seconds. Tonight, two minutes.`; teeth.forEach((o) => { o.dirt.fill(0); shade(o); o.hop = 1; }); }
  }
  suds.forEach((f, i) => { if (f.life > 0) { f.life -= dt * 0.42; f.v.y -= dt * 0.5 * f.s * 6; f.p.addScaledVector(f.v, dt); f.v.multiplyScalar(0.985); awake = Math.max(awake, 10); } const q = f.life <= 0 ? 0 : f.s * clamp((1 - f.life) * 9) * clamp(f.life * 7) ** 0.4; mat.makeScale(q, q, q); mat.setPosition(f.p); foam.setMatrixAt(i, mat); }); foam.instanceMatrix.needsUpdate = true;
  // Jaws chatter at the start, then stay open.
  const t = still ? 9 : s - t0; const chat = t < 1.5 ? Math.abs(Math.sin(t * 15)) * 0.35 * (1.5 - t) + mix(0, 1, clamp((t - 0.9) / 0.6) ** 2) * 0.72 : 0.72 + Math.sin(s * 1.1) * 0.025; if (t < 2) awake = 30;
  jaws[0].position.y = chat * 0.5; jaws[1].position.y = -chat * 0.62; jaws[1].rotation.x = chat * 0.13; jaws[0].rotation.x = -0.03;
  head.rotation.y = mix(head.rotation.y, over ? ptr.x * 0.14 : 0, 0.05); head.rotation.x = mix(head.rotation.x, 0.08 - (over ? ptr.y * 0.06 : 0), 0.05); head.position.z = 1.0;
  teeth.forEach((o, n) => {
    const goal = chosen === o ? 1 : 0; o.out += (goal - o.out) * (still ? 1 : Math.min(1, dt * 6)); if (Math.abs(goal - o.out) > 0.002) awake = 30; o.spin = goal ? o.spin + dt * 0.9 : o.spin * 0.86; if (goal && !still) awake = 30;
    if (o.hop > 0) { o.hop = Math.max(0, o.hop - dt * 1.1); awake = 30; }
    const wave = o.hop > 0 ? Math.sin(clamp((1 - o.hop) * 2.2 - Math.abs(o.i) * 0.12) * Math.PI) * 0.22 : 0;
    const up = o.k ? -1 : 1; const m = o.m.position;
    const r = o.t.rotation.y; tmp.set(-o.base.x * 0.5, 0, 1.75 - o.base.z).multiplyScalar(o.out).applyAxisAngle(V(0, 1, 0), -r); m.set(tmp.x, -up * (o.out * 0.6 + wave), tmp.z); o.m.rotation.y = -r * o.out + o.spin; o.m.scale.setScalar(1 + o.out * 0.55);
  });
  camera.position.set(0, 0.35, camera.d); camera.lookAt(0, 0.02, 0);
  renderer.render(scene, camera);
}
let t0 = 0;
size(); brush.position.copy(back);
if (new URLSearchParams(location.search).has('step')) {
  window.step = (n) => { t0 = -9; if (n === 1) { const o = teeth.filter((q) => q.k === 0); o.slice(0, 5).concat(o.slice(7, 10)).forEach((q) => { q.dirt.fill(0); shade(q); }); over = true; ptr.set(0.12, 0.2); } if (n === 2) $('.quick button:nth-child(4)').click(); if (n === 3) { $('#n').value = 'Omar'; card.requestSubmit(); } const r = renderer.render; renderer.render = () => {}; for (let i = 0; i < 90; i += 1) { ptr.x += n === 1 ? Math.sin(i) * 0.04 : 0; frame(1000 + n * 3000 + i * 16, 0.016); } renderer.render = r; frame(2600 + n * 3000, 0.016); };
} else { const loop = (ms) => { requestAnimationFrame(loop); const dt = clamp((ms - last) / 1000, 0.001, 0.04); last = ms; if (!t0) t0 = ms / 1000; if (document.hidden || scrollY > innerHeight) return; if (awake-- > 0) frame(ms, dt); else if (!still && Math.floor(ms / 33) % 2 === 0) frame(ms, dt); }; requestAnimationFrame(loop); }

// ---- Toothpaste: squeezed out along the page as you scroll. ----
const box = $('#paste'); const lines = $('#lines'); const cap = $('#cap'); let len = 0; let main;
function paste() {
  const W = box.clientWidth; const H = box.clientHeight; $('#tube').setAttribute('viewBox', `0 0 ${W} ${H}`); const m = small(); const w = m ? 46 : 96;
  const d = m ? `M${W * 0.8} 10 C${W * 0.9} 200 ${W * 1.02} 520 ${W * 0.7} 760 S${W * 0.1} 760 ${W * 0.12} 860 S${W * 0.98} 1130 ${W * 0.86} 1290 S${W * 0.05} 1300 ${W * 0.2} 1390 S${W * 1.05} 1820 ${W * 0.7} 1960`
    : `M${W * 0.76} 20 C${W * 0.95} 180 ${W * 0.98} 420 ${W * 0.76} 470 S${W * 0.52} 700 ${W * 0.8} 760 S${W * 0.9} 960 ${W * 0.42} 920 S${W * 0.02} 1120 ${W * 0.2} 1300 S${W * 0.5} 1440 ${W * 0.48} 1540 S${W * 0.98} 1560 ${W * 0.9} 1790 S${W * 0.62} 1960 ${W * 0.66} 2110`;
  const strokes = [['#0c3b3626', w * 1.04, 7, 12], ['#ffffff', w, 0, 0], ['#c5162e', w * 0.62, 0, 0], ['#ffffff', w * 0.4, 0, 0], ['#2b9c86', w * 0.15, 0, 0]];
  lines.innerHTML = strokes.map(([c, q, x, y]) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${q}" stroke-linecap="round" stroke-linejoin="round" transform="translate(${x} ${y})"/>`).join('');
  main = lines.children[1]; len = main.getTotalLength(); [...lines.children].forEach((p) => { p.style.strokeDasharray = `${len} ${len}`; }); squeeze();
}
let out = 0; let target = 0;
function squeeze() { const r = box.getBoundingClientRect(); target = clamp((innerHeight * 0.72 - r.top) / (r.height - innerHeight * 0.3)); }
function ooze() { requestAnimationFrame(ooze); if (Math.abs(target - out) < 0.0004 && out) return; out = still ? target : out + (target - out) * 0.12; const l = Math.max(0.01, out * len); [...lines.children].forEach((p) => { p.style.strokeDashoffset = len - l; }); const a = main.getPointAtLength(l); const b = main.getPointAtLength(Math.max(0, l - 6)); const g = Math.atan2(a.y - b.y, a.x - b.x) * 180 / Math.PI; const f = small() ? 0.5 : 1; cap.setAttribute('transform', `translate(${a.x} ${a.y}) rotate(${clamp(((g - 90 + 540) % 360) - 180, -70, 70) * 0.55 + 180}) scale(${f} ${f * (1 - out * 0.18)}) translate(0 96)`); }
addEventListener('scroll', squeeze, { passive: true }); addEventListener('resize', paste); paste(); ooze();
