import * as THREE from 'three';
const $ = (s) => document.querySelector(s);
const calmly = matchMedia('(prefers-reduced-motion: reduce)').matches;
const aed = (n) => 'AED ' + Math.round(n).toLocaleString('en-US');
const short = (n) => 'AED ' + (n / 1e6).toFixed(2).replace(/0$/, '') + 'm';

// ---------- What is in the building ----------
const FLOORS = 14; const BAY = 3.3; const FH = 3.25; const FB = 6; const SB = 4;
const KIND = {
  A: { beds: 1, baths: 1, m2: 62, side: 'west', bays: [['f', 0], ['f', 1]], pics: ['living', 'bed1', 'dine', 'bath1'], says: 'Two windows on the water side. The sofa fits under the longer one, we measured.' },
  B: { beds: 0, baths: 1, m2: 41, side: 'west', bays: [['f', 2]], pics: ['studio', 'bath2', 'nook'], says: 'One room that behaves like two. The shelf in the middle hides the bed from the front door.' },
  C: { beds: 3, baths: 2, m2: 134, side: 'west and south', bays: [['f', 3], ['f', 4], ['f', 5], ['s', 0]], pics: ['lounge', 'kitchen', 'suite', 'bed2', 'bath1'], says: 'The corner. Evening sun comes in on one side and leaves by the other.' },
  D: { beds: 2, baths: 2, m2: 96, side: 'south', bays: [['s', 1], ['s', 2], ['s', 3]], pics: ['loft', 'bed3', 'hall', 'bath2'], says: 'All day light and the quiet side of the street. The hall takes two bikes.' },
};
const ALT = { living: 'Living room with a green sofa and a balcony', bed1: 'Bed under a warm wall lamp', dine: 'Round table between two tall windows', bath1: 'Bathroom with a round lit mirror', studio: 'Studio with the bed behind a wooden shelf', bath2: 'Bathroom with a stone basin and shower', nook: 'Bench and table by the window', lounge: 'Lounge with lit shelves and two armchairs', kitchen: 'White kitchen with a bay window over the sink', suite: 'Main bedroom with a fireplace', bed2: 'Bedroom with a long white curtain', loft: 'Living room with a concrete wall and wooden floor', bed3: 'Bedroom with a panelled wall and two lamps', hall: 'Hall with stairs and a sliding door' };
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const flats = [];
for (let f = 1; f <= FLOORS; f += 1) for (const t of 'ABCD') {
  const k = KIND[t]; const price = Math.round(k.m2 * (13800 + f * 480) / 5000) * 5000;
  flats.push({ id: `${f}${t}`, f, t, ...k, price, sold: rnd() < 0.44, i: flats.length });
}

// ---------- The sentence at the top ----------
const want = { beds: 'any', max: 2.6e6 };
const ok = (a) => !a.sold && (want.beds === 'any' || a.beds === +want.beds) && a.price <= want.max;
const bedWord = (n) => (n ? `${n} bedroom${n > 1 ? 's' : ''}` : 'studio');
const loan = { down: 20, years: 25, rate: 4.5 };
const emi = (price) => { const p = price * (1 - loan.down / 100); const r = loan.rate / 1200; const n = loan.years * 12; return r ? p * r * (1 + r) ** n / ((1 + r) ** n - 1) : p / n; };

