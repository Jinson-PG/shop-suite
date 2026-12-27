// Loose End: the whole window is knitted, stitch by stitch. Scrolling pulls the
// top row undone; the same strand goes up and becomes the next picture.
const $ = (s) => document.querySelector(s);
const wool = $('#wool');
const gl = wool.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
const yarn = $('#yarn');
const ctx = yarn.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);
const small = () => innerWidth < 821;

// Wool colours, as they come from the dye pot.
const DYE = { red: '#a81f2b', oat: '#e4d8bf', navy: '#1f2a4d', moss: '#5b6b2c', gold: '#d59a1e', pink: '#e08f98', sky: '#6f9fb8', bark: '#4a2f22', snow: '#f3efe4', plum: '#5d2446', leaf: '#23493a' };
const pairs = [['red', 'oat'], ['navy', 'gold'], ['leaf', 'pink'], ['gold', 'bark'], ['snow', 'red'], ['plum', 'sky']];
let mine = 0;
let word = 'HELLO';

// ---- Charts: one pixel is one stitch. ----
let COLS = 150; let ROWS = 80;
const chart = document.createElement('canvas');
const g = chart.getContext('2d', { willReadFrequently: true });
const used = new Set();
const hard = () => { // No half tones: each stitch is one wool.
  const im = g.getImageData(0, 0, COLS, ROWS);
  const set = [...used].map((c) => DYE[c]).map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  const d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    let best = 1e9; let k = 0;
    set.forEach((c, j) => { const e = (c[0] - d[i]) ** 2 + (c[1] - d[i + 1]) ** 2 + (c[2] - d[i + 2]) ** 2; if (e < best) { best = e; k = j; } });
    [d[i], d[i + 1], d[i + 2]] = set[k];
  }
  g.putImageData(im, 0, 0);
};
const fill = (c, x = 0, y = 0, w = COLS, h = ROWS) => { used.add(c); g.fillStyle = DYE[c]; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
// Small repeat drawn with characters. Row strings, one letter per wool.
const band = (y, rows, key, bg) => rows.forEach((r, j) => { if (bg) fill(bg, 0, y + j, COLS, 1); const off = Math.floor((COLS % r.length) / 2) - r.length; for (let x = off; x < COLS; x += 1) { const ch = r[(((x - off) % r.length) + r.length) % r.length]; if (key[ch]) fill(key[ch], x, y + j, 1, 1); } });
const STAR = ['......#......', '.#....#....#.', '.##...#...##.', '.###..#..###.', '..###.#.###..', '...##.#.##...', '#######.#####', '...##.#.##...', '..###.#.###..', '.###..#..###.', '.##...#...##.', '.#....#....#.', '......#......'];
const ZIG = ['#.....', '##...#', '.##.##', '..###.', '...#..'];
const DOTS = ['#...', '....', '..#.'];
const HEART = ['.##.##...', '#######..', '#######..', '.#####...', '..###....', '...#.....'];
const SHEEP = ['......wwwwww......', '....wwwwwwwwww....', '.kkwwwwwwwwwwww...', 'kkkkwwwwwwwwwwww..', 'kkkkwwwwwwwwwwww..', '.kkwwwwwwwwwwwww..', '...wwwwwwwwwwww...', '....wwwwwwwwww....', '....k..k..k..k....', '....k..k..k..k....', '....k..k..k..k....'];
const write = (t, cx, cy, maxW, maxH, c, sx = 1) => {
  const o = document.createElement('canvas'); o.width = COLS; o.height = ROWS;
  const p = o.getContext('2d');
  let s = maxH * 1.36;
  p.font = `700 ${s}px Averia`;
  const w = p.measureText(t).width * sx;
  if (w > maxW) s *= maxW / w;
  p.font = `700 ${s}px Averia`;
  p.textAlign = 'center';
  p.translate(Math.round(cx), Math.round(cy + s * 0.35));
  p.scale(sx, 1);
  p.fillText(t, 0, 0);
  const q = p.getImageData(0, 0, COLS, ROWS).data;
  used.add(c); g.fillStyle = DYE[c];
  for (let i = 0; i < COLS * ROWS; i += 1) if (q[i * 4 + 3] > 120) g.fillRect(i % COLS, Math.floor(i / COLS), 1, 1);
};
const T = 5; // tiles in the pattern
function draw(n) {
  used.clear();
  const m = small();
  const midY = m ? ROWS * 0.33 : ROWS * 0.45;
  if (n === 0) {
    fill('red');
    band(3, STAR, { '#': 'oat' }); band(18, DOTS, { '#': 'navy' });
    if (m) { write('LOOSE', COLS / 2, ROWS * 0.31, COLS - 6, 24, 'oat'); write('END', COLS / 2, ROWS * 0.31 + 20, COLS - 6, 24, 'oat'); } else { write('LOOSE', COLS * 0.5, ROWS * 0.37, COLS - 10, 32, 'oat', 1.12); write('END', COLS * 0.27, ROWS * 0.37 + 28, COLS * 0.5, 32, 'oat', 1.12); }
    if (m) band(ROWS - 26, ZIG, { '#': 'navy' }); band(ROWS - 19, STAR, { '#': 'oat' }); band(ROWS - 4, DOTS, { '#': 'navy' });
  } else if (n === 1) { // A jumper on a hanger.
    fill('navy'); band(1, DOTS, { '#': 'sky' }); band(ROWS - 4, DOTS, { '#': 'sky' });
    const cx = m ? COLS / 2 : COLS * 0.66; const u = m ? COLS / 58 : ROWS / 70; const y = m ? ROWS * 0.1 : ROWS * 0.12;
    const poly = (p, c) => { used.add(c); g.fillStyle = DYE[c]; const q = new Path2D(`M${p.map(([a, b]) => `${cx + a * u} ${y + b * u}`).join('L')}Z`); for (let j = 0; j < ROWS; j += 1) for (let k = 0; k < COLS; k += 1) if (g.isPointInPath(q, k + 0.5, j + 0.5)) g.fillRect(k, j, 1, 1); };
    poly([[-9, 0], [9, 0], [18, 5], [28, 34], [19, 38], [14, 22], [14, 52], [-14, 52], [-14, 22], [-19, 38], [-28, 34], [-18, 5]], 'gold');
    poly([[-7, -1], [7, -1], [5, 4], [-5, 4]], 'navy');
    poly([[-15.5, 12], [15.5, 12], [15, 15], [-15, 15]], 'red'); poly([[-15, 17], [15, 17], [14.6, 18.5], [-14.6, 18.5]], 'snow'); poly([[-14.6, 20.5], [14.6, 20.5], [14.2, 23.5], [-14.2, 23.5]], 'red');
    poly([[-14, 49], [14, 49], [14, 52], [-14, 52]], 'bark'); poly([[-28, 32], [-19, 36], [-19, 38], [-28, 34.5]], 'bark'); poly([[28, 32], [19, 36], [19, 38], [28, 34.5]], 'bark');
  } else if (n === 2) { // Sheep in a field.
    fill('sky', 0, 0, COLS, ROWS);
    fill('moss', 0, Math.round(ROWS * 0.24), COLS, ROWS); band(Math.round(ROWS * 0.24) - 2, ['#.#...', '###.#.'], { '#': 'moss' });
    for (let j = 0; j < 9; j += 1) for (let i = -1; i < COLS / 26 + 1; i += 1) {
      const x = Math.round(i * 26 + (j % 2) * 13); const yy = Math.round(ROWS * 0.24 + 5 + j * 15); const flip = (i * 3 + j) % 4 === 0; const black = (i + j * 2) % 7 === 3;
      SHEEP.forEach((r, a) => [...r].forEach((ch, b) => { if (ch !== '.') fill(ch === 'k' ? 'bark' : black ? 'bark' : 'snow', x + (flip ? 17 - b : b), yy + a, 1, 1); }));
    }
  } else if (n === 3) {
    fill('gold'); band(2, HEART, { '#': 'bark' }); band(10, DOTS, { '#': 'red' });
    write('180', m ? COLS / 2 : COLS * 0.64, m ? midY : ROWS * 0.36, m ? COLS - 6 : COLS * 0.62, m ? 34 : 44, 'bark', 1.1); if (!m) write('95', COLS * 0.79, ROWS * 0.36 + 31, COLS * 0.3, 28, 'red', 1.1);
    band(ROWS - 14, HEART, { '#': 'bark' }); band(ROWS - 6, DOTS, { '#': 'red' });
  } else {
    const [a, b] = pairs[mine];
    fill(a); band(2, STAR, { '#': b }); band(17, DOTS, { '#': b });
    const t = word.trim().toUpperCase() || 'YOURS';
    const room = m ? 1 : 1 - (430 + innerWidth * 0.05) / innerWidth;
    write(t, COLS * room / 2 + 1, m ? ROWS * 0.27 : ROWS * 0.5, COLS * room - 6, m ? 26 : 36, b);
    band(ROWS - 20, DOTS, { '#': b }); band(ROWS - 15, STAR, { '#': b });
  }
  hard();
}

const VERT = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0,1);}';
const FRAG = `#version 300 es
precision highp float;
uniform vec2 res, grid; uniform float cell, edgeA, edgeB, colA, colB, time, pull;
uniform sampler2D A, B; out vec4 col;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
// One arm of a stitch: a fat twisted strand leaning in. Returns height, twist light, cover.
vec3 arm(vec2 q, float s){
  vec2 a = vec2(s*.07,-.62), b = vec2(s*.44,.62);
  vec2 d = b-a; float t = clamp(dot(q-a,d)/dot(d,d),0.,1.);
  vec2 n = normalize(vec2(d.y,-d.x));
  float bend = sin(t*3.1416)*.055*s;
  float x = dot(q-a-d*t,n) + bend*s*0. - bend;
  float w = .235*sqrt(max(0.,sin(3.1416*clamp(t*.94+.03,0.,1.))))+.02;
  float e = length(q-a-d*t);
  float h = 1.-(x*x)/(w*w);
  float tw = sin((t*8.5 + x/w*1.15*s)*3.1416);
  return vec3(h, tw, x/w);
}
vec4 knit(sampler2D T, vec2 uv, float edge, float side, float front, bool live){
  // uv in stitches, y down. Rows sit into each other.
  vec3 best = vec3(-1); vec2 id = vec2(0); float sx = 0.;
  for(int j=-1;j<=1;j++){
    float r = floor(uv.y)+float(j);
    for(int k=0;k<2;k++){
      float s = k==0?-1.:1.;
      vec2 c = vec2(floor(uv.x), r);
      vec2 wob = (vec2(noise(c*.7+3.),noise(c*.7+19.))-.5)*.13;
      vec2 q = vec2(uv.x-c.x-.5, (uv.y-r-.5)) - wob;
      q.y = -q.y; q.y *= 1.0;
      // is this stitch there?
      float done = r - edge;
      bool on = live ? (done > 0. || (abs(done) < .5 && (c.x > front))) : (done < 0. || (abs(done) < .5 && c.x < front));
      if(!on) continue;
      vec3 a = arm(q, s);
      float order = a.x + (float(-j))*.02;
      if(a.x > 0. && order > best.x){ best = vec3(order,a.y,a.z); id = c; sx = s; }
    }
  }
  if(best.x < 0.) return vec4(0);
  vec3 c = texture(T, (id+.5)/grid).rgb; c = c*c;
  float hue = noise(id*vec2(.35,2.)+7.)*.5 + hash(id)*.5;
  c *= .82 + hue*.34;
  float fluff = noise(uv*vec2(46.,30.)) ;
  float lit = .36 + .74*sqrt(clamp(best.x,0.,1.));
  lit *= 1. - best.z*.17 - sx*.05;
  lit *= .84 + .2*best.y;
  lit *= .88 + .24*fluff;
  return vec4(c*lit*1.32, 1);
}
void main(){
  vec2 px = vec2(gl_FragCoord.x, res.y-gl_FragCoord.y);
  vec2 uv = px/cell; uv.y /= .86;
  uv.x -= (res.x/cell-grid.x)*.5;
  // The free edges are slack and curl.
  float y = uv.y;
  float na = exp(-max(0.,y-edgeB)/2.6), nb = exp(-max(0.,edgeA-y)/2.2);
  vec2 ua = uv, ub = uv;
  ua.y += na*(sin(uv.x*.55+time*1.7)*.22+sin(uv.x*.17-time)*.3)*pull;
  ub.y += nb*(sin(uv.x*.4-time*1.3)*.12)*pull;
  // inner side of the wool showing through as ground
  vec3 ground = vec3(.022,.016,.014);
  vec3 c = ground;
  vec4 a = vec4(0), b = vec4(0);
  if(y > edgeB-2.) a = knit(A, ua, edgeB, 0., colB, true);
  if(y < edgeA+2.) b = knit(B, ub, edgeA, 0., colA, false);
  if(a.a > 0.) c = a.rgb; if(b.a > 0.) c = b.rgb;
  // shadow in the gap
  if(a.a < .5 && b.a < .5 && y > edgeA-1. && y < edgeB+1.){ vec2 w = uv*.6; c = vec3(.05,.036,.03)*(.75+.5*noise(w*vec2(30.,2.)))*(1.-.75*exp(-max(0.,y-edgeA)/1.6)); }
  vec2 v = px/res-.5; c *= 1.05-dot(v,v)*.5;
  c = sqrt(c); c += (hash(px+time)-.5)*.02;
  col = vec4(c,1);
}`;

