// The self page: a street of shops. Scrolling walks along it and rolls the shutters up.
// Walls, road, roof and most objects are photo scans from polyhaven.com (CC0).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;
const canvasEl = document.querySelector('#scene');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = () => innerWidth < 821;
const root = document.documentElement;
let shop = 'YOUR SHOP';

// Same numbers on every visit, so the hand painting does not jump about.
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 120);
  const sun = new THREE.DirectionalLight('#ffe9c8', 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small() ? 1024 : 2048, small() ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 6, bottom: -6, near: 1, far: 40 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  let dirty = 10;
  const wake = (n = 10) => { dirty = Math.max(dirty, n); };

  const loader = new THREE.TextureLoader();
  const tex = (url, srgb = true) => {
    const t = loader.load(url, () => wake());
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  };
  const pm = new THREE.PMREMGenerator(renderer);
  loader.load('s/env.webp', (t) => {
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.colorSpace = THREE.SRGBColorSpace;
    scene.environment = pm.fromEquirectangular(t).texture;
    wake();
  });
  const mat = (color, roughness = 0.6, metalness = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
  // One photo scan, repeated every "size" metres.
  const scan = (name, size, more = {}) => {
    const map = tex(`s/${name}_d.webp`);
    const normalMap = tex(`s/${name}_n.webp`, false);
    [map, normalMap].forEach((t) => t.repeat.set(1 / size, 1 / size));
    return new THREE.MeshStandardMaterial({ map, normalMap, roughness: 0.92, ...more });
  };
  const metal = mat('#8d9093', 0.42, 0.85);
  const iron = mat('#2b2c2d', 0.7, 0.4);
  const plastic = mat('#26282b', 0.5);
  const add = (parent, geo, material, x = 0, y = 0, z = 0, shadow = true) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const box = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 3, r);
  // Plane whose texture is measured in metres.
  const slab = (w, h) => {
    const g = new THREE.PlaneGeometry(w, h);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 1) g.attributes.uv.setXY(i, p.getX(i), p.getY(i));
    return g;
  };

  // ---- Sign painting ----
  const labels = [];
  function label(w, h, draw, named = false) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const run = () => { seed = Math.round(w * 13 + h * 7 + 5); draw(c.getContext('2d'), w, h); t.needsUpdate = true; };
    labels.push({ run, named });
    return t;
  }
  const FONT = { fat: '$px Shrikhand', block: '$px "Bowlby One"', script: '700 $px "Oleo Script"', round: '700 $px "Baloo Chettan 2", "Baloo ML"', plain: '600 $px Hind' };
  // Every letter goes down by itself, a little off, with a shade side and a light edge.
  function paint(g, text, cx, y, size, max, font, o) {
    const tmp = document.createElement('canvas');
    tmp.width = g.canvas.width;
    tmp.height = g.canvas.height;
    const p = tmp.getContext('2d');
    const setFont = (s) => { p.font = FONT[font].replace('$', s); };
    setFont(size);
    const gap = (o.gap || 0) * size;
    const chars = o.whole ? [text] : [...text];
    let s = size;
    const wide = () => chars.reduce((a, ch) => a + p.measureText(ch).width + gap, -gap);
    if (wide() > max) { s = size * max / wide(); setFont(s); }
    let x = cx - wide() / 2;
    const spots = chars.map((ch) => {
      const r = { ch, x, y: y + (rnd() - 0.5) * s * 0.035, a: (rnd() - 0.5) * 0.022 };
      x += p.measureText(ch).width + (o.gap || 0) * s;
      return r;
    });
    const put = (dx, dy, how) => spots.forEach((q) => {
      p.save();
      p.translate(q.x + dx, q.y + dy);
      p.rotate(q.a);
      p[how](q.ch, 0, 0);
      p.restore();
    });
    p.lineJoin = 'round';
    if (o.shade) {
      p.fillStyle = o.shade;
      const n = Math.round(s * (o.depth || 0.09));
      for (let i = n; i > 0; i -= 1) put(i, i, 'fillText');
    }
    if (o.edge) { p.strokeStyle = o.edge; p.lineWidth = s * 0.055; put(0, 0, 'strokeText'); }
    p.fillStyle = o.fill;
    put(0, 0, 'fillText');
    if (o.top) { // Second colour blended in with the brush from the top.
      p.globalCompositeOperation = 'source-atop';
      const gr = p.createLinearGradient(0, y - s * 0.75, 0, y + s * 0.05);
      gr.addColorStop(0, o.top);
      gr.addColorStop(1, `${o.top}00`);
      p.fillStyle = gr;
      const only = document.createElement('canvas');
      only.width = tmp.width; only.height = tmp.height;
      const k = only.getContext('2d');
      k.font = p.font;
      k.fillStyle = '#000';
      spots.forEach((q) => { k.save(); k.translate(q.x, q.y); k.rotate(q.a); k.fillText(q.ch, 0, 0); k.restore(); });
      k.globalCompositeOperation = 'source-in';
      k.fillStyle = gr;
      k.fillRect(0, 0, tmp.width, tmp.height);
      p.globalCompositeOperation = 'source-over';
      p.drawImage(only, 0, 0);
    }
    // Brush hairs.
    p.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 260; i += 1) {
      p.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.06)';
      p.fillRect(cx - max / 2 + rnd() * max, y - s + rnd() * s * 1.4, 30 + rnd() * 130, 1 + rnd() * 2);
    }
    g.drawImage(tmp, 0, 0);
    return s;
  }
  function age(g, w, h, base, amount = 1) {
    for (let i = 0; i < 240 * amount; i += 1) { // Chips and scratches down to the older coat.
      g.fillStyle = base[Math.floor(rnd() * base.length)];
      g.globalAlpha = 0.25 + rnd() * 0.5;
      const x = rnd() * w;
      const y = h * (1 - rnd() ** 1.6);
      g.beginPath();
      g.ellipse(x, y, 1 + rnd() * 9 * rnd(), 0.8 + rnd() * 2.4, 0, 0, 7);
      g.fill();
    }
    for (let i = 0; i < 46 * amount; i += 1) { // Rain streaks.
      const x = rnd() * w;
      const l = h * (0.1 + rnd() * 0.5);
      const y = rnd() * h * 0.5;
      const gr = g.createLinearGradient(0, y, 0, y + l);
      gr.addColorStop(0, 'rgba(38,28,18,0)');
      gr.addColorStop(0.3, 'rgba(38,28,18,.13)');
      gr.addColorStop(1, 'rgba(38,28,18,0)');
      g.globalAlpha = 1;
      g.fillStyle = gr;
      g.fillRect(x, y, 2 + rnd() * 16, l);
    }
    g.globalAlpha = 1;
  }

  // ---- Street ----
  const BAY = 7.4;
  const COUNT = 6;
  const X = (n) => n * BAY;
  const OPEN = { x: 1.42, w: 3.3, h: 2.42 }; // The shutter, measured from the middle of its bay.
  const walls = [
    scan('blue_plaster_weathered', 2.6, { color: '#e6efe9' }), scan('yellow_plaster', 2.8, { color: '#f1dcae' }), scan('white_rough_plaster', 3.2, { color: '#e9e4d8' }),
    scan('red_plaster_weathered', 2.8, { color: '#f0d9cf' }), scan('painted_concrete', 3.4, { color: '#dfeadb' }), scan('blue_plaster_weathered', 2.2, { color: '#c3cede' }),
  ];
  const floorIn = scan('concrete_pavement', 1.6, { color: '#a89f92' });
  const path = scan('concrete_pavement', 1.9, { color: '#cbc2b3' });
  const road = scan('asphalt_02', 3.2, { color: '#b9b5ae' });
  const roof = scan('clay_roof_tiles_02', 1.9, { color: '#d9b9a6', normalScale: new THREE.Vector2(1.6, 1.6) });
  const sheet = scan('rusty_painted_metal', 1.4, { roughness: 0.6, metalness: 0.2 });
  const wood = mat('#4c3524', 0.9);

  const from = X(0) - 14;
  const width = BAY * COUNT + 24;
  const mid = from + width / 2;
  add(scene, slab(width, 1.7), path, mid, 0, 0.85, false).rotation.x = -Math.PI / 2;
  add(scene, new THREE.BoxGeometry(width, 0.18, 0.12), mat('#a79f92', 0.95), mid, -0.09, 1.7, false);
  add(scene, slab(width, 14), road, mid, -0.17, 8.7, false).rotation.x = -Math.PI / 2;
  const kerb = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.185, 0.13), mat('#fff', 0.9), Math.floor(width / 0.6));
  for (let i = 0; i < kerb.count; i += 1) { kerb.setMatrixAt(i, new THREE.Matrix4().makeTranslation(from + i * 0.6, -0.088, 1.71)); kerb.setColorAt(i, new THREE.Color(i % 2 ? '#3a3834' : '#c9c3b4')); }
  scene.add(kerb);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(200, 60), new THREE.MeshBasicMaterial({ map: tex('s/sky.webp'), toneMapped: false, color: '#ffffff' }));
  sky.material.map.repeat.set(1, 0.5);
  sky.material.map.offset.set(0, 0.5);
  sky.position.set(mid, 27, -34);
  scene.add(sky);

  // Slats: a long strip that runs up and round the drum behind the wall.
  const PITCH = 0.078;
  const PER = 6;
  function makeShutter(w, h, map) {
    const rows = Math.round(h / PITCH) * PER;
    const g = new THREE.BufferGeometry();
    const position = new Float32Array((rows + 1) * 6);
    const normal = new Float32Array((rows + 1) * 6);
    const uv = new Float32Array((rows + 1) * 4);
    const index = [];
    for (let i = 0; i <= rows; i += 1) {
      uv.set([0, i / rows, 1, i / rows], i * 4);
      if (i < rows) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(index);
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: 0.5, metalness: 0.25, side: THREE.DoubleSide }));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const R = 0.17;
    const wave = (s) => { const f = (s / PITCH) % 1; return Math.sin(Math.PI * f) ** 0.7 * 0.017; };
    const lean = (s) => { const f = clamp((s / PITCH) % 1, 0.06, 0.94); return -0.6 * Math.cos(Math.PI * f); };
    const pose = (open, shake, time) => {
      for (let i = 0; i <= rows; i += 1) {
        const s = (i / rows) * h;
        let y = s + open;
        let z = wave(s) + shake * Math.sin(s * 23 + time * 61) * 0.02;
        let ny = lean(s);
        let nz = 1;
        if (y > h) {
          const a = Math.min(Math.PI, (y - h) / R);
          const r = R + z;
          y = h + Math.sin(a) * r;
          z = -R + Math.cos(a) * r;
          ny = Math.sin(a);
          nz = Math.cos(a);
        }
        const l = Math.hypot(ny, nz);
        for (let k = 0; k < 2; k += 1) {
          const j = i * 6 + k * 3;
          position[j] = (k - 0.5) * w;
          position[j + 1] = y;
          position[j + 2] = z;
          normal[j] = 0;
          normal[j + 1] = ny / l;
          normal[j + 2] = nz / l;
        }
      }
      g.attributes.position.needsUpdate = true;
      g.attributes.normal.needsUpdate = true;
    };
    pose(0, 0, 0);
    return { mesh, pose };
  }

  const coats = [
    { bg: '#1d5a7a', old: ['#7fa3b0', '#8f9a9c', '#5b3a26'] }, { bg: '#a5301f', old: ['#d9b8a0', '#6b2a1c', '#9b9a94'] }, { bg: '#1f5b41', old: ['#9db9a2', '#8c8d86', '#5b3a26'] },
    { bg: '#d39a1f', old: ['#efe0b8', '#8c6a2c', '#9b9a94'] }, { bg: '#d9d4c6', old: ['#8c8a83', '#7a4a30', '#b9b4a6'] }, { bg: '#8b9196', old: ['#c3c7c9', '#6b4430', '#595d60'] },
  ];
  const lettering = [
    (g, w, h) => {
      paint(g, 'I do it all', w / 2, h * 0.47, 252, w - 90, 'fat', { fill: '#f4c62e', top: '#fff2a6', shade: '#0f2f42', edge: '#0f2f42', depth: 0.1 });
      paint(g, 'WEBSITE  STORE', w / 2, h * 0.69, 92, w - 130, 'block', { fill: '#f6efe0', shade: '#a5301f', depth: 0.06, gap: 0.03 });
      paint(g, 'BILLING  APP', w / 2, h * 0.86, 92, w - 200, 'block', { fill: '#f6efe0', shade: '#a5301f', depth: 0.06, gap: 0.03 });
    },
    (g, w, h) => {
      paint(g, 'Online', w * 0.42, h * 0.42, 265, w * 0.72, 'script', { fill: '#fbeed0', shade: '#5a130b', depth: 0.08 });
      paint(g, 'STORE', w * 0.54, h * 0.76, 250, w * 0.76, 'block', { fill: '#f4c62e', top: '#f7e7a0', shade: '#4a0f08', edge: '#4a0f08' });
    },
    (g, w, h) => {
      g.save(); g.translate(w / 2, h * 0.54); g.rotate(-0.07); g.translate(-w / 2, -h * 0.54);
      paint(g, 'Billing', w / 2, h * 0.6, 330, w - 110, 'fat', { fill: '#ffffff', top: '#f3c1b4', shade: '#0b2a1d', edge: '#b3271c', depth: 0.1 });
      g.restore();
      paint(g, 'cash . card . VAT . GST', w / 2, h * 0.83, 66, w - 160, 'round', { fill: '#f4c62e' });
    },
    (g, w, h) => {
      paint(g, 'STOCK', w / 2, h * 0.58, 330, w - 90, 'block', { fill: '#1d3f8a', top: '#5c86cf', shade: '#fbf1d6', depth: 0.07 });
      g.fillStyle = '#a5301f'; g.fillRect(60, h * 0.68, w - 120, 11);
      paint(g, 'always counted', w / 2, h * 0.83, 104, w - 180, 'script', { fill: '#7a1f14' });
    },
    (g, w, h) => {
      paint(g, 'Delivery', w * 0.5, h * 0.5, 280, w - 100, 'fat', { fill: '#b3271c', top: '#e8842c', shade: '#1b2b4d', edge: '#fff8e6', depth: 0.09 });
      g.fillStyle = '#1b2b4d';
      g.beginPath(); g.moveTo(150, h * 0.68); g.lineTo(w - 290, h * 0.67); g.lineTo(w - 292, h * 0.6); g.lineTo(w - 120, h * 0.72); g.lineTo(w - 288, h * 0.84); g.lineTo(w - 290, h * 0.77); g.lineTo(152, h * 0.775); g.fill();
    },
    (g, w, h) => {
      paint(g, 'OPENING', w / 2, h * 0.46, 190, w - 130, 'block', { fill: '#24282b' });
      paint(g, 'soon', w / 2, h * 0.76, 250, w * 0.6, 'script', { fill: '#a5301f' });
    },
  ];
  // Boards over the doors. The visitor's name goes on five of them.
  const boards = [
    (g, w, h) => {
      g.fillStyle = '#f2c230'; g.fillRect(0, 0, w, h); g.fillStyle = '#a5301f'; g.fillRect(0, h - 34, w, 34);
      paint(g, 'JINSON GEORGE', w * 0.5, h * 0.55, 122, w - 90, 'block', { fill: '#a5301f', shade: '#fff3cf', depth: 0.06 });
      paint(g, 'ജിൻസൺ ജോർജ്', w * 0.27, h * 0.82, 50, w * 0.42, 'round', { fill: '#1d3f5a', whole: true });
      paint(g, 'vibe coder', w * 0.74, h * 0.82, 58, w * 0.4, 'script', { fill: '#1d3f5a' });
    },
    (g, w, h) => { g.fillStyle = '#f3ead6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1f5b41'; g.lineWidth = 12; g.strokeRect(16, 16, w - 32, h - 32); paint(g, shop, w / 2, h * 0.64, 150, w - 110, 'fat', { fill: '#1f5b41', shade: '#e7a93b', depth: 0.06 }); paint(g, 'Prop: You', w * 0.83, h * 0.87, 40, 260, 'script', { fill: '#a5301f' }); },
    (g, w, h) => { g.fillStyle = '#21468b'; g.fillRect(0, 0, w, h); paint(g, shop, w / 2, h * 0.67, 150, w - 90, 'block', { fill: '#fdf6e3', top: '#f5c542', shade: '#101f45' }); },
    (g, w, h) => { g.fillStyle = '#efe7d2'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d5a7a'; g.fillRect(0, 0, 60, h); g.fillRect(w - 60, 0, 60, h); paint(g, shop, w / 2, h * 0.66, 160, w - 190, 'script', { fill: '#a5301f', shade: '#d8b98a', depth: 0.05 }); },
    (g, w, h) => { g.fillStyle = '#a5301f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f4c62e'; g.lineWidth = 9; g.strokeRect(14, 14, w - 28, h - 28); paint(g, shop, w / 2, h * 0.67, 150, w - 110, 'round', { fill: '#fff6dc', shade: '#4a0f08', depth: 0.08 }); },
    (g, w, h) => { g.fillStyle = '#f7f3e8'; g.fillRect(0, 0, w, h); paint(g, shop, w / 2, h * 0.67, 160, w - 80, 'fat', { fill: '#1d3f8a', top: '#4fa3c9', shade: '#f0b429', depth: 0.09 }); },
  ];

  const room = { w: OPEN.w + 0.5, h: 2.75, d: 2.9 };
  const shops = [];
  const inWall = [scan('yellow_plaster', 3, { color: '#e8dcc0' }), scan('white_rough_plaster', 3.4, { color: '#d9d3c4' })];
  const tubeMat = [];
  for (let n = 0; n < COUNT; n += 1) {
    const s = new THREE.Group();
    s.position.set(X(n), 0, [0, -0.12, 0.08, 0, -0.1, 0.05][n]);
    scene.add(s);
    const H = [3.95, 3.9, 4.35, 3.95, 4.3, 3.9][n];
    const shape = new THREE.Shape();
    shape.moveTo(-BAY / 2, -0.2); shape.lineTo(BAY / 2, -0.2); shape.lineTo(BAY / 2, H); shape.lineTo(-BAY / 2, H);
    const hole = new THREE.Path();
    const l = OPEN.x - OPEN.w / 2;
    const r = OPEN.x + OPEN.w / 2;
    hole.moveTo(l, 0.1); hole.lineTo(l, OPEN.h + 0.1); hole.lineTo(r, OPEN.h + 0.1); hole.lineTo(r, 0.1);
    shape.holes.push(hole);
    const wall = new THREE.ExtrudeGeometry(shape, { depth: 0.24, bevelEnabled: false });
    wall.translate(0, 0, -0.24);
    add(s, wall, walls[n]);
    add(s, new THREE.BoxGeometry(OPEN.w + 0.5, 0.1, 0.55), mat('#8f877a', 0.95), OPEN.x, 0.05, 0.12);
    // Band of darker paint along the bottom, as on any shop wall.
    const band = add(s, slab(OPEN.x - OPEN.w / 2 + BAY / 2 - 0.1, 0.72), walls[n].clone(), (l - 0.1 - BAY / 2) / 2 , 0.35, 0.006, false);
    band.material.color = new THREE.Color(['#5d7f86', '#8a5a3a', '#8fa0ac', '#a8604e', '#9bb59c', '#8b94a6'][n]);

    const q = new THREE.Group();
    q.position.set(OPEN.x, 0.1, -0.24);
    s.add(q);
    const iw = inWall[n % 2];
    add(q, slab(room.w, room.h), iw, 0, room.h / 2, -room.d, false);
    for (const k of [-1, 1]) { const m = add(q, slab(room.d, room.h), iw, k * room.w / 2, room.h / 2, -room.d / 2, false); m.rotation.y = -k * Math.PI / 2; }
    add(q, slab(room.w, room.d), floorIn, 0, 0, -room.d / 2, false).rotation.x = -Math.PI / 2;
    const top = add(q, slab(room.w, room.d + 0.4), mat('#a39b8b', 1), 0, room.h, -room.d / 2, true);
    top.rotation.x = Math.PI / 2;
    const tm = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#f2f6ff', emissiveIntensity: 0 });
    tubeMat.push(tm);
    add(q, new THREE.CylinderGeometry(0.018, 0.018, 1.2, 10), tm, 0.1, 2.28, -room.d + 0.1, false).rotation.z = Math.PI / 2;
    add(q, new THREE.BoxGeometry(1.26, 0.05, 0.05), mat('#d8d5cb', 0.6), 0.1, 2.33, -room.d + 0.05, false);

    // Shutter.
    const coat = coats[n];
    const map = label(1100, Math.round(1100 * OPEN.h / OPEN.w), (g, w, h) => {
      g.fillStyle = coat.bg;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i += 1) { g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)'; const y = rnd() * h; g.fillRect(rnd() * w * 0.6, y, w * (0.2 + rnd() * 0.6), 4 + rnd() * 30); }
      lettering[n](g, w, h);
      age(g, w, h, coat.old, 2.4);
      const slats = OPEN.h / PITCH;
      for (let i = 0; i < slats; i += 1) { // Dirt sits in each joint.
        const y = h - i * h / slats;
        const gr = g.createLinearGradient(0, y - 11, 0, y + 7);
        gr.addColorStop(0, 'rgba(18,14,10,0)'); gr.addColorStop(0.6, 'rgba(18,14,10,.55)'); gr.addColorStop(1, 'rgba(18,14,10,0)');
        g.fillStyle = gr;
        g.fillRect(0, y - 11, w, 18);
      }
      const gr = g.createLinearGradient(0, h * 0.72, 0, h);
      gr.addColorStop(0, 'rgba(70,52,34,0)'); gr.addColorStop(1, 'rgba(70,52,34,.42)');
      g.fillStyle = gr;
      g.fillRect(0, h * 0.72, w, h * 0.28);
    });
    const sh = makeShutter(OPEN.w, OPEN.h, map);
    sh.mesh.position.set(0, 0, 0.13);
    q.add(sh.mesh);
    const foot = new THREE.Group();
    foot.position.set(0, 0, 0.14);
    q.add(foot);
    add(foot, box(OPEN.w, 0.1, 0.05, 0.012), mat(coat.bg, 0.6, 0.2), 0, 0.05, 0);
    for (const k of [-0.75, 0.75]) { const m = add(foot, new THREE.TorusGeometry(0.07, 0.011, 8, 20, Math.PI), metal, k, 0.1, 0.035); m.rotation.x = 0.35; }
    add(foot, box(0.07, 0.09, 0.03, 0.01), mat('#b08a3c', 0.35, 0.9), 0, 0.11, 0.045);
    for (const k of [-1, 1]) add(q, new THREE.BoxGeometry(0.07, OPEN.h, 0.09), iron, k * (OPEN.w / 2 - 0.02), OPEN.h / 2, 0.14);

    // Board.
    const b = new THREE.Group();
    b.position.set(OPEN.x, 2.98, 0.16);
    b.rotation.x = 0.13;
    s.add(b);
    const face = label(1536, 330, (g, w, h) => { boards[n](g, w, h); age(g, w, h, ['#8b8272', '#6b4430'], 0.7); }, n > 0);
    add(b, new THREE.BoxGeometry(3.52, 0.76, 0.05), iron, 0, 0, 0);
    const front = add(b, new THREE.PlaneGeometry(3.46, 0.7), new THREE.MeshStandardMaterial({ map: face, roughness: 0.42 }), 0, 0, 0.027, false);
    for (const k of [-1.3, 1.3]) add(b, new THREE.BoxGeometry(0.03, 0.03, 0.4), iron, k, 0.3, -0.18);

    // Cover over the door.
    if (n === 2 || n === 4) {
      const parts = 60;
      const g = new THREE.PlaneGeometry(4.3, 1, parts * 4, 1);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i += 1) { p.setZ(i, Math.sin((p.getX(i) / 4.3) * parts * 1.15 * Math.PI) * 0.022); g.attributes.uv.setXY(i, p.getX(i), p.getY(i)); }
      g.computeVertexNormals();
      const m = add(s, g, sheet, OPEN.x, 3.62, 0.5);
      m.rotation.x = -Math.PI / 2 + 0.3;
      m.material.side = THREE.DoubleSide;
      for (const k of [-1.9, 1.9]) { const a = add(s, new THREE.CylinderGeometry(0.016, 0.016, 1.05, 8), iron, OPEN.x + k, 3.52, 0.46); a.rotation.x = 1.27; }
      add(s, new THREE.BoxGeometry(BAY, 0.16, 0.5), mat('#a59d8f', 0.95), 0, H + 0.06, -0.1);
    } else {
      const t = add(s, slab(BAY + 0.16, 3), roof, 0, 0, 0);
      const tilt = 0.52;
      t.rotation.x = -Math.PI / 2 + tilt;
      t.position.set(0, 3.72 + Math.sin(tilt) * 1.5, 0.82 - Math.cos(tilt) * 1.5);
      const ends = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.085, 0.1, 0.42, 12, 1, true, 0, Math.PI), mat('#a35a3c', 0.95, 0, { side: THREE.DoubleSide }), Math.floor(BAY / 0.19));
      const e = new THREE.Object3D();
      for (let i = 0; i < ends.count; i += 1) {
        e.position.set(-BAY / 2 + 0.1 + i * 0.19, 3.8 + Math.sin(i * 7.3) * 0.006, 0.72 + Math.sin(i * 3.1) * 0.014);
        e.rotation.set(-Math.PI / 2 + tilt, 0, 0);
        e.rotateY(-Math.PI / 2);
        e.updateMatrix();
        ends.setMatrixAt(i, e.matrix);
        ends.setColorAt(i, new THREE.Color().setHSL(0.045 + Math.sin(i * 5.7) * 0.012, 0.42, 0.62 + Math.sin(i * 11.3) * 0.16));
      }
      ends.castShadow = true;
      ends.receiveShadow = true;
      s.add(ends);
      add(s, new THREE.BoxGeometry(BAY + 0.1, 0.12, 0.03), wood, 0, 3.7, 0.7);
      for (let i = 0; i < 9; i += 1) { const m = add(s, new THREE.BoxGeometry(0.06, 0.08, 0.95), wood, -BAY / 2 + 0.4 + i * 0.83, 3.86, 0.32); m.rotation.x = tilt; }
    }
    const notes = ['STICK NO BILLS', '', 'NO PARKING', '', 'STICK NO BILLS', ''][n];
    if (notes) {
      const m = add(s, new THREE.PlaneGeometry(2.1, 0.3), new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.95, map: label(840, 120, (g, w, h) => { g.clearRect(0, 0, w, h); g.globalAlpha = 0.72; paint(g, notes, w / 2, 88, 84, w - 30, 'plain', { fill: n === 4 ? '#e9e2cd' : '#1c2326', gap: 0.05 }); g.globalAlpha = 1; }) }), -2.0, 2.68, 0.008, false);
      m.rotation.z = -0.012;
    }
    shops.push({ g: s, q, sh, foot, front, open: 0, speed: 0, was: -1, kick: 0 });
  }

  // The street goes on at both ends.
  [[-1, 3], [COUNT, 1]].forEach(([n, k]) => {
    const w = add(scene, slab(BAY, 4.4), walls[k], X(n), 2, -0.02);
    w.receiveShadow = true;
    add(scene, slab(BAY, 3), roof, X(n), 4.5, -0.6).rotation.x = -1.05;
  });

  // Wires.
  for (let k = 0; k < 4; k += 1) {
    const pts = [];
    for (let i = 0; i <= 60; i += 1) { const u = i / 60; const x = from + u * width; const f = ((x + k) / 15 + 100) % 1; pts.push(V(x, 4.55 + k * 0.17 - Math.sin(f * Math.PI) * (0.32 + k * 0.05), 1.15 - k * 0.1)); }
    const m = add(scene, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 300, 0.009, 5), mat('#17181a', 0.8), 0, 0, 0);
    m.frustumCulled = false;
  }
  const spill = [new THREE.PointLight('#f3f4ff', 0, 7, 1.7), new THREE.PointLight('#f3f4ff', 0, 7, 1.7)];
  spill.forEach((l) => scene.add(l));

  // Coconut leaves above the camera. Only their shadow is seen.
  const palms = [];
  const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
  const leaf = (() => {
    const v = [];
    for (let i = 4; i < 62; i += 1) {
      const u = i / 62;
      const x = u * 2.9;
      const y = Math.sin(u * 2) * 0.5 - u * u * 1.5;
      const len = 0.95 * Math.sin(Math.PI * (0.12 + u * 0.84)) ** 0.7;
      for (const k of [-1, 1]) v.push(x, y, 0, x + 0.035, y, 0, x + 0.42 * len, y - len * 0.32, k * len * 0.9);
      v.push(x - 0.05, y, -0.018, x - 0.05, y, 0.018, x + 0.05, y - 0.01, 0.018);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    return g;
  })();
  [[0, -2.3], [2, -1.2], [3, -3.2], [4, 0.4]].forEach(([n, dx], j) => {
    const p = new THREE.Group();
    for (let i = 0; i < 8; i += 1) { const m = add(p, leaf, ghost); m.receiveShadow = false; m.rotation.set(0.2 * Math.sin(i * 3), i * 0.785 + j, 0.25 * Math.sin(i * 5 + j), 'YXZ'); m.userData.r = m.rotation.z; }
    p.userData = { x: X(n) + dx, y: 2.9 };
    scene.add(p);
    palms.push(p);
  });

  // ---- Things in the shops ----
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const models = {};
  const get = (name) => { models[name] = models[name] || gltf.loadAsync(`s/${name}.glb`).then((r) => { r.scene.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return r.scene; }); return models[name]; };
  // Puts a scan on the floor at x, z of a room or, with "out", of the pavement.
  const place = (n, name, x, y, z, turn = 0, size = 1, { out = false, pick, then } = {}) => get(name).then((m) => {
    const holder = new THREE.Group();
    const c = m.clone(true);
    if (pick) c.traverse((o) => { if (o !== c && !pick(o)) o.visible = false; });
    c.updateMatrixWorld(true);
    const b = new THREE.Box3();
    c.traverseVisible((o) => { if (o.isMesh) b.expandByObject(o); });
    c.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    holder.add(c);
    holder.scale.setScalar(size);
    holder.position.set(x, y, z);
    holder.rotation.y = turn;
    (out ? shops[n].g : shops[n].q).add(holder);
    if (then) then(holder, c, b);
    wake(20);
    return holder;
  }).catch((e) => console.warn(name, e));
  const glass = (map, k = 0.92) => new THREE.MeshBasicMaterial({ map, toneMapped: false, color: new THREE.Color(k, k, k) });
  const monitor = (n, x, y, z, w, map, turn = 0) => {
    const g = new THREE.Group();
    const h = w * 0.6;
    add(g, box(w + 0.04, h + 0.04, 0.035, 0.012), plastic, 0, h / 2 + 0.12, 0);
    add(g, new THREE.PlaneGeometry(w, h), glass(map), 0, h / 2 + 0.12, 0.0185, false);
    add(g, box(0.06, 0.16, 0.04, 0.01), plastic, 0, 0.07, -0.03);
    add(g, box(0.26, 0.015, 0.18, 0.006), plastic, 0, 0.008, 0);
    g.position.set(x, y, z);
    g.rotation.y = turn;
    shops[n].q.add(g);
    return g;
  };

  // 0: the maker's own shop, with the bill printer at work.
  const bill = label(400, 900, (g, w, h) => {
    g.fillStyle = '#f7f5ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#1c1c1c';
    const row = (a, b, y, s) => { g.font = `600 ${s}px Hind`; g.fillText(a, 30, y); g.fillText(b, w - 30 - g.measureText(b).width, y); };
    g.textAlign = 'center'; g.font = FONT.block.replace('$', 40); g.fillText(shop.slice(0, 13), w / 2, 80); g.textAlign = 'left';
    ['Website', 'Online store', 'Billing', 'Stock', 'Delivery app', 'Android app', 'Something else'].forEach((t, i) => row(t, 'yes', 170 + i * 56, 34));
    g.fillRect(30, 560, w - 60, 4); g.textAlign = 'center'; g.font = FONT.fat.replace('$', 64); g.fillText('I do it all', w / 2, 650); g.textAlign = 'left';
    for (let x = 50; x < w - 50; x += 6 + Math.floor(rnd() * 9)) g.fillRect(x, 710, 2 + rnd() * 6, 110);
  }, true);
  const printer = new THREE.Group();
  printer.position.set(-0.35, 0.8, -1.02);
  printer.rotation.y = 0.12;
  shops[0].q.add(printer);
  add(printer, box(0.4, 0.2, 0.34, 0.03), plastic, 0, 0.1, 0);
  add(printer, box(0.38, 0.05, 0.22, 0.02), mat('#3a3d41', 0.6), 0, 0.21, 0.05);
  add(printer, box(0.06, 0.025, 0.01, 0.004), mat('#a5301f', 0.5), 0.12, 0.13, 0.17);
  const slip = new THREE.PlaneGeometry(0.27, 0.6, 1, 24);
  const slipMesh = add(printer, slip, new THREE.MeshStandardMaterial({ map: bill, side: THREE.DoubleSide, roughness: 0.9 }), 0, 0.215, -0.08);
  const slipBase = slip.attributes.position.clone();
  const feed = (k) => {
    const p = slip.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const s = slipBase.getY(i) + 0.3 - (1 - k) * 0.6;
      p.setY(i, Math.max(-0.05, s));
      p.setZ(i, s > 0 ? -s * s * 0.32 : 0);
    }
    p.needsUpdate = true;
    slip.computeVertexNormals();
  };

  const extras = [
    () => [
      place(0, 'wooden_table_02', -0.1, 0, -1.05, 0, 1.0), place(0, 'plastic_monobloc_chair_01', 1.12, 0, -1.2, -0.7),
      place(0, 'potted_plant_02', -0.35, 0.0, 0.55, 0.4, 0.85, { out: true }), place(0, 'classic_laptop', 0.25, 0.8, -1.05, -0.2, 0.62),
      place(0, 'exterior_aircon_unit', -3.1, 2.72, 0.24, 0, 0.8, { out: true, pick: (o) => !/rusted/.test(o.name) }),
      place(0, 'utility_box_01', -3.2, 0, 0.35, 0.05, 1, { out: true }),
    ],
    () => [
      place(1, 'painted_wooden_cabinet', -0.2, 0, -1.15, 0, 0.92),
      place(1, 'classic_laptop', -0.28, 1.09, -1.12, 0.06, 1.05, { then: (h, c) => c.traverse((o) => { if (/screen/.test(o.name)) laptop(h, o); }) }),
      place(1, 'rubber_boots', 1.05, 0, -0.55, -0.35, 1.05, { pick: (o) => !/dirty/.test(o.name) }),
      place(1, 'plastic_crate_02', -1.25, 0, -0.6, 0.3), place(1, 'small_lpg_tank', -3.25, 0, 0.45, 1, 1, { out: true }),
      place(1, 'wooden_broom', -0.52, 0, 0.12, 0.1, 0.95, { out: true, then: (h) => { h.rotation.x = -0.07; } }),
    ],
    () => [
      place(2, 'WoodenTable_03', -0.55, 0, -1.05, 0, 1.12), place(2, 'CashRegister_01', -0.72, 0.93, -1.05, 0.22, 0.86), place(2, 'wooden_table_02', 0.85, 0, -1.02, 0, 0.98),
      place(2, 'bananas', 0.3, 0.79, -0.85, 0.6, 1, { pick: (o) => /bunch/.test(o.name) || o.children.length }), place(2, 'plastic_monobloc_chair_01', -0.62, 0.0, 0.62, 0.5, 1, { out: true }),
    ],
    () => [place(3, 'steel_frame_shelves_01', -0.62, 0, -1.3, 0, 0.106), place(3, 'steel_frame_shelves_01', 0.62, 0, -1.3, 0, 0.106), place(3, 'hand_truck', -0.75, 0, 0.35, 0.5, 1, { out: true }), ...stock()],
    () => [place(4, 'cardboard_box_01', -1.1, 0, -1.6, 0.3, 1.2), place(4, 'cardboard_box_01', -0.98, 0.41, -1.62, -0.2, 1.05), place(4, 'cardboard_box_01', -1.2, 0, -1.1, 1.4, 1.1), place(4, 'plastic_crate_02', 1.25, 0, -1.5, 0.1), place(4, 'potted_plant_02', -3.2, 0, 0.5, 2, 0.9, { out: true })],
    () => [
      place(5, 'wooden_ladder', 0.35, 0, 0.72, 0.45, 1.35, { out: true }), place(5, 'oil_tin', 1.2, 0.0, 0.8, 0.4, 1, { out: true }), place(5, 'oil_tin', 1.5, 0, 0.65, 2, 0.8, { out: true }),
      place(5, 'wooden_broom', 3.25, 0, 0.12, 0, 0.95, { out: true, then: (h) => { h.rotation.x = -0.07; } }), place(5, 'cardboard_box_01', 0.9, 0, -1.5, 0.4, 1.2),
      place(5, 'plastic_monobloc_chair_01', -0.6, 0, -1.4, 0.4),
    ],
  ];
  const crates = [];
  function stock() {
    const out = [];
    [0.12, 0.55, 0.985, 1.42, 1.855].forEach((y, r) => [-0.9, -0.36, 0.36, 0.9].forEach((x, c) => {
      const i = r * 4 + c;
      if (i === 6 || i === 13) return;
      out.push(place(3, i % 3 === 1 ? 'plastic_crate_02' : 'cardboard_box_01', x, y, -1.3, Math.sin(i * 9) * 0.12 + (i % 2 ? 1.57 : 0), i % 3 === 1 ? 0.88 : 0.95, { then: (h) => { h.userData = { y, wait: i / 20 }; crates.push(h); } }));
    }));
    return out;
  }
  const screens = ['shop1.webp', 'shop2.webp', 'shop3.webp', 'shop4.webp'].map((u) => tex(u));
  let shopScreen;
  function laptop(holder, screen) {
    const g = new THREE.Group();
    shopScreen = add(g, new THREE.PlaneGeometry(0.435, 0.262), glass(screens[0]), 0, 0, 0, false);
    screen.updateWorldMatrix(true, true);
    holder.updateWorldMatrix(true, true);
    const b = new THREE.Box3().setFromObject(screen).applyMatrix4(holder.matrixWorld.clone().invert());
    g.position.set(0, (b.min.y + b.max.y) / 2 + 0.012, b.max.z + 0.002);
    g.rotation.x = -0.1;
    holder.add(g);
  }
  // Product photographs pegged on a string.
  const string = add(shops[1].q, new THREE.CylinderGeometry(0.004, 0.004, OPEN.w, 5), iron, 0, 2.21, -0.75, false);
  string.rotation.z = Math.PI / 2;
  const prints = ['rainbow-umbrella', 'road-raincoat', 'canvas-backpack', 'field-boots', 'town-umbrella', 'hill-jacket'].map((k, i) => {
    const g = new THREE.Group();
    g.position.set(-1.32 + i * 0.53, 2.21, -0.74);
    add(g, new THREE.PlaneGeometry(0.42, 0.52), mat('#f4f1e8', 0.8, 0, { side: THREE.DoubleSide }), 0, -0.27, 0);
    const t = tex(`../img/${k}.webp`);
    const m = add(g, new THREE.PlaneGeometry(0.38, 0.42), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }), 0, -0.24, 0.002, false);
    m.receiveShadow = true;
    add(g, box(0.02, 0.06, 0.02, 0.004), mat('#b98a4e', 0.8), 0, -0.01, 0.006);
    shops[1].q.add(g);
    return g;
  });
  monitor(2, 0.95, 0.785, -1.05, 0.98, tex('billing.webp'), -0.12);
  const map4 = tex('delivery.webp');
  const wallMap = new THREE.Group();
  add(wallMap, box(1.86, 1.14, 0.03, 0.01), plastic, 0, 0, 0);
  add(wallMap, new THREE.PlaneGeometry(1.8, 1.076), glass(map4), 0, 0, 0.017, false);
  wallMap.position.set(0.25, 1.5, -room.d + 0.06);
  shops[4].q.add(wallMap);

  // ---- Scooter ----
  const scoot = new THREE.Group();
  scene.add(scoot);
  const red = new THREE.MeshPhysicalMaterial({ color: '#b5281e', roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.15 });
  const rubber = mat('#161617', 0.9);
  const flat = (points, depth, m, bevel = 0.05) => {
    const s = new THREE.Shape();
    s.moveTo(...points[0]);
    points.slice(1).forEach((q) => (q.length === 2 ? s.lineTo(...q) : s.quadraticCurveTo(...q)));
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 20 });
    g.translate(0, 0, -depth / 2);
    return add(scoot, g, m);
  };
  const wheels = [-0.72, 0.86].map((x) => {
    const g = new THREE.Group();
    g.position.set(x, 0.27, 0);
    add(g, new THREE.TorusGeometry(0.2, 0.075, 14, 34), rubber);
    add(g, new THREE.CylinderGeometry(0.145, 0.145, 0.1, 26), metal).rotation.x = Math.PI / 2;
    for (let i = 0; i < 5; i += 1) { const h = add(g, new THREE.CylinderGeometry(0.026, 0.026, 0.115, 10), rubber, Math.cos(i * 1.2566) * 0.085, Math.sin(i * 1.2566) * 0.085, 0, false); h.rotation.x = Math.PI / 2; }
    scoot.add(g);
    return g;
  });
  flat([[-1.1, 0.5], [-1.12, 0.86, -0.72, 0.9], [-0.2, 0.86], [-0.1, 0.5, -0.02, 0.34], [-0.3, 0.3], [-0.42, 0.62, -0.72, 0.62], [-1.0, 0.6, -1.02, 0.42]], 0.34, red);
  flat([[-0.12, 0.26], [0.5, 0.26], [0.56, 0.33], [-0.1, 0.34]], 0.36, mat('#2a2a2b', 0.8), 0.02);
  flat([[0.46, 0.3], [0.62, 1.12], [0.7, 1.14], [0.66, 0.6, 0.6, 0.3]], 0.44, red, 0.04);
  flat([[0.56, 0.42], [0.62, 0.62, 0.9, 0.62], [1.18, 0.6, 1.2, 0.36], [1.12, 0.36], [1.06, 0.5, 0.88, 0.5], [0.68, 0.5, 0.64, 0.4]], 0.15, red, 0.03);
  const seat = add(scoot, new THREE.CapsuleGeometry(0.15, 0.55, 8, 20), mat('#1c1b1b', 0.75), -0.5, 0.97, 0);
  seat.rotation.z = Math.PI / 2;
  seat.scale.set(0.55, 1, 1.05);
  add(scoot, new THREE.CylinderGeometry(0.035, 0.035, 0.42, 14), metal, 0.64, 1.24, 0).rotation.z = 0.12;
  const bar = add(scoot, new THREE.CylinderGeometry(0.03, 0.03, 0.72, 14), rubber, 0.6, 1.42, 0);
  bar.rotation.x = Math.PI / 2;
  add(scoot, box(0.2, 0.2, 0.3, 0.07), red, 0.68, 1.4, 0);
  add(scoot, new THREE.SphereGeometry(0.085, 20, 14), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffedc2', emissiveIntensity: 1.6 }), 0.76, 1.4, 0, false).scale.x = 0.5;
  for (const z of [-0.26, 0.26]) { const s = add(scoot, new THREE.CylinderGeometry(0.012, 0.012, 0.24, 8), metal, 0.62, 1.55, z); s.rotation.x = z; const m = add(scoot, new THREE.CylinderGeometry(0.075, 0.075, 0.02, 20), metal, 0.62, 1.68, z * 1.16); m.rotation.z = Math.PI / 2; }
  add(scoot, box(0.72, 0.68, 0.7, 0.05), mat('#f4f2ec', 0.55), -0.98, 1.37, 0);
  const sideMat = new THREE.MeshStandardMaterial({ roughness: 0.55, map: label(256, 230, (g, w, h) => { g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, w, h); g.fillStyle = '#b5281e'; g.fillRect(0, h - 56, w, 34); g.textBaseline = 'middle'; g.fillStyle = '#1b1b1d'; const words = shop.split(' '); const rows = words.length > 1 ? [words[0], words.slice(1).join(' ')] : [shop]; rows.forEach((r, i) => { paint(g, r, w / 2, rows.length > 1 ? 78 + i * 64 : 110, 60, w - 34, 'block', { fill: '#1b1b1d' }); }); }, true) });
  for (const z of [1, -1]) { const m = add(scoot, new THREE.PlaneGeometry(0.6, 0.54), sideMat, -0.98, 1.37, z * 0.353, false); if (z < 0) m.rotation.y = Math.PI; }
  scoot.scale.setScalar(0.92);


  // ---- Camera ----
  const sections = [...document.querySelectorAll('[data-stop]')];
  const papers = sections.map((s) => s.querySelector('.bill'));
  let seen = 0;
  let lastScoot = 0;
  let shown = 0;
  let night = -1;
  const eye = V(0, 0, 0);
  const at = V(0, 0, 0);
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  addEventListener('pointermove', (e) => { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; wake(40); });
  addEventListener('scroll', () => wake(40), { passive: true });
  // A push on the shutter makes it jump and rattle.
  canvasEl.addEventListener('click', () => { const s = shops[clamp(Math.round(seen), 0, COUNT - 1)]; s.kick = s.open > 1.2 ? -3.4 : 3.4; wake(120); });

  function where() {
    const m = innerHeight / 2;
    let i = 0;
    sections.forEach((s, j) => { const r = s.getBoundingClientRect(); if (r.top + r.height / 2 <= m) i = j; });
    const a = sections[i].getBoundingClientRect();
    const b = sections[i + 1] && sections[i + 1].getBoundingClientRect();
    const ca = a.top + a.height / 2;
    if (!b) return i + clamp((m - ca) / a.height, 0, 0.5);
    return i + clamp((m - ca) / (b.top + b.height / 2 - ca));
  }
  let dist = 8;
  function size() {
    const w = canvasEl.clientWidth;
    const h = canvasEl.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small() ? 1.75 : 1.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const t = Math.tan(camera.fov * Math.PI / 360);
    dist = small() ? 3.75 / 2 / t / camera.aspect : Math.max(4.2 / 2 / t, 7.1 / 2 / t / camera.aspect);
    camera.clearViewOffset();
    if (small()) camera.setViewOffset(w, h, 0, h * 0.2, w, h);
    camera.updateProjectionMatrix();
    wake(20);
  }
  addEventListener('resize', size);
  size();

  // Lays the paper of each section on the wall, in the same perspective as the scene.
  const PXM = 200;
  const view = new THREE.Matrix4();
  const work = new THREE.Matrix4();
  const page = new THREE.Matrix4();
  function paste(w) {
    const cw = canvasEl.clientWidth;
    const ch = canvasEl.clientHeight;
    const top = canvasEl.getBoundingClientRect().top;
    view.set(cw / 2, 0, 0, cw / 2, 0, -ch / 2, 0, ch / 2 + top, 0, 0, 1, 0, 0, 0, 0, 1);
    view.multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    papers.forEach((e, n) => {
      const far = Math.abs(w - n);
      if (small()) {
        const o = clamp(1.9 - far * 4);
        e.style.transform = `translateY(${(1 - o) * 60}%) rotate(${(n % 2 ? 1 : -1) * 0.5}deg)`;
        e.style.opacity = o > 0 ? 1 : 0;
        e.style.visibility = o > 0 ? 'visible' : 'hidden';
        return;
      }
      e.style.opacity = 1;
      e.style.visibility = far < 0.86 ? 'visible' : 'hidden';
      if (far >= 0.86) return;
      const ew = e.offsetWidth;
      const eh = e.offsetHeight;
      work.makeRotationZ([-0.012, 0.014, -0.02, 0.01, -0.013, 0.016][n]);
      work.setPosition(X(n) - 2.05 + (n ? 0 : 0.02), 1.5, shops[n].g.position.z + 0.012);
      page.set(1 / PXM, 0, 0, -ew / 2 / PXM, 0, -1 / PXM, 0, eh / 2 / PXM, 0, 0, 1, 0, 0, 0, 0, 1);
      const m = view.clone().multiply(work).multiply(page).elements;
      for (const k of [2, 6, 10, 14]) m[k] = k === 10 ? 1 : 0;
      e.style.transform = `matrix3d(${m.map((v) => v / m[15]).map((v) => v.toFixed(7)).join(',')})`;
    });
  }

  let last = 0;
  let born = 0;
  const swayOn = !still && !small();
  function draw(ms) {
    requestAnimationFrame(draw);
    frame(ms / 1000);
  }
  function frame(now, force) {
    const dt = Math.min(0.05, now - last || 0.016);
    last = now;
    if (!force && (canvasEl.getBoundingClientRect().bottom < 0 || document.hidden)) return;
    const w = where();
    const go = still || force ? 1 : 1 - Math.exp(-dt * 6);
    seen += (w - seen) * go;
    if (Math.abs(w - seen) > 0.0008) wake(12);
    let busy = false;
    const intro = still || force ? 1 : clamp((now - born - 0.2) / 1.3);
    if (intro < 1) wake(20);

    shops.forEach((s, n) => {
      const goal = OPEN.h * [0.985, 0.985, 0.985, 0.985, 0.985, 0.62][n] * ease(clamp((seen - n + (n ? 0.2 : -0.03)) / 0.24)) * (1 - ease(clamp((seen - n - 0.55) / 0.25)));
      if (force) { s.open = goal; s.speed = 0; } else {
        s.speed += ((goal - s.open) * 90 - s.speed * 13) * dt + s.kick;
        s.kick = 0;
        s.open += s.speed * dt;
        if (s.open < 0) { s.open = 0; s.speed *= -0.32; }
        if (s.open > OPEN.h) { s.open = OPEN.h; s.speed *= -0.3; }
      }
      const move = Math.abs(s.speed);
      if (move > 0.02) busy = true;
      if (Math.abs(s.open - s.was) > 0.0005 || move > 0.02) {
        s.sh.pose(s.open, still ? 0 : clamp(move * 0.3), now);
        s.foot.position.y = s.open;
        s.foot.rotation.z = still ? 0 : Math.sin(now * 47) * clamp(move * 0.3) * 0.004;
        s.was = s.open;
      }
      s.g.visible = Math.abs(X(n) - at.x) < BAY * 2.4;
    });
    if (busy) wake(4);
    if (swayOn) wake(1);
    if (dirty <= 0) return;
    dirty -= 1;

    // Walk: rest at each shop, look ahead on the way.
    const j = Math.min(COUNT - 2, Math.floor(seen));
    const part = clamp(seen - j);
    const q = ease(clamp((part - 0.26) / 0.48));
    const lead = ease(clamp((part - 0.22) / 0.42));
    const m = small();
    const dx = m ? OPEN.x : 0.12;
    const swing = Math.sin(q * Math.PI);
    const near = shops[clamp(Math.round(seen), 0, COUNT - 1)].open / OPEN.h;
    eye.set(mix(X(j), X(j + 1), q) + dx - 0.25, mix(1.62, 1.5, swing), dist * mix(1, 0.94, near * (1 - swing)) + swing * 0.7);
    at.set(mix(X(j), X(j + 1), lead) + dx, m ? 1.75 : 1.79, 0);
    if (!still) { eye.z -= (1 - ease(intro)) * 1.6; eye.x += (1 - ease(intro)) * 0.8; }
    const f = Math.min(1, dt * 4);
    mouse.sx += (mouse.x - mouse.sx) * f;
    mouse.sy += (mouse.y - mouse.sy) * f;
    camera.position.set(eye.x + mouse.sx * 0.9, eye.y - mouse.sy * 0.35, eye.z);
    camera.lookAt(at);
    camera.updateMatrixWorld();

    // The day goes by along the street.
    const day = clamp(seen / 4.7);
    const e = day ** 1.5;
    const dir = V(mix(-0.5, 0.75, day), mix(0.92, 0.4, day), 0.85).normalize();
    sun.target.position.set(at.x, 1.6, 0);
    sun.position.copy(sun.target.position).addScaledVector(dir, 20);
    sun.intensity = mix(5.2, 2.1, e);
    sun.color.setRGB(1, mix(0.89, 0.66, e), mix(0.72, 0.42, e));
    scene.environmentIntensity = mix(1.05, 0.72, e);
    scene.environmentRotation.y = 0.6;
    renderer.toneMappingExposure = mix(0.95, 1.12, e);
    if (Math.abs(night - e) > 0.004) { night = e; sky.material.color.setRGB(mix(1, 0.42, e), mix(1, 0.36, e), mix(1, 0.5, e)); papers.forEach((p) => p.style.setProperty('--dim', mix(0.985, 0.8, e).toFixed(3))); }
    palms.forEach((p, i) => {
      p.visible = Math.abs(p.userData.x - at.x) < 8;
      p.position.set(p.userData.x, p.userData.y, 0).addScaledVector(dir, 7.5);
      if (swayOn) p.children.forEach((c, k) => { c.rotation.z = c.userData.r + Math.sin(now * 0.9 + k * 1.3 + i) * 0.035 + Math.sin(now * 2.3 + k) * 0.012; });
    });

    // Tube lights stutter on when a shutter opens.
    const c = clamp(Math.floor(seen + 0.5), 0, COUNT - 1);
    [c, clamp(c + (seen > c ? 1 : -1), 0, COUNT - 1)].forEach((n, i) => {
      const k = clamp((shops[n].open / OPEN.h - 0.25) / 0.35);
      const on = k <= 0 ? 0 : k < 1 && !still ? (Math.sin(k * 40) > 0.1 ? 0.8 : 0.12) : 1;
      tubeMat[n].emissiveIntensity = on * 3;
      spill[i].intensity = i && n === c ? 0 : on * mix(7, 9, e);
      spill[i].position.set(X(n) + OPEN.x, 2.15, -1.35);
    });
    feed(ease(clamp((shops[0].open / OPEN.h - 0.3) / 0.65)));
    const pick = Math.floor(clamp((seen - 0.86) / 0.4, 0, 0.999) * 4);
    if (shopScreen && pick !== shown) { shown = pick; shopScreen.material.map = screens[pick]; }
    prints.forEach((p, i) => { p.rotation.x = Math.sin(now * 1.4 + i) * 0.03 + clamp(shops[1].speed * 0.12, -0.5, 0.5); });
    crates.forEach((g) => {
      const t = clamp((seen - 2.8 - g.userData.wait * 0.13) / 0.08);
      g.position.y = g.userData.y + (1 - t) ** 2 * 0.5;
      g.visible = t > 0;
    });
    // The scooter comes out of the shop and turns along the pavement.
    const r = ease(clamp((seen - 3.98) / 0.26));
    const z = mix(-1.35, 0.72, clamp(r * 1.25));
    const turn = mix(-Math.PI / 2, 0.12, ease(clamp((r - 0.3) / 0.7)));
    scoot.position.set(X(4) + OPEN.x + mix(0.35, 0.15, r), mix(0.1, 0.02, clamp((r - 0.45) * 4)), shops[4].g.position.z + z);
    scoot.rotation.y = turn;
    scoot.rotation.x = Math.sin(r * Math.PI) * 0.1;
    scoot.visible = seen > 3 && seen < 5.2;
    wheels.forEach((g) => { g.rotation.z -= (r - lastScoot) * 9; });
    lastScoot = r;

    paste(w);
    renderer.render(scene, camera);
  }

  const input = document.querySelector('#shopName');
  let wipe = 0;
  const rename = () => {
    shop = (input.value.trim() || 'Your shop').toUpperCase().slice(0, 24);
    clearTimeout(wipe);
    wipe = setTimeout(() => { labels.filter((l) => l.named).forEach((l) => l.run()); wake(30); }, 120);
    document.querySelectorAll('[data-name]').forEach((e) => { e.textContent = input.value.trim() || 'my business'; });
  };
  input.addEventListener('input', rename);
  const fonts = ['40px Shrikhand', '40px "Bowlby One"', '700 40px "Oleo Script"', '700 40px "Baloo Chettan 2"', '600 40px Hind'].map((f) => document.fonts.load(f)).concat(document.fonts.load('700 40px "Baloo ML"', 'ജി'));
  root.classList.add('live');
  Promise.allSettled(fonts).then(() => {
    rename();
    labels.forEach((l) => l.run());
    renderer.compile(scene, camera);
    born = performance.now() / 1000;
    root.classList.add('ready');
    if (new URLSearchParams(location.search).has('step')) window.frame = (t) => { wake(5); frame(t, true); }; else requestAnimationFrame(draw);
    // The first shop loads first, then the rest one after the other.
    window.loaded = extras.reduce((p, f) => p.then(() => Promise.all(f())), Promise.resolve()).then(() => { root.dataset.loaded = '1'; });
  });
}

try {
  start();
} catch (error) {
  console.warn(error);
  root.classList.add('flat');
}