let sort = 'f'; let open = null;
function tell() {
  const n = flats.filter(ok).length;
  $('#left').textContent = n ? `${n} ${n === 1 ? 'light' : 'lights'} on. Tap one.` : 'No lights on. Raise the budget a little.';
  $('#cap').textContent = short(want.max);
  const rows = flats.filter(ok).sort((a, b) => (sort === 'p' ? a.price - b.price : sort === 'm' ? b.m2 - a.m2 : b.f - a.f));
  $('#rows').innerHTML = rows.slice(0, all ? 99 : 8).map((a) => `<li><button data-id="${a.id}"><img src="${a.pics[0]}.webp" alt="" width="360" height="240" loading="lazy"><b>${a.id}</b><span>${bedWord(a.beds)}, ${a.m2} m²</span><span>Floor ${a.f}, faces ${a.side}</span><strong>${aed(a.price)}</strong><em>${aed(emi(a.price))} a month</em></button></li>`).join('') || '<li class="none">Nothing at that price. Move the budget in the sentence above.</li>';
  $('#more').hidden = rows.length <= 8 || all; $('#more').textContent = `Show all ${rows.length}`;
  $('#count').textContent = `${n} for sale tonight`;
}
let all = false;
$('#beds').addEventListener('change', (e) => { want.beds = e.target.value; relight(); });
$('#max').addEventListener('input', (e) => { want.max = +e.target.value; relight(); });
$('#more').addEventListener('click', () => { all = true; tell(); });
document.querySelectorAll('[data-sort]').forEach((b) => b.addEventListener('click', () => { sort = b.dataset.sort; document.querySelectorAll('[data-sort]').forEach((o) => o.setAttribute('aria-pressed', o === b)); tell(); }));
$('#rows').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) { scrollTo({ top: 0, behavior: calmly ? 'auto' : 'smooth' }); visit(flats.find((a) => a.id === b.dataset.id)); } });

// ---------- Inside a flat ----------
const sheet = $('#sheet');
function sums() {
  if (!open) return; const m = emi(open.price); const pay = m * loan.years * 12;
  $('#emi').textContent = aed(m); $('#downv').textContent = `${loan.down}%, ${aed(open.price * loan.down / 100)}`; $('#yearsv').textContent = `${loan.years} years`; $('#ratev').textContent = `${loan.rate}%`;
  $('#split').style.setProperty('--p', `${100 * open.price * (1 - loan.down / 100) / pay}%`); $('#int').textContent = `Over ${loan.years} years the bank is paid ${aed(pay)}, of which ${aed(pay - open.price * (1 - loan.down / 100))} is interest.`;
}
for (const k of ['down', 'years', 'rate']) $(`#${k}`).addEventListener('input', (e) => { loan[k] = +e.target.value; sums(); tell(); });
let from = null;
function visit(a) {
  if (!a || a.sold) return; from = document.activeElement; open = a; aim(a);
  $('#pics').innerHTML = a.pics.map((p) => `<img src="${p}.webp" alt="${ALT[p]}">`).join(''); $('#pics').scrollLeft = 0; $('#pn').textContent = `1 of ${a.pics.length}`;
  $('#fid').textContent = `Flat ${a.id}`; $('#fpr').textContent = aed(a.price); $('#fsay').textContent = a.says;
  $('#facts').innerHTML = [['Bedrooms', a.beds || 'Studio'], ['Bathrooms', a.baths], ['Inside', `${a.m2} m²`], ['Floor', `${a.f} of ${FLOORS}`], ['Faces', a.side]].map(([x, y]) => `<div><dt>${x}</dt><dd>${y}</dd></div>`).join('');
  $('#wa').href = `https://wa.me/?text=${encodeURIComponent(`Hello, I would like to see flat ${a.id} at Lantern House (${bedWord(a.beds)}, ${aed(a.price)}). When is a good time?`)}`;
  $('#told').textContent = ''; sums(); sheet.hidden = false; requestAnimationFrame(() => document.body.classList.add('in')); $('#x').focus({ preventScroll: true });
}
function leave() { open = null; document.body.classList.remove('in'); aim(null); setTimeout(() => { if (!open) sheet.hidden = true; }, 450); from?.focus?.({ preventScroll: true }); }
$('#x').addEventListener('click', leave); addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) leave(); });
$('#pics').addEventListener('scroll', () => { const p = $('#pics'); $('#pn').textContent = `${Math.round(p.scrollLeft / p.clientWidth) + 1} of ${p.children.length}`; }, { passive: true });
$('#pics').addEventListener('click', () => { const p = $('#pics'); const last = p.scrollLeft + p.clientWidth > p.scrollWidth - 9; p.scrollTo({ left: last ? 0 : p.scrollLeft + p.clientWidth, behavior: 'smooth' }); });
$('#call').addEventListener('click', () => { $('#told').textContent = 'This is a sample site, so nobody picks up. On yours it dials your sales desk.'; });

