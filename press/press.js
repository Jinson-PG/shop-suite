// Ninefold: a photograph printed in four inks. Scrolling enlarges it until one
// dot fills the window, and the next photograph is inside that dot.
const $ = (s) => document.querySelector(s);
const canvas = $('#ink');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);

// at: the point to dive into, as a part of the photo. mid: what to centre on.
const shots = [
  { src: 'eye.webp', at: [0.725, 0.5], mid: [0.56, 0.5], small: [0.6, 0.5], fit: 1.05 },
  { src: 'balloon.webp', at: [0.69, 0.5], mid: [0.5, 0.5], small: [0.62, 0.5], fit: 1 },
  { src: 'citrus.webp', at: [0.59, 0.2], mid: [0.5, 0.5], small: [0.5, 0.5], fit: 1 },
  { src: 'bird.webp', at: [0.6, 0.72], mid: [0.55, 0.5], small: [0.58, 0.5], fit: 1 },
  { src: 'fan.webp', at: [0.4, 0.6], mid: [0.42, 0.52], small: [0.42, 0.55], fit: 1.15 },
];

const VERT = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0,1);}';
const FRAG = `#version 300 es
precision highp float;
uniform vec2 res; uniform float s, S, m, pitch, hasB, grain;
uniform vec2 o; uniform vec4 on; uniform vec2 slip[4];
uniform sampler2D A, B;
uniform vec4 fA, fB; // x y: focus in the frame, z w: photo scale
uniform vec4 cA, cB; // photo centre and focus uv
out vec4 col;
const vec3 INK[4] = vec3[4](vec3(.0,.62,.88), vec3(.895,.0,.49), vec3(1.,.902,.0), vec3(.115,.1,.105));
const float ANG[4] = float[4](.2618, 1.309, .0, .7854);
float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
vec4 plates(vec3 c){ c = pow(clamp(c,0.,1.), vec3(.66)); vec3 q = 1.-c; float k = min(q.r,min(q.g,q.b)); k = smoothstep(.3,1.05,k); vec3 r = clamp((q-k*.72)/(1.-k*.72+.001),0.,1.); return vec4(r,k); }
// p: place in the frame at natural size, height = 1. z: enlargement now.
vec3 print(sampler2D T, vec2 p, float z, vec4 F, vec4 C){
  float px = pitch*z*res.y;
  vec3 paper = vec3(.972,.968,.95);
  vec3 r = paper;
  vec2 uv0 = C.xy + p*F.zw;
  vec4 flatv = plates(texture(T, uv0).rgb);
  float dots = smoothstep(2.2, 4.5, px);
  float aa = .75/px;
  float close = smoothstep(26., 160., px);
  float wob = (noise(p/pitch*5.)-.5)*.09*close + (noise(p/pitch*17.)-.5)*.045*close;
  for(int i=0;i<4;i++){
    if(on[i] < .001) continue;
    float a = ANG[i], ca = cos(a), sa = sin(a);
    mat2 R = mat2(ca,sa,-sa,ca);
    vec2 g = R*((p - F.xy)/pitch - slip[i]);
    vec2 base = floor(g);
    float cov = 0.;
    if(dots > 0.) for(int y=0;y<2;y++) for(int x=0;x<2;x++){
      vec2 c = base + vec2(x,y);
      vec2 w = (transpose(R)*c + slip[i])*pitch + F.xy;
      float v = plates(textureLod(T, C.xy + w*F.zw, C.z).rgb)[i]*on[i];
      float rad = sqrt(v)*.71;
      float d = length(g-c) + wob;
      cov = max(cov, smoothstep(aa, -aa, d-rad)*step(.035,v));
    }
    float amount = mix(flatv[i]*on[i], cov, dots);
    float body = 1. - close*.13*noise(p/pitch*9.+float(i)*7.);
    r *= mix(vec3(1.), INK[i], amount*body);
  }
  float fib = noise(p/pitch*vec2(3.,28.))*.5 + noise(p/pitch*vec2(31.,4.)+9.)*.5;
  r *= 1. - close*.1*fib;
  return r;
}
void main(){
  vec2 q = (gl_FragCoord.xy - .5*res)/res.y; q.y = -q.y;
  vec2 pA = fA.xy + (q - o)/s;
  vec3 c = print(A, pA, s, fA, cA);
  if(hasB > .5){
    vec2 pB = (q - o)*S/s*m;
    float d = length(pA - fA.xy)/pitch;
    float e = .6 + (noise(pA/pitch*5.)-.5)*.05;
    float inside = smoothstep(.75/(pitch*s*res.y), -.75/(pitch*s*res.y), d - e);
    if(inside > 0.){
      vec3 b = print(B, pB, s/S/m, fB, cB);
      float rim = smoothstep(e-.045, e, d)*smoothstep(8.,120.,pitch*s*res.y)*smoothstep(S,S*.55,s);
      b *= mix(vec3(1.), INK[3], rim*.85);
      c = mix(c, b, inside);
    }
  }
  c += (hash(gl_FragCoord.xy+grain)-.5)*.018;
  col = vec4(c,1);
}`;

