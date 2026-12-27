// One photo of a loaf, cut live on a canvas. The number of slices is the order.
const $ = (s) => document.querySelector(s);
const c = $('#c'); const g = c.getContext('2d'); const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const CUTS = { Whole: 1, Thick: 6, Medium: 10, Thin: 16 }; const SIZE = { 'Full loaf': 1, 'Half loaf': 0.5 };
const st = { cut: 'Whole', size: 'Full loaf' };
const loaf = new Image(); const crumb = document.createElement('canvas');
let slices = []; let W = 0; let H = 0; let small = false; let running = false; let gone = false;
const hash = (n) => { const x = Math.sin(n * 91.7 + 4.1) * 43758.5; return x - Math.floor(x); };
function cut() { // Each slice keeps where it was, so changing your mind closes the loaf and cuts it again.
  const n = CUTS[st.cut]; const now = performance.now(); slices = [];
  for (let i = 0; i < n; i += 1) { const a = i / n; const b = (i + 1) / n; slices.push({ a: i ? a + (hash(i + n) - 0.5) * 0.012 : 0, b, x: 0, y: 0, r: 0, v: 0, at: now + (calm ? 0 : 120 + i * (620 / n)), i }); }
  slices.forEach((s, i) => { if (slices[i + 1]) s.b = slices[i + 1].a; }); go();
}
function goals(s, n) {
  const mid = (s.i - (n - 1) / 2); const air = n === 1 ? 0 : [0, 0.21, 0.2, 0.17][Object.keys(CUTS).indexOf(st.cut)] / n;
  let x = mid * air; let y = (hash(s.i * 3 + n) - 0.5) * 0.022 * (n > 1); let r = (hash(s.i * 7 + n) - 0.5) * 0.05 * (n > 1);
  const half = SIZE[st.size] < 1; if (half) { if ((s.a + s.b) / 2 > 0.5 || n === 1) { if (n > 1) x += 1.9; } else x += small ? 0.24 : 0.25; }
  if (gone) x -= 3; return { x, y, r };
}
function draw() {
  const now = performance.now(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
  const d = c.width / W; const iw = loaf.width; const ih = loaf.height; const n = slices.length;
  const room = small ? { w: W * 0.8, h: H * 0.4, y: H * (H < 720 ? 0.47 : 0.44) } : { w: W * 0.52, h: H * 0.66, y: H * 0.5 };
  const k = Math.min(room.w / iw, room.h / ih); const L = iw * k; const T = ih * k; let moving = false;
  g.setTransform(d, 0, 0, d, 0, 0); const half = SIZE[st.size] < 1 && n === 1;
  slices.forEach((s) => {
    const to = now < s.at ? { x: 0, y: 0, r: 0 } : goals(s, n); const f = calm ? 1 : 0.12;
    s.x += (to.x - s.x) * f; s.y += (to.y - s.y) * f; s.r += (to.r - s.r) * f;
    if (now < s.at || Math.abs(to.x - s.x) > 0.0006) moving = true;
    const b = half ? 0.52 : s.b; const sx = s.a * iw; const sw = (b - s.a) * iw; const x = (small ? W * 0.5 : W * 0.53) - L / 2 + (s.x + (half ? 0.24 : 0)) * L; const y = room.y - T / 2 + s.y * L;
    g.save(); g.translate(x + (s.a + b) / 2 * L, y + T / 2); g.rotate(s.r); g.translate(-sw * k / 2, -T / 2);
    const face = s.b < 0.999 || half ? Math.max(3, L * 0.011) : 0;
    g.shadowColor = 'rgba(28,44,62,.5)'; g.shadowBlur = 22 * d; g.shadowOffsetX = 5 * d; g.shadowOffsetY = 15 * d;
    g.drawImage(crumb, sx, 0, sw, ih, face, T * 0.012, sw * k, T * 0.976); g.shadowColor = 'transparent';
    g.drawImage(loaf, sx, 0, sw, ih, 0, 0, sw * k, T); g.restore();
  });
  running = moving; if (moving) requestAnimationFrame(draw);
}
function go() { if (!running && loaf.complete && loaf.width) { running = true; requestAnimationFrame(draw); } }
function size() { W = c.clientWidth; H = c.clientHeight; small = W < 821; const d = Math.min(2, devicePixelRatio || 1); c.width = W * d; c.height = H * d; go(); }
const day = (() => { const d = new Date(); do d.setDate(d.getDate() + 1); while (d.getDay() < 2); return d.toLocaleDateString('en-GB', { weekday: 'long' }); })();
function write() {
  document.querySelectorAll('.pick button').forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === st.cut || b.textContent === st.size)));
  const n = CUTS[st.cut]; const h = SIZE[st.size]; $('#sum').textContent = `${n === 1 ? 'Not sliced' : `${n * h} slices`}, ready ${day}`; $('#price').textContent = `€${(4.8 * (h < 1 ? 0.55 : 1)).toFixed(2)}`;
}
const add = (box, o, key) => Object.keys(o).forEach((t) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => { st[key] = t; $('#o').hidden = false; $('#ok').hidden = true; gone = false; write(); if (key === 'cut') cut(); else { slices.forEach((s) => { s.at = 0; }); go(); } }; $(box).append(b); });
add('#how', CUTS, 'cut'); add('#size', SIZE, 'size'); write();
$('#o').addEventListener('submit', (e) => { e.preventDefault(); $('#o').hidden = true; $('#ok').hidden = false; $('#ok').textContent = `It is behind the counter on ${day}, in paper, with string. Pay when you come.`; gone = true; slices.forEach((s) => { s.at = performance.now() + s.i * 35; }); go(); });
loaf.onload = () => { // The inside of the bread: the same outline, filled with crumb.
  crumb.width = loaf.width; crumb.height = loaf.height; const k = crumb.getContext('2d'); k.drawImage(loaf, 0, 0); k.globalCompositeOperation = 'source-in'; k.fillStyle = '#ecd9b4'; k.fillRect(0, 0, crumb.width, crumb.height); k.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 2600; i += 1) { k.fillStyle = i % 3 ? 'rgba(178,136,84,.4)' : 'rgba(255,247,226,.7)'; k.beginPath(); k.ellipse(hash(i) * crumb.width, hash(i + 5e3) * crumb.height, 1 + hash(i + 9) * 5, 1 + hash(i + 77) * 4, hash(i) * 3, 0, 7); k.fill(); }
  size(); cut(); if (!calm) setTimeout(() => { if (st.cut === 'Whole' && !gone) { st.cut = 'Medium'; write(); cut(); } }, 1300);
};
loaf.src = 'loaf.webp'; addEventListener('resize', size);
