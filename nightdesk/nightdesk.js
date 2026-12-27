const $ = (s) => document.querySelector(s); const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const cv = $('#sky'); const c = cv.getContext('2d'); const moon = $('#moon'); const END = 540; const RING = 312; const SLEEP = 336; const DAWN = 470;
const WORDS = ['disk 71%', 'login failed', 'retry 3', 'cpu 82%', 'slow query', 'ping lost', 'queue 140', 'backup ok', 'cert 20d', '404 x 12', 'memory 77%', 'cache miss', 'timeout', 'job late', 'node 4 back', 'latency 900'];
let W = 0; let H = 0; let t = 70; let hold = 0; let goal = null; let drops = []; let bits = []; let real = null; let small = false; let day = null;
const mix = (a, b, k) => { const p = (h) => (h[0] === '#' ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) : h.match(/\d+/g).map(Number)); const x = p(a); const y = p(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join()})`; };
const ease = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const hhmm = (m) => { const v = (22 * 60 + Math.floor(m)) % 1440; return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`; };
let hs = {}; const stars = Array.from({ length: 130 }, (_, i) => [((i * 127.1) % 97) / 97, ((i * 311.7) % 89) / 89, (i % 5) / 5]);
function size() {
  const b = cv.getBoundingClientRect(); const d = Math.min(devicePixelRatio, 2); W = b.width; H = b.height; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); small = W < 821;
  const w = small ? W * 0.86 : Math.min(W * 0.46, H * 0.86); const x = small ? W * 0.07 : W - w - W * 0.05; const g = H - (small ? 64 : 74); const h = w * 0.40; hs = { x, w, g, h, top: g - h, peak: g - h - w * 0.30, cx: x + w / 2, u: w / 100 };
}
const roofY = (x) => { const k = Math.abs(x - hs.cx) / (hs.w * 0.56); return k > 1 ? null : hs.peak + (hs.top - hs.peak) * k * 1.12; };
const spot = (m) => { const k = m / END; const x = W * (0.07 + 0.86 * k); const base = small ? 128 : H * 0.30; const lift = small ? 26 : H * 0.17; return [x, base - Math.sin(k * Math.PI) * lift]; };
function spawn(top) { const f = small ? 12 : 14; drops.push({ s: WORDS[Math.floor(Math.random() * WORDS.length)], x: (small ? 0 : W * 0.40) + Math.random() * (small ? W : W * 0.6), y: top ? -20 : Math.random() * H * 0.3, v: 90 + Math.random() * 90, f, a: small ? 0.42 : 0.75 }); }
function box(x, y, w, h, r, f) { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }
function draw(now, dt) {
  const dk = ease(DAWN - 90, END - 20, t); const mid = Math.sin(dk * Math.PI);
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, mix('#101219', '#bcdcf2', dk)); g.addColorStop(0.62, mix('#1c2130', '#e9f3fa', dk)); g.addColorStop(1, mix('#252b3b', '#fbf4ea', dk)); c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (mid > 0.02) { const q = c.createRadialGradient(W * 0.9, H * 0.55, 0, W * 0.9, H * 0.55, W * 0.7); q.addColorStop(0, `rgba(255,157,88,${0.55 * mid})`); q.addColorStop(1, 'rgba(255,157,88,0)'); c.fillStyle = q; c.fillRect(0, 0, W, H); }
  if (dk < 0.7) for (const [a, b, k] of stars) { c.globalAlpha = (1 - dk / 0.7) * (0.25 + 0.6 * k) * (0.8 + 0.2 * Math.sin(now / 900 + k * 30)); c.fillStyle = '#fff'; c.fillRect(a * W, b * H * 0.62, 1.6, 1.6); } c.globalAlpha = 1;
  // the arc and the moon, which is the handle
  c.strokeStyle = dk > 0.5 ? 'rgba(20,22,27,.22)' : 'rgba(255,255,255,.2)'; c.lineWidth = 1.5; c.setLineDash([2, 9]); c.beginPath(); for (let i = 0; i <= 60; i += 1) { const p = spot(i * 9); if (i) c.lineTo(...p); else c.moveTo(...p); } c.stroke(); c.setLineDash([]);
  { const [x, y] = spot(t); const r = small ? 17 : 30; const s = ease(DAWN - 20, DAWN + 40, t); const q = c.createRadialGradient(x, y, r * 0.6, x, y, r * 4.5); q.addColorStop(0, s > 0.5 ? 'rgba(255,176,92,.6)' : 'rgba(235,238,255,.22)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(x - r * 5, y - r * 5, r * 10, r * 10); c.fillStyle = mix('#eef0f4', '#ffab4d', s); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); if (s < 1) { c.fillStyle = 'rgba(150,156,176,' + 0.4 * (1 - s) + ')'; for (const [a, b, e] of [[-0.3, -0.25, 0.26], [0.32, 0.2, 0.18], [-0.1, 0.45, 0.13]]) { c.beginPath(); c.arc(x + a * r, y + b * r, e * r, 0, 7); c.fill(); } } }
  // town behind
  const far = mix('#191d29', '#a9c3d6', dk); c.fillStyle = far; for (let i = 0; i < 15; i += 1) { const w = W / 12; const x = i * w * 0.86 - 20; const h = 42 + ((i * 53) % 46); c.beginPath(); c.moveTo(x, H); c.lineTo(x, hs.g - h); c.lineTo(x + w * 0.42, hs.g - h - 34); c.lineTo(x + w * 0.84, hs.g - h); c.lineTo(x + w * 0.84, H); c.fill(); if (i % 4 === 1 && dk < 0.4) { c.fillStyle = 'rgba(255,190,110,.35)'; c.fillRect(x + w * 0.3, hs.g - h + 14, 9, 12); c.fillStyle = far; } }
  c.fillStyle = mix('#0f1116', '#f7fafc', dk); c.fillRect(0, hs.g, W, H - hs.g);
  // alerts as rain
  const rate = t < DAWN ? (small ? 5 : 11) : 0; if (Math.random() < rate * dt) spawn(true);
  c.textAlign = 'center'; c.textBaseline = 'middle'; const col = dk > 0.5 ? '20,22,27' : '222,226,238';
  drops = drops.filter((d) => { d.y += d.v * dt; const r = roofY(d.x); if (r !== null && d.y > r - 8) { const side = Math.sign(d.x - hs.cx) || 1; for (const ch of d.s) if (ch !== ' ') bits.push({ ch, x: d.x + (Math.random() - 0.5) * 40, y: r - 6, vx: side * (30 + Math.random() * 70), vy: -30 - Math.random() * 60, a: 0.7 }); return false; } c.font = `400 ${d.f}px A,sans-serif`; c.fillStyle = `rgba(${col},${d.a * Math.min(1, Math.max(0, (hs.g - d.y) / 90), small ? Math.max(0, (d.y - H * 0.47) / 50) : 1)})`; c.fillText(d.s, d.x, d.y); return d.y < hs.g; });
  bits = bits.filter((b) => { b.vy += 260 * dt; b.x += b.vx * dt; b.y += b.vy * dt; const r = roofY(b.x); if (r !== null && b.y > r - 5) { b.y = r - 5; b.vy = 0; } b.a -= dt * 0.42; c.font = '400 12px A,sans-serif'; c.fillStyle = `rgba(${col},${Math.max(0, b.a)})`; c.fillText(b.ch, b.x, b.y); return b.a > 0 && b.y < hs.g; });
  // the house, cut open
  const { x, w, g: G, top, peak, cx, u } = hs; const up = ease(RING - 2, RING + 3, t) * (1 - ease(SLEEP - 6, SLEEP + 4, t)); const lit = Math.max(up, 0);
  const wall = mix(mix('#262c3b', '#d9a35f', lit * 0.82), '#fff6ea', dk); c.fillStyle = mix('#0a0c11', '#38404f', dk); c.fillRect(x - 1.4 * u, top - 1, w + 2.8 * u, G - top + 1); c.fillStyle = wall; c.fillRect(x + 0.6 * u, top + 1.2 * u, w - 1.2 * u, G - top - 2.6 * u);
  c.fillStyle = mix('#0a0c11', '#38404f', dk); c.beginPath(); c.moveTo(cx, peak); c.lineTo(cx + w * 0.56, top + 1.6 * u); c.lineTo(cx - w * 0.56, top + 1.6 * u); c.fill(); c.fillRect(cx + w * 0.24, peak - 1 * u, 6 * u, 17 * u);
  { const wx = x + 11 * u; const wy = top + 8 * u; box(wx - 1, wy - 1, 17 * u, 15 * u, 2, mix('#0a0c11', '#ffffff', dk)); const q = c.createLinearGradient(0, wy, 0, wy + 13 * u); q.addColorStop(0, mix('#222a40', '#a9d3f0', dk)); q.addColorStop(1, mix('#313b57', '#fbe3c6', dk)); c.fillStyle = q; c.fillRect(wx + u, wy + u, 7 * u, 12.6 * u); c.fillRect(wx + 8.8 * u, wy + u, 7 * u, 12.6 * u); }
  const fl = G - 1.4 * u; const wood = mix(mix('#3a2f2e', '#7a4a2a', lit), '#a86c40', dk); const bx = x + 32 * u;
  box(bx, fl - 17 * u, 2.6 * u, 17 * u, u, wood); box(bx + 46 * u, fl - 11 * u, 2.4 * u, 11 * u, u, wood); box(bx + 1 * u, fl - 6 * u, 46 * u, 2.6 * u, 0, wood); box(bx + 2 * u, fl - 9.4 * u, 44.5 * u, 4 * u, 1.6 * u, mix(mix('#5b6072', '#f3dfc0', lit), '#ffffff', dk)); box(bx + 2.8 * u, fl - 12.4 * u, 11 * u, 4 * u, 1.9 * u, mix(mix('#7d8295', '#fff2da', lit), '#ffffff', dk));
  const awake = Math.max(up, ease(END - 30, END - 8, t)); const br = calm ? 0 : Math.sin(now / 1300) * 0.35 * (1 - awake); const skin = mix(mix('#70594f', '#c98d63', lit), '#c98d63', dk); const hair = mix('#120f12', '#2c1c18', Math.max(lit, dk)); const quilt = mix(mix('#3d4a75', '#5469b0', lit), '#4a63b8', dk);
  c.save(); c.translate(bx + 15 * u, fl - 10 * u); c.rotate(-Math.PI / 2 * (1 - awake) + 0.02); box(-3.2 * u, -14 * u * awake - 1 * u, 6.4 * u, 15 * u * awake + 1 * u, 2.6 * u, mix(mix('#6c7288', '#f0e8dc', lit), '#f6efe4', dk)); c.translate(0, -3 * u - 13 * u * awake + (1 - awake) * -3 * u); c.fillStyle = skin; c.beginPath(); c.arc(0, -1 * u, 3.5 * u, 0, 7); c.fill(); c.fillStyle = hair; c.beginPath(); c.arc(-0.5 * u, -1.8 * u, 3.8 * u, Math.PI * 0.86, Math.PI * 1.98); c.fill(); c.beginPath(); c.arc(-3 * u, -0.4 * u, 1.7 * u, 0, 7); c.fill(); c.restore();
  c.fillStyle = quilt; c.beginPath(); c.moveTo(bx + 14 * u, fl - 7 * u); c.quadraticCurveTo(bx + 15 * u, fl - (15.4 + br) * u, bx + 23 * u, fl - (14.8 + br) * u); c.quadraticCurveTo(bx + 34 * u, fl - (14 + br * 0.6) * u, bx + 43 * u, fl - 12.6 * u); c.quadraticCurveTo(bx + 47 * u, fl - 12 * u, bx + 46.6 * u, fl - 5 * u); c.lineTo(bx + 14 * u, fl - 5 * u); c.fill();
  const tx = x + 14.5 * u; box(tx, fl - 11 * u, 13 * u, 1.7 * u, 0, wood); box(tx + 1.4 * u, fl - 10 * u, 1.5 * u, 10 * u, 0, wood); box(tx + 10 * u, fl - 10 * u, 1.5 * u, 10 * u, 0, wood);
  c.fillStyle = mix('#15171d', '#38404f', dk); c.fillRect(tx + 3.6 * u, fl - 19 * u, 0.9 * u, 8 * u); c.fillStyle = mix(mix('#4a4038', '#ffb35c', lit), '#f3b87a', dk * 0.7); c.beginPath(); c.moveTo(tx + 1.4 * u, fl - 17.6 * u); c.lineTo(tx + 6.8 * u, fl - 17.6 * u); c.lineTo(tx + 5.6 * u, fl - 23 * u); c.lineTo(tx + 2.6 * u, fl - 23 * u); c.fill();
  if (lit > 0.02) { const q = c.createRadialGradient(tx + 4 * u, fl - 19 * u, 0, tx + 4 * u, fl - 19 * u, 58 * u); q.addColorStop(0, `rgba(255,186,104,${0.75 * lit})`); q.addColorStop(1, 'rgba(255,157,66,0)'); c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.45; c.fillStyle = q; c.fillRect(x + 0.6 * u, top + 1.2 * u, w - 1.2 * u, G - top - 2.6 * u); c.restore(); }
  { const buzz = up > 0.05 && t < RING + 12 && !calm ? Math.sin(now / 22) * 0.35 * u : 0; box(tx + 7.4 * u + buzz, fl - 12.1 * u, 4.6 * u, 1.1 * u, 0.4 * u, up > 0.05 ? '#ff9d42' : '#0b0c10'); if (up > 0.05 || (t > RING - 6 && t < RING)) { const a = Math.max(up, 0.2); const s = small ? 15 : 19; c.font = `700 ${s}px A,sans-serif`; const m = 'Card payments failing'; const tw = c.measureText(m).width; const px = small ? cx : tx + 14 * u; const py = small ? top - 5 * u : fl - 30 * u; c.globalAlpha = a; box(px - tw / 2 - 14, py - s, tw + 28, s * 2, s, '#ff9d42'); c.fillStyle = '#14161b'; c.fillText(m, px, py + 1); c.globalAlpha = 1; } }
  // the one that is let through
  if (t > RING - 22 && t < RING) { const k = (t - RING + 22) / 22; c.font = `700 ${small ? 15 : 19}px A,sans-serif`; c.fillStyle = '#ff9d42'; c.fillText('payments down', cx - w * 0.2, -20 + (top + 12 * u) * k * k); }
}
function words() {
  const n = Math.round(412 * Math.min(1, t / (END - 40)) ** 0.92); const r = t >= RING ? 1 : 0; $('#clock').textContent = hhmm(t); $('#num').textContent = `${n} alerts read, ${r ? 'one phone call' : 'nobody woken'}`; moon.setAttribute('aria-valuetext', `${hhmm(t)}, ${n} alerts, ${r} calls`);
  const d = t > DAWN + 8; if (d !== day) { day = d; document.documentElement.classList.toggle('day', d); document.querySelector('meta[name=theme-color]').content = d ? '#f7fafc' : '#14161b'; $('#mode').textContent = d ? 'Back to night' : 'Skip to morning'; }
}
moon.addEventListener('input', () => { t = +moon.value; hold = 1e9; goal = null; words(); if (calm) draw(0, 0); });
$('#mode').addEventListener('click', () => { goal = day ? 60 : END; hold = 1e9; if (calm) { t = goal; goal = null; moon.value = t; words(); draw(0, 0); } });
let last = 0; let see = true; new IntersectionObserver(([e]) => { see = e.isIntersecting; }).observe(cv);
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!see && goal === null) return;
  if (goal !== null) { t += Math.sign(goal - t) * Math.min(Math.abs(goal - t), dt * 260); if (Math.abs(goal - t) < 0.5) { t = goal; goal = null; } moon.value = t; } else if (hold <= 0 && t < END) { t = Math.min(END, t + dt * (t > RING - 24 && t < SLEEP + 6 ? 7 : 13)); moon.value = t; }
  words(); draw(now, dt);
}
size(); addEventListener('resize', () => { size(); if (calm) draw(0, 0); }); words();
for (let i = 0; i < 260; i += 1) { if (i % (small ? 14 : 6) === 0) spawn(true); drops.forEach((d) => { d.y += d.v * 0.02; }); }
document.fonts.ready.then(() => { draw(0, 0.01); if (!calm) requestAnimationFrame(loop); });
window.night = { set: (v) => { t = v; goal = null; hold = 1e9; moon.value = v; words(); } };

