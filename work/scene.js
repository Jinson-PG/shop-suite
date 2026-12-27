// The services page scene: a receipt leaves the printer and becomes the road
// that joins four small models. Scrolling feeds the paper.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);
const canvasEl = document.querySelector('#scene');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = () => innerWidth < 821;
let shop = 'YOUR BUSINESS';

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  const scene = new THREE.Scene();
  const back = new THREE.Color('#8fbdd6');
  scene.background = back;
  scene.fog = new THREE.Fog(back, 22, 48);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 90);
  const sun = new THREE.DirectionalLight('#fff3df', 2.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 12, bottom: -8, near: 1, far: 50 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 5;
  scene.add(sun, sun.target);

  const loader = new THREE.TextureLoader();
  const tex = (url) => {
    const t = loader.load(url, () => { dirty = 4; });
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const mat = (color, roughness = 0.6, metalness = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
  const plastic = mat('#24262a', 0.42);
  const plastic2 = mat('#35383d', 0.55);
  const metal = mat('#b9bdc0', 0.3, 0.9);
  const board = mat('#b98a5b', 0.9);
  const add = (parent, geo, material, x = 0, y = 0, z = 0, shadow = true) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const box = (w, h, d, r = 0.08) => new RoundedBoxGeometry(w, h, d, 4, r);

  add(scene, new THREE.PlaneGeometry(200, 120), mat(back, 0.95), 25, 0, 0, false).rotation.x = -Math.PI / 2;

  // Pictures drawn by hand so that the visitor's shop name can appear on them.
  const labels = [];
  function label(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const run = () => { draw(c.getContext('2d'), w, h); t.needsUpdate = true; };
    labels.push(run);
    return t;
  }
  function fitText(g, text, max, size, font) {
    g.font = font.replace('$', size);
    const wide = g.measureText(text).width;
    const s = wide > max ? size * max / wide : size;
    g.font = font.replace('$', s);
    return s;
  }

  // ---- The paper ----
  const pts = [
    [0, 1.55, 0], [0, 3.1, -0.03], [0, 4.6, 0.12], [0.1, 5.35, 0.9], [0.4, 4.6, 2.0], [0.9, 2.2, 2.7], [1.9, 0.35, 3.2], [3.4, 0.03, 3.3],
    [6.5, 0.02, 2.7], [10, 0.02, 2.9], [13.5, 0.02, 1.9], [16.5, 0.02, 2.7], [20, 0.02, 3.0], [23.5, 0.02, 2.0], [27, 0.02, 2.7], [31, 0.02, 2.9], [35, 0.02, 2.3], [38, 0.02, 2.2], [40, 0.02, 2.2],
  ].map((p) => V(...p));
  const R = 2.5;
  for (let i = 0; i <= 12; i += 1) {
    const a = -Math.PI / 2 + (i / 12) * Math.PI * 2;
    pts.push(V(42 + Math.cos(a) * R, R + 0.02 + Math.sin(a) * R, 2.2 - (i / 12) * 2.1));
  }
  [[44.5, 0.02, 0.1], [47.5, 0.02, 0.5], [51, 0.02, 1.4], [55, 0.02, 1.8], [59, 0.02, 1.7]].forEach((p) => pts.push(V(...p)));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  curve.arcLengthDivisions = 3000;
  const LEN = curve.getLength();
  const STEP = 0.06;
  const N = Math.floor(LEN / STEP);
  const W = 1.5;
  const frames = [];
  for (let i = 0; i <= N; i += 1) {
    const u = i / N;
    const p = curve.getPointAt(u);
    p.y = Math.max(0.02, p.y);
    const t = curve.getTangentAt(u);
    const looping = p.x > 39 && p.x < 45 && p.z < 2.21 && u > 0.5;
    const head = looping ? V(1, 0, 0) : V(t.x, 0, t.z);
    if (i < 90) head.set(t.x * 0.2, 0, Math.max(0.4, Math.abs(t.z)));
    head.normalize();
    const side = head.cross(V(0, 1, 0));
    side.addScaledVector(t, -side.dot(t)).normalize();
    frames.push({ p, t, side, n: V(0, 0, 0).crossVectors(side, t).normalize() });
  }
  // Even out the sideways direction where the paper falls to the counter.
  for (let pass = 0; pass < 60; pass += 1) {
    for (let i = 1; i < N; i += 1) {
      const f = frames[i];
      f.side.multiplyScalar(2).add(frames[i - 1].side).add(frames[i + 1].side);
      f.side.addScaledVector(f.t, -f.side.dot(f.t)).normalize();
      f.n.crossVectors(f.side, f.t).normalize();
    }
  }
  const pos = new Float32Array((N + 1) * 6);
  const nor = new Float32Array((N + 1) * 6);
  const uv = new Float32Array((N + 1) * 4);
  const idx = [];
  frames.forEach((f, i) => {
    [-1, 1].forEach((s, k) => {
      f.p.clone().addScaledVector(f.side, s * W / 2).toArray(pos, i * 6 + k * 3);
      f.n.toArray(nor, i * 6 + k * 3);
      uv.set([(s + 1) / 2, i * LEN / N], i * 4 + k * 2);
    });
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  });
  const paperGeo = new THREE.BufferGeometry();
  paperGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  paperGeo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  paperGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  paperGeo.setIndex(idx);

  const MONO = '$px "Fragment Mono", "Courier New", monospace';
  const HEAD = 9; // Length of the first print, in scene units.
  const PX = 512 / W;
  const print = (g, w, h, rows, y0) => {
    g.fillStyle = '#fbfbf8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b1b1d';
    let y = y0;
    for (const r of rows) {
      const [a, b = '', size = 27, gap = 1.5] = r;
      if (a === '-') { g.fillRect(34, y, w - 68, 2.5); y += 34; continue; }
      if (a === '|') {
        let x = 60;
        while (x < w - 60) { const k = [3, 5, 8, 3, 11][Math.floor(Math.abs(Math.sin(x * 12.9)) * 5)]; g.fillRect(x, y, k, 105); x += k + [4, 7, 5][Math.floor(Math.abs(Math.sin(x * 7.7)) * 3)]; }
        y += 160;
        continue;
      }
      y += size;
      if (b === 'c') {
        fitText(g, a, w - 70, size, MONO);
        g.fillText(a, (w - g.measureText(a).width) / 2, y);
      } else {
        g.font = MONO.replace('$', size);
        g.fillText(a, 36, y);
        g.fillText(b, w - 36 - g.measureText(b).width, y);
      }
      y += size * (gap - 1);
    }
  };
  const first = label(512, Math.round(HEAD * PX), (g, w, h) => {
    print(g, w, h, [
      [shop, 'c', 62, 1.7], ['software by Jinson George', 'c', 27, 2.1], ['-'],
      ['Website', 'yes'], ['Online store', 'yes'], ['Billing and stock', 'yes'], ['Delivery app', 'yes'], ['Android app', 'yes'], ['Something else', 'yes', 27, 2.1], ['-'],
      ['I DO IT ALL', 'c', 50, 2.1], ['-'],
      ['Kerala, India', 'c'], ['Works with any country', 'c', 27, 2.4], ['|'], ['THANK YOU', 'c', 40, 3],
      ['Plan, design, build', ''], ['Test, put online', ''], ['Fixed price in writing', ''], ['You own the code', '', 27, 3], ['-'],
    ], 66);
    // Torn edge.
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#cfcfca';
    for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 8, 7); g.lineTo(x + 16, 0); g.fill(); }
  });
  const LOOPLEN = 4.5;
  const again = label(512, Math.round(LOOPLEN * PX), (g, w, h) => {
    print(g, w, h, [['Milk 500 ml', '4.25'], ['Tomatoes 1.5 kg', '8.25'], ['Coffee beans', '34.50'], ['Apples 1.25 kg', '9.94'], ['Bread rolls', '3.00'], ['Lemons 0.5 kg', '4.25', 27, 2], ['-'], ['TOTAL', '64.19', 44, 1.9], ['Cash', '100.00'], ['Change', '35.81', 27, 2.4], ['-'], ['Black tea', '13.75'], ['Red onions 2 kg', '6.50'], ['Pasta 500 g', '7.50'], ['Oranges 1 kg', '6.95'], ['Carrots 1 kg', '4.50'], ['Cookies', '11.50'], ['Aged cheese', '21.50', 27, 2], ['-'], ['TOTAL', '72.20', 44, 1.9], ['Card', '72.20']], 20);
  });
  again.wrapT = THREE.RepeatWrapping;
  const paperUniforms = { tip: { value: 3 }, again: { value: again } };
  const paperMat = new THREE.MeshStandardMaterial({ map: first, roughness: 0.82, side: THREE.DoubleSide });
  paperMat.onBeforeCompile = (s) => {
    s.uniforms.tip = paperUniforms.tip;
    s.uniforms.again = paperUniforms.again;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float tip;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float dd = tip - uv.y; float lift = pow(clamp(1. - dd / 1.5, 0., 1.), 2.);
        transformed += normal * lift * .42 * smoothstep(8., 12., tip);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float tip; uniform sampler2D again;')
      .replace('#include <map_fragment>', `
        float d = tip - vMapUv.y; float across = gl_FrontFacing ? vMapUv.x : 1. - vMapUv.x;
        vec4 ink = d < ${HEAD.toFixed(1)} ? texture2D(map, vec2(across, 1. - d / ${HEAD.toFixed(1)})) : texture2D(again, vec2(across, 1. - (d - ${HEAD.toFixed(1)}) / ${LOOPLEN.toFixed(1)}));
        diffuseColor *= ink;`);
  };
  const paper = add(scene, paperGeo, paperMat);
  paper.frustumCulled = false;
  const frameAt = (s) => {
    const f = clamp(s / LEN) * N;
    const i = Math.min(N - 1, Math.floor(f));
    const k = f - i;
    const a = frames[i];
    const b = frames[i + 1];
    return { p: a.p.clone().lerp(b.p, k), t: a.t.clone().lerp(b.t, k).normalize(), n: a.n.clone().lerp(b.n, k).normalize(), side: a.side.clone().lerp(b.side, k).normalize() };
  };
  const lengthAtX = (x) => { const i = frames.findIndex((f, j) => j > 120 && f.p.x >= x); return (i < 0 ? N : i) * LEN / N; };

  // ---- Printer ----
  const printer = new THREE.Group();
  scene.add(printer);
  add(printer, box(2.5, 1.35, 2.5, 0.2), plastic, 0, 0.7, 0);
  const lid = add(printer, box(2.36, 0.22, 1.5, 0.09), plastic2, 0, 1.42, 0.42);
  lid.rotation.x = 0.1;
  add(printer, box(2.36, 0.26, 0.7, 0.09), plastic2, 0, 1.4, -0.72);
  add(printer, new THREE.BoxGeometry(1.7, 0.05, 0.1), metal, 0, 1.55, -0.24);
  const teeth = new THREE.InstancedMesh(new THREE.ConeGeometry(0.028, 0.07, 4), metal, 40);
  for (let i = 0; i < 40; i += 1) teeth.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-0.82 + i * 0.042, 1.6, -0.24));
  printer.add(teeth);
  const led = add(printer, new THREE.CylinderGeometry(0.05, 0.05, 0.03, 20), new THREE.MeshStandardMaterial({ color: '#0d3', emissive: '#2bff5a', emissiveIntensity: 2 }), 0.95, 0.95, 1.26, false);
  led.rotation.x = Math.PI / 2;
  add(printer, box(0.34, 0.16, 0.06, 0.03), mat('#c33b2c', 0.5), 0.55, 0.95, 1.25);
  add(printer, new THREE.PlaneGeometry(0.95, 0.19), new THREE.MeshStandardMaterial({ map: label(512, 100, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#e8e8e8'; g.font = 'bold 74px Overpass, Arial'; g.fillText('JG 80', 8, 74); }), transparent: true, roughness: 0.5 }), -0.6, 0.95, 1.256, false);

  // ---- Laptop with the store ----
  const lap = new THREE.Group();
  lap.position.set(9.2, 0, -0.6);
  lap.rotation.y = -0.1;
  scene.add(lap);
  const silver = mat('#c9ccce', 0.34, 0.75);
  add(lap, box(5, 0.16, 3.3, 0.07), silver, 0, 0.09, 0);
  const keys = new THREE.InstancedMesh(box(0.27, 0.05, 0.25, 0.02), mat('#1e2022', 0.7), 5 * 14);
  for (let i = 0; i < 70; i += 1) keys.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-2.05 + (i % 14) * 0.315, 0.185, -1.05 + Math.floor(i / 14) * 0.3));
  lap.add(keys);
  add(lap, box(1.6, 0.02, 0.95, 0.01), mat('#b4b7b9', 0.3, 0.6), 0, 0.175, 0.95);
  const lidG = new THREE.Group();
  lidG.position.set(0, 0.15, -1.6);
  lap.add(lidG);
  add(lidG, box(5, 3.2, 0.12, 0.06), silver, 0, 1.6, 0);
  add(lidG, box(4.86, 3.06, 0.02, 0.01), mat('#0c0c0d', 0.25), 0, 1.6, 0.06);
  const screens = ['shop1.webp', 'shop2.webp', 'shop3.webp', 'shop4.webp'].map(tex);
  const glass = (map) => new THREE.MeshBasicMaterial({ map, toneMapped: false });
  const shopScreen = add(lidG, new THREE.PlaneGeometry(4.62, 2.76), glass(screens[0]), 0, 1.6, 0.078, false);

  // ---- Till ----
  const till = new THREE.Group();
  till.position.set(20.4, 0, -0.5);
  till.rotation.y = -0.16;
  scene.add(till);
  add(till, box(4.4, 0.95, 3.4, 0.08), mat('#3a3c3f', 0.6, 0.2), 0, 0.5, -0.1);
  const drawer = new THREE.Group();
  till.add(drawer);
  add(drawer, box(4.1, 0.6, 0.12, 0.04), mat('#2b2d2f', 0.5, 0.3), 0, 0.48, 1.62);
  add(drawer, new THREE.CylinderGeometry(0.09, 0.09, 0.05, 24), metal, 0, 0.55, 1.7).rotation.x = Math.PI / 2;
  add(drawer, new THREE.BoxGeometry(3.9, 0.06, 2.6), mat('#1a1b1c', 0.8), 0, 0.25, 0.3);
  ['#7ea58f', '#c98f86', '#8fa6c4', '#cdb27a', '#a99ac0'].forEach((col, i) => {
    for (let k = 0; k < 6; k += 1) add(drawer, new THREE.BoxGeometry(0.6, 0.018, 1.25), mat(col, 0.9), -1.52 + i * 0.76 + Math.sin(k * 5) * 0.02, 0.32 + k * 0.024, 0.7 + Math.cos(k * 3) * 0.03);
  });
  add(till, box(0.8, 0.9, 0.35, 0.1), plastic, 0, 1.4, -0.5);
  add(till, box(1.7, 0.12, 1.2, 0.05), plastic, 0, 1.03, -0.4);
  const head = new THREE.Group();
  head.position.set(0, 2.85, -0.2);
  head.rotation.x = -0.24;
  till.add(head);
  add(head, box(4.7, 2.95, 0.3, 0.12), plastic, 0, 0, 0);
  add(head, new THREE.PlaneGeometry(4.36, 2.61), glass(tex('billing.webp')), 0, 0, 0.156, false);
  const gun = new THREE.Group();
  gun.position.set(3.35, 0.95, 0.9);
  scene.add(gun);
  till.add(gun);
  add(gun, box(0.42, 1.25, 0.42, 0.14), mat('#e2e2de', 0.5), 0, -0.35, 0).rotation.x = 0.25;
  add(gun, box(0.62, 0.45, 1.15, 0.17), mat('#e2e2de', 0.5), 0, 0.35, 0.3);
  add(gun, box(0.5, 0.26, 0.05, 0.02), mat('#5a0d0d', 0.2), 0, 0.35, 0.87);

  // ---- Shelf ----
  const shelf = new THREE.Group();
  shelf.position.set(31.6, 0, -1.2);
  shelf.rotation.y = -0.08;
  scene.add(shelf);
  const rack = mat('#5b6468', 0.45, 0.6);
  for (const x of [-3, 3]) for (const z of [-0.75, 0.75]) add(shelf, new THREE.BoxGeometry(0.12, 5.2, 0.12), rack, x, 2.6, z);
  const goods = ['apples', 'coffee', 'tomatoes', 'pasta', 'lemons', 'milk', 'cookies', 'oranges', 'tea', 'peppers', 'cheese', 'bananas'];
  const crates = [];
  [0.35, 1.95, 3.55].forEach((y, r) => {
    add(shelf, new THREE.BoxGeometry(6.1, 0.09, 1.65), rack, 0, y, 0);
    for (let c = 0; c < 4; c += 1) {
      const g = new THREE.Group();
      const h = 0.95 + ((r * 4 + c) % 3) * 0.12;
      add(g, box(1.22, h, 1.2, 0.02), board, 0, h / 2, 0);
      add(g, new THREE.BoxGeometry(0.2, 0.005, 1.21), mat('#d9c39b', 0.6), 0, h + 0.002, 0, false);
      add(g, new THREE.PlaneGeometry(0.86, 0.7), new THREE.MeshStandardMaterial({ map: tex(`../assets/img/${goods[r * 4 + c]}.webp`), roughness: 0.7 }), 0, h * 0.5, 0.606, false);
      g.position.set(-2.2 + c * 1.46, y + 0.05, 0);
      g.rotation.y = Math.sin(r * 7 + c * 3) * 0.07;
      g.userData = { y: y + 0.05, wait: (c + r * 4) / 12 };
      shelf.add(g);
      crates.push(g);
    }
  });
  add(shelf, box(6.3, 0.95, 0.12, 0.03), new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.5, map: label(1024, 156, (g, w, h) => { g.fillStyle = '#b5281e'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textBaseline = 'middle'; fitText(g, shop, w - 90, 104, '900 $px Overpass, Arial'); g.fillText(shop, (w - g.measureText(shop).width) / 2, h / 2 + 8); }) }), 0, 5.55, 0.72);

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
  const side = new THREE.MeshStandardMaterial({ roughness: 0.55, map: label(256, 230, (g, w, h) => { g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, w, h); g.fillStyle = '#b5281e'; g.fillRect(0, h - 56, w, 34); g.textBaseline = 'middle'; g.fillStyle = '#1b1b1d'; const words = shop.split(' '); const rows = words.length > 1 ? [words[0], words.slice(1).join(' ')] : [shop]; rows.forEach((r, i) => { fitText(g, r, w - 34, 62, '900 $px Overpass, Arial'); g.fillText(r, (w - g.measureText(r).width) / 2, rows.length > 1 ? 56 + i * 66 : 92); }); }) });
  for (const z of [1, -1]) { const m = add(scoot, new THREE.PlaneGeometry(0.6, 0.54), side, -0.98, 1.37, z * 0.353, false); if (z < 0) m.rotation.y = Math.PI; }
  scoot.scale.setScalar(1.22);

  // ---- Camera ----
  // x is where the paper has reached; the rest is where to look from.
  const stops = [
    { len: 3.55, eye: V(-1.0, 3.6, 11.4), at: V(-2.25, 2.55, 0), eyeM: V(0.9, 6.2, 22), atM: V(0.1, 6.75, 0) },
    { x: 13, eye: V(6.6, 4.4, 12.2), at: V(6.6, 1.5, 0), eyeM: V(8.4, 6.4, 17.5), atM: V(9.2, 3.7, 0) },
    { x: 24, eye: V(17.4, 4.6, 12.2), at: V(17.7, 1.8, 0), eyeM: V(19.8, 6.6, 18.5), atM: V(20.6, 4.5, 0) },
    { x: 35.5, eye: V(28.4, 4.6, 14.2), at: V(28.8, 2.95, 0), eyeM: V(31, 6.6, 22.5), atM: V(31.7, 5.2, 0) },
    { x: 44.6, eye: V(38.2, 3.6, 13.6), at: V(39.6, 2.5, 0), eyeM: V(41.5, 5.8, 20.5), atM: V(42.1, 4.7, 0) },
    { x: 58.5, eye: V(52.6, 3.3, 11), at: V(53.9, 1.25, 0.5), eyeM: V(55, 5.4, 15.5), atM: V(55.7, 3.3, 0.6) },
  ].map((s) => ({ ...s, len: s.len || lengthAtX(s.x) }));

  const sections = [...document.querySelectorAll('[data-stop]')];
  let tip = 0;
  let goal = 0;
  let seen = 0;
  const eye = V(0, 0, 0);
  const at = V(0, 0, 0);
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  let dirty = 4;
  addEventListener('pointermove', (e) => { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; dirty = 40; });
  addEventListener('scroll', () => { dirty = 40; }, { passive: true });

  function where() { // 0 at the first section, 1 at the second, and so on.
    const mid = innerHeight / 2;
    let i = 0;
    sections.forEach((s, j) => { const r = s.getBoundingClientRect(); if (r.top + r.height / 2 <= mid) i = j; });
    const a = sections[i].getBoundingClientRect();
    const b = sections[i + 1] && sections[i + 1].getBoundingClientRect();
    if (!b) return i;
    const ca = a.top + a.height / 2;
    const cb = b.top + b.height / 2;
    return i + clamp((mid - ca) / (cb - ca));
  }
  function size() {
    const w = canvasEl.clientWidth;
    const h = canvasEl.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small() ? 1.6 : 1.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = small() ? 34 : clamp(32 * (1.72 / camera.aspect), 30, 44);
    camera.updateProjectionMatrix();
    dirty = 10;
  }
  addEventListener('resize', size);
  size();

  const lengthTorn = lengthAtX(2.6);
  // Models pop up when the paper gets near and fold away behind it.
  const pop = (g, n) => {
    const come = clamp((seen - n + 0.78) / 0.3);
    const go = clamp((seen - n - 0.45) / 0.25);
    const over = come < 1 ? 1 + 2.4 * (come - 1) ** 3 + 1.4 * (come - 1) ** 2 : 1;
    const v = (n === 0 ? 1 : Math.max(0, over)) * (1 - ease(go));
    g.scale.setScalar(Math.max(0.001, v));
    g.visible = v > 0.002;
  };
  const texts = sections.map((s) => s.firstElementChild);
  const scootHome = lengthAtX(36.6);
  let last = 0;
  let lastScoot = scootHome;
  let shown = 0;
  function draw(ms) {
    requestAnimationFrame(draw);
    const now = ms / 1000;
    const dt = Math.min(0.05, now - last || 0.016);
    last = now;
    if (canvasEl.getBoundingClientRect().bottom < 0 || document.hidden) return;
    const w = where();
    const i = Math.min(stops.length - 2, Math.floor(w));
    const k = w - i;
    const hold = ease(clamp((k - 0.12) / 0.76)); // Rest a little at each stop.
    goal = stops[i].len + (stops[i + 1].len - stops[i].len) * hold;
    const intro = still ? 1 : clamp(now - born, 0, 2.6) / 2.6;
    if (w < 0.02) goal = 0.5 + (stops[0].len - 0.5) * (Math.floor(intro * 13) + clamp((intro * 13 % 1) * 1.8)) / 13; // Printed line by line.
    const before = tip;
    tip += (goal - tip) * (still ? 1 : 1 - Math.exp(-dt * 7));
    seen += (w - seen) * (still ? 1 : 1 - Math.exp(-dt * 5));
    if (Math.abs(goal - tip) > 0.002 || Math.abs(w - seen) > 0.001 || intro < 1) dirty = Math.max(dirty, 12);
    if (dirty <= 0) return;
    dirty -= 1;

    const count = Math.max(2, Math.floor(tip / LEN * N));
    // The part behind the camera is torn off.
    const torn = Math.floor(ease(clamp((seen - 0.5) / 0.35)) * lengthTorn / LEN * N);
    paperGeo.setDrawRange(torn * 6, Math.max(6, (count - torn) * 6));
    paperUniforms.tip.value = tip;
    const speed = Math.abs(tip - before) / dt;
    printer.position.y = speed > 0.3 && !still ? Math.sin(now * 90) * 0.006 : 0;
    led.material.emissiveIntensity = speed > 0.3 ? 1 + Math.sin(now * 30) : 2;

    const j = Math.min(stops.length - 2, Math.floor(seen));
    const q = ease(clamp((seen - j - 0.12) / 0.76));
    const A = stops[j];
    const B = stops[j + 1];
    const m = small();
    eye.copy(m ? A.eyeM : A.eye).lerp(m ? B.eyeM : B.eye, q);
    at.copy(m ? A.atM : A.at).lerp(m ? B.atM : B.at, q);
    const swing = Math.sin(q * Math.PI);
    eye.z += swing * 3;
    eye.y += swing * 1.4;
    mouse.sx += (mouse.x - mouse.sx) * Math.min(1, dt * 4);
    mouse.sy += (mouse.y - mouse.sy) * Math.min(1, dt * 4);
    camera.position.set(eye.x + mouse.sx * 1.8, eye.y - mouse.sy * 1.1, eye.z);
    camera.lookAt(at);
    sun.position.set(at.x - 6, 15, 9);
    sun.target.position.set(at.x + 2, 0, 0);

    [printer, lap, till, shelf].forEach((g, n) => pop(g, n));
    texts.forEach((e, n) => {
      const o = clamp(1.3 - Math.abs(w - n) * 3.4);
      e.style.opacity = o;
      e.style.visibility = o > 0.02 ? 'visible' : 'hidden';
    });
    // Laptop opens, screen changes.
    const near = (n) => clamp(1.35 - Math.abs(seen - n) * 1.5);
    lidG.rotation.x = 1.45 - 1.72 * ease(near(1));
    const pick = Math.floor(clamp((seen - 0.72) / 0.6, 0, 0.999) * 4);
    if (pick !== shown) { shown = pick; shopScreen.material.map = screens[pick]; }
    // Till: the drawer springs out.
    const open = ease(clamp((seen - 1.72) / 0.22)) * (1 - ease(clamp((seen - 2.4) / 0.2)));
    drawer.position.z = open * 1.35;
    head.rotation.y = Math.sin(seen * 2) * 0.05;
    // Boxes fall into place.
    crates.forEach((g) => {
      const t = clamp((seen - 2.3 - g.userData.wait * 0.42) / 0.2);
      const drop = (1 - t) ** 2 * 7;
      const bounce = t > 0.75 ? Math.sin((t - 0.75) * 12.56) * 0.09 : 0;
      g.position.y = g.userData.y + drop + bounce;
      g.visible = t > 0;
    });
    // Scooter follows the end of the paper.
    const s = clamp(tip - 2.6, scootHome, LEN - 1);
    const f = frameAt(s);
    const up = f.n;
    scoot.matrixAutoUpdate = false;
    const basis = new THREE.Matrix4().makeBasis(f.t, up, new THREE.Vector3().crossVectors(f.t, up));
    basis.setPosition(f.p.clone().addScaledVector(up, 0.015));
    scoot.matrix.copy(basis).scale(V(1.22, 1.22, 1.22));
    scoot.visible = seen > 2.6;
    wheels.forEach((g) => { g.rotation.z -= (s - lastScoot) / 0.33; });
    lastScoot = s;

    renderer.render(scene, camera);
  }

  const born = performance.now() / 1000 + 0.35;
  labels.forEach((f) => f());
  const input = document.querySelector('#shopName');
  const rename = () => {
    shop = (input.value.trim() || 'Your business').toUpperCase().slice(0, 24);
    labels.forEach((f) => f());
    document.querySelectorAll('[data-name]').forEach((e) => { e.textContent = input.value.trim() || 'my business'; });
    dirty = 30;
  };
  input.addEventListener('input', rename);
  Promise.all([document.fonts.load('900 40px Overpass'), document.fonts.load('40px "Fragment Mono"')]).then(rename, rename);
  document.documentElement.classList.add('live');
  requestAnimationFrame(draw);
}

try {
  start();
} catch (error) {
  console.warn(error);
  document.documentElement.classList.add('flat');
}