// ---------- The building ----------
const canvas = $('#tower'); let relight = tell; let aim = () => {};
function build() {
  let r; try { r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { document.body.classList.add('flat'); return; }
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(30, 1, 0.5, 900); const load = new THREE.TextureLoader();
  const tex = (u, srgb = true, wrap = true) => { const t = load.load(u, () => { dirty = 40; }); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  let dirty = 60; const W = FB * BAY; const D = SB * BAY; const H = FLOORS * FH; const g = new THREE.Group(); scene.add(g);
  const sky = load.load('sky.webp', (t) => { t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; scene.background = t; const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromEquirectangular(t).texture; glass.uniforms.sky.value = t; dirty = 60; });
  scene.backgroundRotation.y = scene.environmentRotation.y = -0.95; scene.environmentIntensity = 1.15;
  const sun = new THREE.DirectionalLight('#ffd2b0', 1.7); sun.position.set(-34, 26, 60); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 46, bottom: -30, near: 5, far: 150 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; scene.add(sun);
  const conc = new THREE.MeshStandardMaterial({ map: tex('c.webp'), normalMap: tex('n.webp', false), color: '#eef0ee', roughness: 0.92, envMapIntensity: 0.95 });
  // Concrete at the same scale on every piece.
  const block = (w, h, d) => { const b = new THREE.BoxGeometry(w, h, d); const p = b.attributes.position; const n = b.attributes.normal; const u = b.attributes.uv; for (let i = 0; i < p.count; i += 1) { const ax = Math.abs(n.getX(i)); const ay = Math.abs(n.getY(i)); u.setXY(i, (ax > 0.5 ? p.getZ(i) : p.getX(i)) / 5, (ay > 0.5 ? p.getZ(i) : p.getY(i)) / 5); } return b; };
  const many = (geo, mat, list, cast = true) => { const m = new THREE.InstancedMesh(geo, mat, list.length); const o = new THREE.Object3D(); list.forEach((q, i) => { o.position.set(q[0], q[1], q[2]); o.rotation.set(0, q[3] || 0, q[4] || 0); o.scale.setScalar(1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
  const yf = (f) => (f - 1) * FH - H / 2;                       // floor level
  many(block(W + 1.0, 0.42, D + 1.0), conc, Array.from({ length: FLOORS + 1 }, (_, i) => [0, yf(i + 1), 0]));
  const col = []; for (let f = 1; f <= FLOORS; f += 1) { for (let b = 0; b <= FB; b += 1) col.push([-W / 2 + b * BAY, yf(f) + FH / 2, D / 2 + 0.1]); for (let b = 0; b < SB; b += 1) col.push([W / 2 + 0.1, yf(f) + FH / 2, -D / 2 + b * BAY]); }
  many(block(0.42, FH, 0.72), conc, col);
  const core = new THREE.Mesh(block(W - 1.6, H, D - 1.6), new THREE.MeshStandardMaterial({ color: '#15151a', roughness: 1 })); core.position.y = 0; g.add(core);
  // Roof: parapet, plant room and a tank, as roofs have.
  const roof = [[block(W + 1, 1, 0.3), 0, H / 2 + 0.6, D / 2 + 0.35], [block(0.3, 1, D + 1), W / 2 + 0.35, H / 2 + 0.6, 0], [block(6.4, 3, 5), -4, H / 2 + 1.7, -2]]; roof.forEach(([q, x, y, z]) => { const m = new THREE.Mesh(q, conc); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); });
  // Balconies: every other bay, swapped on each floor.
  const slab = []; const rail = []; const post = []; const pot = [];
  const isBal = (s, b, f) => (s === 'f' ? (b + f) % 3 === 0 : (b + f) % 3 === 1);
  for (let f = 1; f <= FLOORS; f += 1) for (const [s, n] of [['f', FB], ['s', SB]]) for (let b = 0; b < n; b += 1) if (isBal(s, b, f)) {
    const c = -(n * BAY) / 2 + (b + 0.5) * BAY; const out = (d) => (s === 'f' ? [c, 0, D / 2 + d, 0] : [W / 2 + d, 0, c, Math.PI / 2]); const y = yf(f);
    let q = out(1.05); slab.push([q[0], y + 0.08, q[2], q[3]]);
    for (const h of [1.12]) { q = out(1.78); rail.push([q[0], y + h, q[2], q[3]]); }
    for (let i = 0; i < 17; i += 1) { const k = (i / 16 - 0.5) * (BAY - 0.3); post.push(s === 'f' ? [c + k, y + 0.68, D / 2 + 1.78] : [W / 2 + 1.78, y + 0.68, c + k]); }
    for (const e of [-1, 1]) for (let i = 1; i < 6; i += 1) { const k = e * (BAY - 0.3) / 2; const z = 0.75 + i * 0.18; post.push(s === 'f' ? [c + k, y + 0.68, D / 2 + z] : [W / 2 + z, y + 0.68, c + k]); }
    if (rnd() < 0.62) { const k = (rnd() - 0.5) * 2; const z = 1.45; pot.push(s === 'f' ? [c + k, y + 0.28, D / 2 + z, rnd() * 6] : [W / 2 + z, y + 0.28, c + k, rnd() * 6]); }
  }
  const iron = new THREE.MeshStandardMaterial({ color: '#23242a', roughness: 0.5, metalness: 0.5 });
  many(block(BAY - 0.2, 0.2, 1.65), conc, slab); many(new THREE.BoxGeometry(BAY - 0.24, 0.06, 0.07), iron, rail); many(new THREE.BoxGeometry(0.026, 0.95, 0.026), iron, post);
  { // plants
    const leaf = new THREE.PlaneGeometry(0.16, 0.8, 1, 3).translate(0, 0.4, 0); const lp = leaf.attributes.position; for (let i = 0; i < lp.count; i += 1) { const t = lp.getY(i) / 0.8; lp.setX(i, lp.getX(i) * Math.sin((t * 0.8 + 0.15) * Math.PI)); lp.setZ(i, t * t * 0.38); } leaf.computeVertexNormals();
    const m = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({ color: '#3f5b36', roughness: 0.8, side: THREE.DoubleSide }), pot.length * 26); const o = new THREE.Object3D(); let n = 0;
    for (const p of pot) for (let i = 0; i < 26; i += 1) { o.position.set(p[0], p[1] + 0.18, p[2]); o.rotation.set((rnd() - 0.2) * 0.9, rnd() * 6.28, 0, 'YXZ'); o.scale.setScalar(0.7 + rnd() * 0.8); o.updateMatrix(); m.setMatrixAt(n, o.matrix); n += 1; }
    m.castShadow = true; g.add(m); many(new THREE.CylinderGeometry(0.24, 0.17, 0.4, 14), new THREE.MeshStandardMaterial({ color: '#b5613c', roughness: 0.9 }), pot);
  }
  // ---------- Windows with rooms behind them ----------
  const glass = new THREE.ShaderMaterial({
    uniforms: { rooms: { value: tex('rooms.webp', true, false) }, sky: { value: null }, turn: { value: -0.95 } },
    vertexShader: `attribute vec4 info; attribute float hot; varying vec2 u; varying vec3 e; varying vec4 I; varying float H; varying vec3 R;
      void main(){ u=uv; I=info; H=hot; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); mat3 b=mat3(modelMatrix*instanceMatrix); vec3 v=w.xyz-cameraPosition; e=vec3(dot(v,normalize(b[0])),dot(v,normalize(b[1])),dot(v,normalize(b[2]))); vec3 n=normalize(b[2]); R=reflect(normalize(v),n); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform sampler2D rooms,sky; uniform float turn; varying vec2 u; varying vec3 e; varying vec4 I; varying float H; varying vec3 R;
      float h(float n){return fract(sin(n*91.7)*4375.5);}
      void main(){
        vec3 S=vec3(${(BAY - 0.42).toFixed(2)},${(FH - 0.42).toFixed(2)},1.75); vec3 p=vec3((u.x-.5)*S.x,(u.y-.5)*S.y,0.); vec3 d=normalize(e);
        vec3 lim=vec3(d.x>0.?S.x*.5:-S.x*.5, d.y>0.?S.y*.5:-S.y*.5, -S.z); vec3 t=(lim-p)/d; float k=min(min(t.x,t.y),t.z); vec3 q=p+d*k; vec3 c;
        vec3 wall=mix(vec3(.66,.52,.38),vec3(.48,.44,.41),h(I.z)); float deep=1.+q.z/S.z*.45;
        if(t.z<=t.x && t.z<=t.y){ vec2 a=vec2(q.x/S.x+.5,q.y/S.y+.5); if(h(I.z+3.)>.5)a.x=1.-a.x; vec2 cell=vec2(mod(I.y,4.),1.-floor(I.y/4.)); c=textureLod(rooms,(cell+clamp(a,.012,.988))/vec2(4.,2.),0.).rgb*1.25; }
        else if(t.y<=t.x){ c=d.y<0.?vec3(.36,.22,.13)*(.8+.2*step(.5,fract(q.x*2.6))):vec3(.92,.80,.64); c*=deep*.85; }
        else { c=wall*deep*.8; }
        vec3 lamp=vec3(h(I.z+1.)*1.6-.8,S.y*.5-.45,-.9); float gl=.22/(.2+dot(q-lamp,q-lamp)*.6); c*=.55+gl*1.1; vec3 lc=mix(vec3(1.,.66,.34),vec3(1.,.78,.52),h(I.z+9.)); c*=lc;
        float cu=h(I.z+5.); float cx=abs(u.x-.5)*2.; float edge=1.-cu*.55; float cur=smoothstep(edge,edge+.02,cx); float fold=.72+.28*sin(u.x*95.+sin(u.y*3.)*.6); c=mix(c,vec3(1.,.80,.56)*fold*.42,cur*.92);
        float on=I.x; vec3 dark=c*vec3(.018,.022,.034); c=mix(dark,c*1.35,on); c*=1.+H*.55*on;
        float ang=clamp(-d.z,0.,1.); float fr=.05+.85*pow(1.-ang,4.); vec3 rr=normalize(R); float cs=cos(turn),sn=sin(turn); rr=vec3(cs*rr.x-sn*rr.z,rr.y,sn*rr.x+cs*rr.z); vec2 su=vec2(atan(rr.z,rr.x)/6.28318+.5,asin(clamp(rr.y,-1.,1.))/3.14159+.5); vec3 sk=textureLod(sky,su,2.).rgb; c+=sk*fr*(.95-.35*on)+sk*.05;
        vec2 f=vec2(u.x*3.,u.y); float bar=step(.984,abs(fract(f.x)-.5)*2.)+step(.985,abs(u.y-.5)*2.)+step(.99,cx)+step(abs(u.y-.24),.008); c=mix(c,vec3(.018,.019,.024)+sk*.05,clamp(bar,0.,1.));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const panes = []; const TILE = { A: [0, 1], B: [2], C: [3, 0, 4, 5], D: [6, 7, 5] };
  flats.forEach((a) => a.bays.forEach(([s, b], j) => { const n = s === 'f' ? FB : SB; const c = -(n * BAY) / 2 + (b + 0.5) * BAY; panes.push({ a, s, c, y: yf(a.f) + FH / 2, tile: TILE[a.t][j % TILE[a.t].length], bal: isBal(s, b, a.f) }); }));
  const geo = new THREE.PlaneGeometry(BAY - 0.42, FH - 0.42); const info = new Float32Array(panes.length * 4); const hot = new Float32Array(panes.length); const win = new THREE.InstancedMesh(geo, glass, panes.length);
  { const o = new THREE.Object3D(); panes.forEach((p, i) => { const z = 0.32; if (p.s === 'f') { o.position.set(p.c, p.y, D / 2 - z + 0.02); o.rotation.y = 0; } else { o.position.set(W / 2 - z + 0.02, p.y, -p.c); o.rotation.y = Math.PI / 2; } p.pos = o.position.clone(); p.n = new THREE.Vector3(p.s === 'f' ? 0 : 1, 0, p.s === 'f' ? 1 : 0); o.updateMatrix(); win.setMatrixAt(i, o.matrix); info.set([0, p.tile, i + 1, 0], i * 4); }); }
  geo.setAttribute('info', new THREE.InstancedBufferAttribute(info, 4)); geo.setAttribute('hot', new THREE.InstancedBufferAttribute(hot, 1)); g.add(win);
  // light that spills from the lit rooms on to the balcony and slab
  const goal = new Float32Array(panes.length); const wait = new Float32Array(panes.length); let over = -1;
  const spillG = new THREE.PlaneGeometry(BAY - 0.5, 1.6).rotateX(-Math.PI / 2); const spillA = new Float32Array(panes.length); const spill = new THREE.InstancedMesh(spillG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float a; varying float A; varying vec2 u; void main(){A=a;u=uv;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying float A; varying vec2 u; void main(){float f=pow(u.y,1.6)*smoothstep(0.,.12,u.x)*smoothstep(1.,.88,u.x);gl_FragColor=vec4(vec3(1.,.60,.28)*f*A*.42,1.);}' }), panes.length);
  { const o = new THREE.Object3D(); panes.forEach((p, i) => { const y = p.y - FH / 2 + (p.bal ? 0.2 : 0.225); const d = 0.55; if (p.s === 'f') { o.position.set(p.c, y, D / 2 + d); o.rotation.y = 0; } else { o.position.set(W / 2 + d, y, -p.c); o.rotation.y = Math.PI / 2; } o.scale.set(1, 1, p.bal ? 1 : 0.45); if (!p.bal) { if (p.s === 'f') o.position.z = D / 2 + 0.12; else o.position.x = W / 2 + 0.12; } o.updateMatrix(); spill.setMatrixAt(i, o.matrix); }); }
  spillG.setAttribute('a', new THREE.InstancedBufferAttribute(spillA, 1)); g.add(spill);

  relight = () => { panes.forEach((p, i) => { const v = ok(p.a) ? 1 : 0; if (goal[i] !== v) { goal[i] = v; wait[i] = calmly ? 0 : ((p.a.i * 37) % 17) / 26 + (p.a.f / FLOORS) * 0.25; } }); dirty = 90; tell(); };
  relight(); panes.forEach((p, i) => { wait[i] = calmly ? 0 : 0.3 + ((p.a.i * 53) % 41) / 15; });

  // ---------- Camera ----------
  const eye = new THREE.Vector3(); const look = new THREE.Vector3(); const teye = new THREE.Vector3(); const tlook = new THREE.Vector3(); let yaw = 0.56; let tyaw = 0.56; let px = 0; let py = 0; let first = true; let drag = null; let target = null; let shift = 0; let tshift = 0;
  function home() {
    const wide = innerWidth > innerHeight * 0.95; const dist = wide ? 84 : 116; const ty = wide ? 6 : 21; const a = yaw + px * 0.05;
    teye.set(Math.sin(a) * dist, ty - 16 + py * 2.5, Math.cos(a) * dist); tlook.set(0, ty + (wide ? 1.5 : 0), 0); tshift = wide ? -0.17 : 0;
  }
  aim = (a) => { target = a ? panes.filter((p) => p.a === a) : null; dirty = 200; if (target) { const c = new THREE.Vector3(); const n = new THREE.Vector3(); target.forEach((p) => { c.add(p.pos); n.add(p.n); }); c.divideScalar(target.length); n.normalize(); const wide = innerWidth > 820; const d = 10 + target.length * 2.6; tlook.copy(c); teye.copy(c).addScaledVector(n, wide ? d : d * 1.25).add(new THREE.Vector3(n.z * 2.2, -1.1, n.x * -2.2)); tshift = wide ? 0.2 : 0; if (!wide) { const s2 = teye.distanceTo(c) * 0.17; tlook.y -= s2; teye.y -= s2 * 0.4; } } };
  function size() { const b = canvas.parentElement.getBoundingClientRect(); r.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 821 ? 1.75 : 1.6)); r.setSize(b.width, b.height, false); cam.aspect = b.width / b.height; dirty = 30; } size(); addEventListener('resize', size);
  const ray = new THREE.Raycaster(); const pt = new THREE.Vector2(); const tag = $('#tag');
  const pick = (e) => { const b = canvas.getBoundingClientRect(); pt.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1); ray.setFromCamera(pt, cam); const h = ray.intersectObject(win)[0]; return h ? h.instanceId : -1; };
  canvas.addEventListener('pointermove', (e) => { px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1; dirty = Math.max(dirty, 60);
    if (drag) { drag.m += Math.abs(e.clientX - drag.x); tyaw = Math.max(-0.35, Math.min(1.35, tyaw - (e.clientX - drag.x) * 0.004)); drag.x = e.clientX; }
    if (e.pointerType === 'mouse' && !open) { const i = pick(e); over = i >= 0 && goal[i] ? i : -1; canvas.style.cursor = over >= 0 ? 'pointer' : 'grab'; if (over >= 0) { const a = panes[over].a; tag.innerHTML = `<b>${a.id}</b> ${bedWord(a.beds)} <span>${short(a.price)}</span>`; tag.style.transform = `translate(${Math.min(e.clientX + 16, innerWidth - 220)}px,${e.clientY - 46}px)`; } tag.classList.toggle('on', over >= 0); } });
  canvas.addEventListener('pointerleave', () => { over = -1; tag.classList.remove('on'); });
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, m: 0 }; });
  addEventListener('pointerup', (e) => { const d = drag; drag = null; if (!d || d.m > 8 || e.target !== canvas) return; const i = pick(e); tag.classList.remove('on'); if (i >= 0 && goal[i]) visit(panes[i].a); else if (open) leave(); });
  r.shadowMap.needsUpdate = true;
  let was = 0; let seen = true; new IntersectionObserver(([x]) => { seen = x.isIntersecting; }).observe(canvas);
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(0.05, (now - was) / 1000 || 0.016); was = now; if (!seen || document.hidden || dirty <= 0) return; dirty -= 1;
    let busy = false;
    for (let i = 0; i < panes.length; i += 1) { if (wait[i] > 0) { wait[i] -= dt; busy = true; continue; } const v = info[i * 4]; const q = goal[i]; if (Math.abs(q - v) > 0.004) { busy = true; const f = q && v < 0.5 && rnd() < 0.12 ? -0.35 : 1; info[i * 4] = Math.max(0, Math.min(1, v + Math.sign(q - v) * dt * (q ? 3.4 : 5) * f)); } else info[i * 4] = q; spillA[i] = info[i * 4]; const hv = over >= 0 && panes[over].a === panes[i].a ? 1 : 0; hot[i] += (hv - hot[i]) * Math.min(1, dt * 12); }
    geo.attributes.info.needsUpdate = geo.attributes.hot.needsUpdate = spillG.attributes.a.needsUpdate = true;
    yaw += (tyaw - yaw) * Math.min(1, dt * 5); if (!open) home();
    const k = first || calmly ? 1 : 1 - Math.exp(-dt * (open ? 2.6 : 2.9)); eye.lerp(teye, k); look.lerp(tlook, k); shift += (tshift - shift) * k; first = false;
    if (eye.distanceTo(teye) > 0.02 || busy) dirty = Math.max(dirty, 20);
    cam.position.copy(eye); cam.lookAt(look); const w = r.domElement.width; const h = r.domElement.height; cam.setViewOffset(w, h, shift * w, 0, w, h); cam.updateProjectionMatrix(); r.render(scene, cam);
  }
  requestAnimationFrame(frame); window.lantern = { visit, flats, wake: () => { dirty = 200; }, scene };
}
build(); tell();