// ---------- Prices ----------
const bill = (p) => document.querySelectorAll('thead b').forEach((b) => { b.innerHTML = `$${(+b.dataset[p]).toLocaleString('en-US')} <small>a ${p === 'm' ? 'month' : 'year'}</small>`; }); bill('m');
document.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => { document.querySelectorAll('[data-p]').forEach((o) => o.setAttribute('aria-pressed', o === b)); bill(b.dataset.p); }));
let plan = ''; document.querySelectorAll('[data-plan]').forEach((a) => a.addEventListener('click', () => { plan = a.dataset.plan; }));

// ---------- Demo ----------
let pickD = 0; let pickT = null; const days = []; { const d = new Date(); while (days.length < 5) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) days.push(new Date(d)); } }
const T = ['09:00', '09:30', '10:30', '11:00', '14:00', '14:30', '15:30', '16:00']; const gone = (d, i) => (d * 5 + i * 3) % 7 < 2;
$('#days').innerHTML = days.map((d, i) => `<button type="button" data-d="${i}" aria-pressed="${!i}">${d.toLocaleDateString('en-GB', { weekday: 'short' })}<b>${d.getDate()}</b>${d.toLocaleDateString('en-GB', { month: 'short' })}</button>`).join('');
const slots = () => { $('#times').innerHTML = T.map((x, i) => `<button type="button" data-t="${x}" aria-pressed="${x === pickT}" ${gone(pickD, i) ? 'disabled' : ''}>${x}</button>`).join(''); }; slots();
$('#days').addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (!b) return; pickD = +b.dataset.d; pickT = null; $('#days').querySelectorAll('button').forEach((o) => o.setAttribute('aria-pressed', o === b)); slots(); });
$('#times').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b) return; pickT = b.dataset.t; slots(); $(`[data-t="${pickT}"]`).focus(); });
$('#tz').textContent = `Times are in yours: ${Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/_/g, ' ')}.`;
$('#book').addEventListener('submit', (e) => { e.preventDefault(); const m = $('#mail').value.trim(); $('#ok').textContent = !pickT ? 'Pick a time first.' : !/^\S+@\S+\.\S+$/.test(m) ? 'That email does not look right.' : `${days[pickD].toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} at ${pickT}${plan ? `, about the ${plan} plan` : ''}. This is a sample, so nothing was really booked.`; if (pickT && !/^\S+@\S+\.\S+$/.test(m)) $('#mail').focus(); });