function start() {
  if (!gl) { document.documentElement.classList.add('nogl'); return; }
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(prog, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  const U = {};
  const u = (n) => (U[n] = U[n] || gl.getUniformLocation(prog, n));
  let dirty = 60;
  shots.forEach((s) => {
    s.tex = gl.createTexture();
    s.w = 3; s.h = 2;
    gl.bindTexture(gl.TEXTURE_2D, s.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([248, 247, 242, 255]));
    const im = new Image();
    im.onload = () => {
      s.w = im.width; s.h = im.height; s.ready = performance.now();
      gl.bindTexture(gl.TEXTURE_2D, s.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      dirty = 200;
    };
    im.src = s.src;
  });

  let W = 0; let H = 0; let pitch = 0; let S = 200;
  const frame = (s) => { // Cover the window with the photo.
    const asp = W / H;
    const pa = s.w / s.h;
    const mid = innerWidth < 821 ? s.small : s.mid;
    const span = (asp > pa ? asp / pa : 1) * s.fit; // photo height in window heights
    const kx = 1 / (span * pa);
    const ky = 1 / span;
    const cx = clamp(mid[0], asp * kx / 2, 1 - asp * kx / 2);
    const cy = clamp(mid[1], ky / 2, 1 - ky / 2);
    return { f: [(s.at[0] - cx) / kx, (s.at[1] - cy) / ky, kx, ky], c: [cx, cy, Math.max(0, Math.log2(pitch * kx * s.w) - 0.6), 0] };
  };
  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = canvas.width = Math.round(canvas.clientWidth * d);
    H = canvas.height = Math.round(canvas.clientHeight * d);
    gl.viewport(0, 0, W, H);
    pitch = (innerWidth < 821 ? 6.4 : 8) / canvas.clientHeight;
    S = 1.05 * Math.hypot(1, W / H) / (2 * 0.57 * pitch);
    dirty = 10;
  };
  addEventListener('resize', size);
  size();

  const parts = [...document.querySelectorAll('.lv')];
  const cuts = parts.map((p) => p.firstElementChild);
  const plate = [1, 1, 1, 1];
  const now4 = [0, 0, 0, 0];
  document.querySelectorAll('.plates button').forEach((b) => b.addEventListener('click', () => {
    const i = Number(b.dataset.i);
    plate[i] = plate[i] ? 0 : 1;
    b.setAttribute('aria-pressed', String(!!plate[i]));
    dirty = 120;
  }));
  let mx = 0; let my = 0; let vx = 0; let vy = 0;
  addEventListener('pointermove', (e) => { vx += clamp(e.movementX || 0, -40, 40) * 0.0045; vy += clamp(e.movementY || 0, -40, 40) * 0.0045; dirty = 120; });
  addEventListener('scroll', () => { dirty = 120; }, { passive: true });

  const where = () => { // 0 at the first photo, 1 at the second...
    const y = scrollY;
    let i = 0;
    const mids = parts.map((p, k) => (k === 0 ? 0 : p.offsetTop + p.offsetHeight / 2 - innerHeight / 2));
    mids.forEach((m, k) => { if (y >= m) i = k; });
    if (i === parts.length - 1) return i;
    return i + clamp((y - mids[i]) / (mids[i + 1] - mids[i]));
  };
  let seen = 0; let last = 0; let t0 = 0;
  const mag = $('#mag');
  function draw(ms, w0) {
    const dt = Math.min(0.05, (ms - last) / 1000 || 0.016);
    last = ms;
    const w = w0 === undefined ? where() : w0;
    seen += (w - seen) * (still || w0 !== undefined ? 1 : 1 - Math.exp(-dt * 7));
    if (Math.abs(w - seen) > 0.0005) dirty = 20;
    if (dirty-- <= 0 && w0 === undefined) return;
    document.body.classList.toggle('desk', scrollY > parts[4].offsetTop + parts[4].offsetHeight - innerHeight * 0.75);
    if (scrollY > parts[4].offsetTop + parts[4].offsetHeight) return;
    const i = Math.min(shots.length - 1, Math.floor(seen));
    const k = seen - i;
    const z = i === shots.length - 1 ? 0 : ease(clamp((k - 0.13) / 0.74));
    const s = S ** z;
    const a = shots[i];
    const b = shots[i + 1];
    const A = frame(a);
    const B = b ? frame(b) : A;
    const g = 1 - (1 - z) ** 2;
    // The four plates arrive one after the other, yellow first.
    if (!t0 && shots[0].ready) t0 = ms;
    const t = w0 !== undefined || still ? 9 : (ms - t0) / 1000;
    [1.15, 0.6, 0.05, 1.7].forEach((d, n) => {
      const inn = t0 || w0 !== undefined ? clamp((t - d) / 0.45) : 0;
      now4[n] += (plate[n] * inn - now4[n]) * (w0 === undefined ? 0.16 : 1);
    });
    if (t < 3) dirty = 20;
    vx *= 0.9; vy *= 0.9; mx += (vx - mx) * 0.2; my += (vy - my) * 0.2;
    const rush = (w - seen) * 6;
    const off = clamp(1 - (t - 0.3) / 2, 0, 1) * 2.2;
    const sl = [[mx * 5 + off, rush], [-my * 5, mx * 4 - off], [rush * 0.6, -my * 5 + off], [0, 0]];
    gl.uniform2f(u('res'), W, H);
    gl.uniform1f(u('s'), s); gl.uniform1f(u('S'), S); gl.uniform1f(u('pitch'), pitch); gl.uniform1f(u('m'), 0.46 + 0.54 * ease(clamp((z - 0.35) / 0.65)));
    gl.uniform1f(u('hasB'), b ? 1 : 0); gl.uniform1f(u('grain'), (ms % 97) / 97);
    gl.uniform2f(u('o'), A.f[0] * (1 - g), A.f[1] * (1 - g));
    gl.uniform4f(u('on'), ...now4);
    gl.uniform2fv(u('slip'), sl.flat());
    gl.uniform4f(u('fA'), ...A.f); gl.uniform4f(u('cA'), ...A.c);
    gl.uniform4f(u('fB'), ...B.f); gl.uniform4f(u('cB'), ...B.c);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a.tex); gl.uniform1i(u('A'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, (b || a).tex); gl.uniform1i(u('B'), 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    mag.textContent = s < 9.95 ? (Math.round(s * 10) / 10).toString() : Math.round(s);
    cuts.forEach((c, n) => {
      const d = Math.abs(seen - n);
      const v = clamp((0.2 - d) / 0.07);
      c.style.visibility = v > 0 ? 'visible' : 'hidden';
      c.style.clipPath = parts[n].classList.contains('r') ? `inset(0 0 0 ${(1 - ease(v)) * 100}%)` : `inset(0 ${(1 - ease(v)) * 100}% 0 0)`;
    });
  }
  if (new URLSearchParams(location.search).has('step')) window.step = (w) => { for (let i = 0; i < 2; i += 1) { dirty = 9; draw(5000 + i * 16, w); } };
  else { const loop = (ms) => { requestAnimationFrame(loop); if (!document.hidden) draw(ms); }; requestAnimationFrame(loop); }
}
start();

// ---- Price a job: how many fit on a 100 x 70 cm sheet, and what that costs. ----
const kinds = { card: ['business cards', 85, 55, 0], post: ['postcards', 148, 105, 0], label: ['round labels', 60, 60, 1], box: ['small boxes', 270, 190, 2], a3: ['A3 posters', 420, 297, 0] };
const im = $('#im').getContext('2d');
const amount = () => { const v = 25 * 400 ** (Number($('#q').value) / 100); const r = v < 100 ? 25 : v < 1000 ? 50 : 250; return Math.max(25, Math.round(v / r) * r); };
let shownUp = 0; let raf = 0;
function price() {
  const [name, w, h, shape] = kinds[document.querySelector('[name=k]:checked').value];
  const n = Number(document.querySelector('[name=n]:checked').value);
  const q = amount();
  const g = 4;
  const fit = (a, b) => [Math.floor((980 + g) / (a + g)), Math.floor((670 + g) / (b + g))];
  let [cx, cy] = fit(w, h); let pw = w; let ph = h;
  const turned = fit(h, w);
  if (turned[0] * turned[1] > cx * cy) { [cx, cy] = turned; pw = h; ph = w; }
  const up = cx * cy;
  const sheets = Math.ceil(q / up) + 20;
  const cost = Math.round(28 + n * 14 + sheets * (0.34 + n * 0.06) + (shape ? 45 : 0) + (shape === 2 ? q * 0.11 : q * 0.004));
  $('#qo').textContent = q.toLocaleString('en');
  $('#say').innerHTML = `<b>${up}</b> on each sheet, <b>${sheets.toLocaleString('en')}</b> sheets through the press, 20 of them to set the colour.`;
  $('#cost').textContent = `€${cost.toLocaleString('en')}`;
  $('#copy').dataset.t = `${q} ${name}, ${n} ${n === 1 ? 'ink' : 'inks'}, ${w} x ${h} mm. ${up} on a sheet, ${sheets} sheets. About €${cost}.`;
  cancelAnimationFrame(raf);
  const t0 = performance.now();
  const paint = (now) => {
    const k = still ? 1 : clamp((now - t0) / 700);
    im.setTransform(1.2, 0, 0, 1.2, 0, 0);
    im.globalCompositeOperation = 'source-over';
    im.fillStyle = '#f8f7f2'; im.fillRect(0, 0, 1000, 700);
    im.strokeStyle = '#1d1a1b'; im.lineWidth = 3; im.strokeRect(1.5, 1.5, 997, 697);
    const x0 = (1000 - cx * (pw + g) + g) / 2; const y0 = (686 - cy * (ph + g) + g) / 2;
    im.globalCompositeOperation = 'multiply';
    const inks = n === 1 ? ['#1d1a1b'] : n === 2 ? ['#e4007d', '#1d1a1b'] : ['#ffe600', '#e4007d', '#009ee0', '#1d1a1b'];
    inks.forEach((c, j) => {
      const go = clamp(k * 1.7 - j * 0.23);
      const lim = go * 1100;
      const slipx = (1 - ease(k)) * [9, -7, 5, 0][j];
      im.fillStyle = c;
      for (let y = 0; y < cy; y += 1) for (let x = 0; x < cx; x += 1) {
        const X = x0 + x * (pw + g) + slipx; const Y = y0 + y * (ph + g);
        if (X > lim) continue;
        const m = Math.min(pw, ph);
        im.beginPath();
        if (c === '#1d1a1b') { im.rect(X + pw * 0.1, Y + ph * 0.76, pw * 0.5, Math.max(2, ph * 0.045)); im.rect(X + pw * 0.1, Y + ph * 0.86, pw * 0.34, Math.max(2, ph * 0.045)); if (n === 1) im.arc(X + pw * 0.5, Y + ph * 0.4, m * 0.24, 0, 7); }
        else im.arc(X + pw * [0.42, 0.58, 0.5][j % 3], Y + ph * [0.3, 0.34, 0.5][j % 3], m * 0.25, 0, 7);
        im.fill();
      }
    });
    im.globalCompositeOperation = 'source-over';
    im.strokeStyle = '#1d1a1b'; im.lineWidth = 0.8;
    for (let y = 0; y < cy; y += 1) for (let x = 0; x < cx; x += 1) {
      const X = x0 + x * (pw + g); const Y = y0 + y * (ph + g);
      im.beginPath(); if (shape === 1) im.arc(X + pw / 2, Y + ph / 2, pw / 2, 0, 7); else im.rect(X, Y, pw, ph);
      if (shape === 2) { im.moveTo(X + pw * 0.25, Y); im.lineTo(X + pw * 0.25, Y + ph); im.moveTo(X + pw * 0.75, Y); im.lineTo(X + pw * 0.75, Y + ph); im.moveTo(X, Y + ph * 0.7); im.lineTo(X + pw, Y + ph * 0.7); }
      im.stroke();
    }
    ['#009ee0', '#e4007d', '#ffe600', '#1d1a1b'].forEach((c, j) => { im.fillStyle = c; for (let x = 0; x < 8; x += 1) im.fillRect(30 + (x * 4 + j) * 29.4, 686, 26, 8); });
    if (k < 1) raf = requestAnimationFrame(paint);
  };
  raf = requestAnimationFrame(paint);
}
$('#f').addEventListener('input', price);
price();
$('#copy').addEventListener('click', async (e) => {
  try { await navigator.clipboard.writeText(e.target.dataset.t); e.target.textContent = 'Copied'; } catch (error) { e.target.textContent = e.target.dataset.t; }
  setTimeout(() => { e.target.textContent = 'Copy this job'; }, 2500);
});