function start() {
  if (!gl) { document.documentElement.classList.add('nogl'); return; }
  const make = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h)); return h; };
  const prog = gl.createProgram();
  gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const pl = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(pl); gl.vertexAttribPointer(pl, 2, gl.FLOAT, false, 0, 0);
  const U = {}; const u = (n) => (U[n] = U[n] || gl.getUniformLocation(prog, n));
  const tex = Array.from({ length: T }, () => gl.createTexture());
  const pixels = [];
  let cell = 9.6; let d = 1; let dirty = 30;
  const load = (n) => {
    draw(n);
    pixels[n] = g.getImageData(0, 0, COLS, ROWS).data;
    gl.bindTexture(gl.TEXTURE_2D, tex[n]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, chart);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach((k) => gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST));
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((k) => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
    dirty = 10;
  };
  let wasW = 0;
  const size = () => {
    if (small() && innerWidth === wasW) return; // the address bar moving is not a resize
    wasW = innerWidth;
    d = Math.min(devicePixelRatio || 1, 2);
    [wool, yarn].forEach((c) => { c.width = Math.round(c.clientWidth * d); c.height = Math.round(c.clientHeight * d); });
    gl.viewport(0, 0, wool.width, wool.height);
    cell = small() ? wool.width / 56 : Math.max(wool.width / 150, wool.height / 78);
    COLS = Math.ceil(wool.width / cell) + 1; ROWS = Math.ceil(wool.height / cell / 0.86) + 1;
    chart.width = COLS; chart.height = ROWS;
    for (let i = 0; i < T; i += 1) load(i);
  };
  addEventListener('resize', size);
  size();

  const parts = [...document.querySelectorAll('.row')];
  const tags = parts.map((p) => p.firstElementChild);
  addEventListener('scroll', () => { dirty = 90; }, { passive: true });
  const where = () => {
    const mids = parts.map((p, k) => (k === 0 ? 0 : k === T - 1 ? document.documentElement.scrollHeight - innerHeight : p.offsetTop + p.offsetHeight / 2 - innerHeight / 2));
    let i = 0; mids.forEach((m, k) => { if (scrollY >= m - 1) i = k; });
    return i === T - 1 ? i : i + clamp((scrollY - mids[i]) / (mids[i + 1] - mids[i]));
  };
  const GAP = () => (small() ? 12 : 15);
  let seen = 0; let last = 0; let sway = 0;
  function frame(ms, w0) {
    const dt = Math.min(0.05, (ms - last) / 1000 || 0.016); last = ms;
    const w = w0 === undefined ? where() : w0;
    const move = w - seen;
    seen += move * (still || w0 !== undefined ? 1 : 1 - Math.exp(-dt * 6));
    sway += (clamp(Math.abs(move) * 9) - sway) * 0.1;
    if (Math.abs(move) > 0.0004) dirty = 40;
    if (dirty-- <= 0 && w0 === undefined) return;
    const i = Math.min(T - 2, Math.floor(seen));
    const k = clamp((seen - i - 0.14) / 0.72);
    const gap = GAP();
    // Rows undone so far, with the part of the row that is on its way.
    const total = ROWS + gap + 2;
    const at = k * total;
    const undone = clamp(at, 0, ROWS + 1);
    const made = clamp(at - gap, 0, ROWS + 1);
    const eB = Math.floor(undone); const eA = Math.floor(made);
    const dir = (r) => r % 2 === 0;
    const fB = undone - eB; const fA = made - eA;
    const cB = fB * COLS; const cA = fA * COLS;
    gl.uniform2f(u('res'), wool.width, wool.height); gl.uniform2f(u('grid'), COLS, ROWS);
    gl.uniform1f(u('cell'), cell); gl.uniform1f(u('edgeB'), k > 0 ? eB : -9); gl.uniform1f(u('edgeA'), k > 0 ? eA : -9);
    gl.uniform1f(u('colB'), cB); gl.uniform1f(u('colA'), cA); gl.uniform1f(u('time'), ms / 1000); gl.uniform1f(u('pull'), k > 0 && k < 1 ? 1 : 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.uniform1i(u('A'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[i + 1]); gl.uniform1i(u('B'), 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    strand(i, k, eA, eB, cA, cB, ms / 1000);
    tags.forEach((t, n) => {
      const v = clamp((0.2 - Math.abs(seen - n)) / 0.08);
      t.style.visibility = v > 0 ? 'visible' : 'hidden';
      t.style.transform = `translateY(${(1 - ease(v)) * (n < seen ? -30 : 60)}vh) rotate(${((n % 2 ? 1 : -1) * 1.2 + (1 - v) * 9).toFixed(2)}deg)`;
      t.style.opacity = v > 0.02 ? 1 : 0;
    });
  }
  // The loose yarn and the two needles, over the knitting.
  function rope(p, w, color) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const path = (dx, dy) => { ctx.beginPath(); p.forEach(([x, y], j) => (j ? ctx.lineTo(x + dx, y + dy) : ctx.moveTo(x + dx, y + dy))); };
    ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = w * 1.05; path(w * 0.35, w * 0.7); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = w; path(0, 0); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = w * 0.42; path(-w * 0.12, -w * 0.18); ctx.stroke();
    // twist
    ctx.strokeStyle = 'rgba(0,0,0,.33)'; ctx.lineWidth = Math.max(1, w * 0.11);
    ctx.beginPath();
    let run = 0;
    for (let j = 1; j < p.length; j += 1) {
      const [x0, y0] = p[j - 1]; const [x1, y1] = p[j]; const l = Math.hypot(x1 - x0, y1 - y0) || 1; run += l;
      if (run < w * 0.55) continue; run = 0;
      const ux = (x1 - x0) / l; const uy = (y1 - y0) / l; const h = w * 0.47;
      ctx.moveTo(x1 - uy * h - ux * h * 0.6, y1 + ux * h - uy * h * 0.6); ctx.lineTo(x1 + uy * h + ux * h * 0.6, y1 - ux * h + uy * h * 0.6);
    }
    ctx.stroke();
  }
  const colour = (n, c, r) => { const o = (clamp(Math.floor(r), 0, ROWS - 1) * COLS + clamp(Math.floor(c), 0, COLS - 1)) * 4; const q = pixels[n]; return `rgb(${q[o]},${q[o + 1]},${q[o + 2]})`; };
  function needle(x0, y0, x1, y1, w) {
    const a = Math.atan2(y1 - y0, x1 - x0); const l = Math.hypot(x1 - x0, y1 - y0);
    ctx.save(); ctx.translate(x0, y0); ctx.rotate(a);
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.moveTo(0, w * 0.4); ctx.lineTo(l, w * 0.9); ctx.lineTo(l, w * 1.5); ctx.lineTo(0, w * 1.5); ctx.fill();
    const gr = ctx.createLinearGradient(0, -w / 2, 0, w / 2);
    gr.addColorStop(0, '#d9b27c'); gr.addColorStop(0.3, '#f2d6a6'); gr.addColorStop(1, '#8a5a2b');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(w * 1.4, -w / 2, w * 3.4, -w / 2); ctx.lineTo(l, -w / 2); ctx.lineTo(l, w / 2); ctx.lineTo(w * 3.4, w / 2); ctx.quadraticCurveTo(w * 1.4, w / 2, 0, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(90,50,20,.25)'; ctx.lineWidth = 1; for (let j = -2; j < 3; j += 1) { ctx.beginPath(); ctx.moveTo(w * 4, j * w * 0.17); ctx.lineTo(l, j * w * 0.17 + Math.sin(j) * 2); ctx.stroke(); }
    ctx.restore();
  }
  function strand(i, k, eA, eB, cA, cB, t) {
    const W = yarn.width; const H = yarn.height;
    ctx.clearRect(0, 0, W, H);
    if (k <= 0 || k >= 1) return;
    const ox = (W - COLS * cell) / 2; const rh = cell * 0.86;
    const xB = ox + cB * cell; const yB = (eB + 0.2) * rh;
    const xA = ox + cA * cell; const yA = (eA + 0.55) * rh;
    const s = cell * (small() ? 1 : 1.15);
    // Needle through the new edge.
    if (eA > 0 || cA > 0) {
      const tilt = Math.sin(t * 9) * cell * 0.5 * sway;
      const y = (eA + 0.95) * rh;
      needle(-cell * 4 + W * 0.02, y + cell * 0.6 + tilt, W + cell * 4, y - cell * 0.4, s * 0.95);
      for (let c = 0; c < COLS; c += 1) { // live loops over the needle
        const x = ox + (c + 0.5) * cell; const lift = c < cA ? 1 : 0;
        const yy = y + (0.6 - (x / W)) * cell + (lift ? cell * 0.02 : 0);
        ctx.strokeStyle = colour(i + 1, c, lift ? eA : Math.max(0, eA - 1)); ctx.lineWidth = cell * 0.36; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x - cell * 0.28, yy - cell * 0.95); ctx.quadraticCurveTo(x - cell * 0.34, yy + cell * 0.75, x + cell * 0.02, yy + cell * 0.62); ctx.stroke();
        ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = cell * 0.1; ctx.beginPath(); ctx.moveTo(x - cell * 0.12, yy - cell * 0.8); ctx.quadraticCurveTo(x - cell * 0.16, yy + cell * 0.6, x + cell * 0.1, yy + cell * 0.6); ctx.stroke();
      }
    }
    // Yarn that has come out keeps the shape of its stitches.
    const out = clamp(eB + cB / COLS, 0, GAP());
    const pts = [];
    const n = 460;
    const reach = Math.min(W * 0.42, cell * 46);
    for (let j = 0; j <= n; j += 1) {
      const q = j / n;
      const bend = q < 0.5 ? ease(q * 2) : 1;
      const swing = Math.sin(q * Math.PI * 3 + t * 0.7) * reach * Math.sin(q * Math.PI) * (0.35 + 0.65 * clamp(out / 6));
      const x = xB + (xA - xB) * ease(q) + swing;
      const y = yB + (yA - yB) * q + Math.sin(q * Math.PI * 5 + t) * cell * 2.4 * Math.sin(q * Math.PI);
      const kink = Math.sin(j * 1.05) * cell * 0.62 * Math.sin(Math.PI * clamp(q * 0.96 + 0.02)) * (1 - q * 0.45) * bend;
      pts.push([x + kink * 0.35, y + kink]);
    }
    rope(pts, cell * 0.78, colour(i, cB, eB));
    // The strand to the stitch just coming off.
    ctx.strokeStyle = colour(i, cB, eB); ctx.lineWidth = cell * 0.5; ctx.beginPath(); ctx.arc(xB + cell * 0.4, yB + cell * 0.35, cell * 0.42, Math.PI, 0); ctx.stroke();
  }

  // ---- Your own ----
  const input = $('#word');
  input.addEventListener('input', () => { word = input.value; load(T - 1); });
  pairs.forEach(([a, b], n) => {
    const e = document.createElement('button');
    e.type = 'button'; e.style.setProperty('--a', DYE[a]); e.style.setProperty('--b', DYE[b]); e.setAttribute('aria-label', `${a} and ${b}`); e.setAttribute('aria-pressed', String(!n));
    e.addEventListener('click', () => { mine = n; [...$('#wools').children].forEach((c) => c.setAttribute('aria-pressed', String(c === e))); load(T - 1); });
    $('#wools').append(e);
  });
  $('#save').addEventListener('click', () => { const a = document.createElement('a'); a.download = 'my-jumper.png'; a.href = wool.toDataURL('image/png'); a.click(); });
  Promise.allSettled([document.fonts.load('700 40px Averia')]).then(() => { for (let i = 0; i < T; i += 1) load(i); dirty = 30; });
  if (new URLSearchParams(location.search).has('step')) window.step = (w) => { frame(4000, w); };
  else { const loop = (ms) => { requestAnimationFrame(loop); if (!document.hidden) frame(ms); }; requestAnimationFrame(loop); }
}
start();
