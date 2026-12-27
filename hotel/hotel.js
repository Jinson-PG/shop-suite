// Hotel Vinte: the front of the hotel is the booking form. One window, one room.
const $ = (s) => document.querySelector(s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hash = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

const KINDS = [
  ['Green room', 'Wide bed, balcony, lamps you can reach', 118, 2], ['Lilac room', 'Morning sun and a rug for cold feet', 124, 2], ['Attic room', 'Low roof, thick walls, the quietest bed', 98, 2], ['Plain room', 'White sheets and nothing to dust', 86, 1],
  ['Alcove room', 'The bed has its own small house', 109, 2], ['Lamp room', 'For people who read until two', 102, 2], ['Long room', 'Sofa, table and a bed round the corner', 156, 4], ['Bath room', 'A copper bath by the window, bed next door', 178, 2], ['White room', 'One bed, one lamp, one flower', 79, 1], ['Fire room', 'A real fire. We bring the wood', 164, 3],
];
const PLAN = [2, 5, 9, 0, 6, 2, 8, 1, 4, 7, 3, 5, 0, 6, 8, 1, 3, 9, 4, 7];
const CLOTH = ['#e9e0cc', '#c9861f', '#9d3424', '#e9e0cc', '#3f6b54', '#d8c9a5', '#26437c', '#e9e0cc', '#b9566a', '#d9a441'];
const WHO = [
  '<path d="M38 100V62c-9-4-12-10-10-22 1-7 7-10 12-11-5-4-6-15 3-18 10-3 16 5 13 14-1 3-2 4-4 5 8 2 12 8 12 16v54z"/>',
  '<path d="M20 100c-3-22 2-34 14-40-2-6-3-14-1-20l6 6c4-1 7-1 11 0l6-6c2 7 1 14-2 20 10 8 14 20 12 40h8c6-2 6-12 2-16 8 3 9 18-2 20z"/>',
  '<path d="M44 100V56h4v44zM28 56l8-28h20l8 28zM66 100V84h20v16zM75 84c-10-6-12-18-8-24 5 6 8 10 9 18 1-9 6-14 12-16 1 10-4 18-10 22z"/>',
  '<path d="M20 100V70c-6-4-7-16 2-20-5-5-3-15 5-15s11 9 5 15c6 2 9 5 14 8 5-3 8-6 14-8-5-6-2-16 6-15s9 11 4 15c8 5 7 15 2 20v30H56V76H36v24z"/>',
];
const rooms = PLAN.map((k, i) => ({ no: i + 1, kind: k, floor: Math.floor(i / 7) }));
const mine = (() => { try { return JSON.parse(localStorage.getItem('vinte') || '[]'); } catch (e) { return []; } })();
const DAY = 864e5;
const today = new Date(); today.setHours(12, 0, 0, 0);
const dayNo = (d) => Math.round((today.getTime() - new Date(2026, 0, 1, 12).getTime()) / DAY) + d;
const taken = (r, d) => { // Guests stay a few nights at a time.
  const n = dayNo(d); const len = 2 + Math.floor(hash(r.no) * 4); const slot = Math.floor((n + r.no * 3) / len);
  return hash(slot * 31 + r.no * 7.3) < 0.46 || mine.some((m) => m.no === r.no && n >= m.from && n < m.to);
};
const state = { day: 0, nights: 2, guests: 2, room: null };
const free = (r) => { for (let i = 0; i < state.nights; i += 1) if (taken(r, state.day + i)) return false; return true; };
const fits = (r) => KINDS[r.kind][3] >= state.guests;

// ---- The windows ----
const grid = $('#grid');
rooms.forEach((r, i) => {
  if (i === 17) grid.insertAdjacentHTML('beforeend', '<div class="door" aria-hidden="true"><i></i></div>');
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'w shut';
  b.style.setProperty('--cloth', CLOTH[(i * 3 + r.kind) % CLOTH.length]); b.style.setProperty('--t', `${(hash(i) * 0.5).toFixed(2)}s`); b.style.setProperty('--a', `${-hash(i + 40) * 14}s`);
  b.innerHTML = `<span class="p"><img src="t${r.kind}.webp" alt="" ${i % 3 === 1 ? 'style="scale:-1 1"' : ''}><svg class="who" viewBox="0 0 100 100">${WHO[i % 4]}</svg><span class="c"></span><span class="c"></span><span class="lit"></span><span class="bars"></span></span><span class="no">${r.no}</span>`;
  const c = b.querySelectorAll('.c'); c[0].classList.add('l'); c[1].classList.add('r');
  b.addEventListener('click', () => enter(r));
  r.el = b; grid.append(b);
});
const fmt = (d, o = { weekday: 'short', day: 'numeric', month: 'long' }) => new Date(today.getTime() + d * DAY).toLocaleDateString('en-GB', o);
function refresh() {
  let n = 0;
  rooms.forEach((r) => {
    const f = free(r); const ok = f && fits(r); if (ok) n += 1;
    const own = mine.find((m) => m.no === r.no && dayNo(state.day) >= m.from && dayNo(state.day) < m.to);
    r.el.classList.toggle('free', ok); r.el.classList.toggle('shut', !ok); r.el.classList.toggle('home', !f && (own || hash(r.no * 9 + dayNo(state.day)) > 0.3)); r.el.classList.toggle('small', f && !fits(r));
    r.el.setAttribute('aria-disabled', String(!ok));
    r.el.setAttribute('aria-label', `Room ${r.no}, ${KINDS[r.kind][0]}, ${ok ? `free, €${KINDS[r.kind][2]} a night` : f ? `free, but only for ${KINDS[r.kind][3]}` : 'taken'}`);
    r.el.title = ok ? `${KINDS[r.kind][0]}, €${KINDS[r.kind][2]} a night` : f ? `Room for ${KINDS[r.kind][3]} only` : 'Someone is staying here';
    let flag = r.el.querySelector('.flag');
    if (own && !flag) { flag = document.createElement('span'); flag.className = 'flag'; r.el.append(flag); }
    if (flag) { if (own) flag.textContent = own.who; else flag.remove(); }
  });
  $('#date').textContent = state.day === 0 ? 'Tonight' : fmt(state.day);
  $('#free').textContent = n ? `${n} ${n === 1 ? 'window is' : 'windows are'} open` : 'All curtains are closed';
  $('#nights').textContent = state.nights; $('#guests').textContent = state.guests;
}

// ---- Days go by as the sun is dragged. ----
const slider = $('#d');
let shown = 0; let aim = 0; let holding = false;
slider.addEventListener('input', () => { aim = Number(slider.value); holding = true; const d = Math.round(aim); if (d !== state.day) { state.day = d; refresh(); } });
slider.addEventListener('change', () => { holding = false; aim = Math.round(Number(slider.value)); slider.value = aim; state.day = aim; refresh(); });
const go = (v) => { aim = clamp(Math.round(aim) + v, 0, 60); slider.value = aim; state.day = aim; refresh(); };
slider.addEventListener('keydown', (e) => { const v = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (v) { e.preventDefault(); go(v); } });
$('#prev').onclick = () => go(-1); $('#next').onclick = () => go(1);
document.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.k; state[k] = clamp(state[k] + Number(b.dataset.v), 1, k === 'nights' ? 7 : 4); refresh(); }));

const sky = $('#sky'); const s = sky.getContext('2d');
const stars = Array.from({ length: 130 }, (_, i) => [hash(i + 300), hash(i + 700) * 0.8, 0.5 + hash(i + 900) * 1.4]);
// Colour of the sky through one day: evening, night, dawn, noon, evening.
const TINT = [[0, [239, 151, 92], [70, 84, 140]], [0.14, [60, 58, 104], [20, 26, 66]], [0.3, [22, 30, 72], [8, 12, 36]], [0.48, [246, 190, 150], [110, 140, 190]], [0.62, [190, 220, 236], [84, 156, 212]], [0.84, [214, 226, 224], [92, 158, 206]], [1, [239, 151, 92], [70, 84, 140]]];
let mx = 0; let my = 0;
addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; root.style.setProperty('--px', `${-mx * 2.4}%`); root.style.setProperty('--py', `${-my * 2}%`); });
let lastKey = '';
function drawSky(v) {
  const t = ((v % 1) + 1) % 1; // 0 is the evening of each day
  const W = sky.width; const H = sky.height;
  const key = `${t.toFixed(3)}${W}`; if (key === lastKey) return; lastKey = key;
  const j = Math.max(1, TINT.findIndex((c) => c[0] >= t)); const a = TINT[j - 1]; const b = TINT[j]; const k = (t - a[0]) / (b[0] - a[0] || 1);
  const col = (n) => `rgb(${a[n].map((c, i) => Math.round(mix(c, b[n][i], k))).join(',')})`;
  const g = s.createLinearGradient(0, 0, 0, H * 0.6); g.addColorStop(0, col(2)); g.addColorStop(1, col(1)); s.fillStyle = g; s.fillRect(0, 0, W, H);
  const dark = clamp(1 - Math.abs(t - 0.27) / 0.22) ** 0.6 || 0;
  s.fillStyle = `rgba(255,250,230,${dark})`; stars.forEach(([x, y, r]) => { s.beginPath(); s.arc(x * W, y * H, r * W / 1500, 0, 7); s.fill(); });
  const orb = (u, moon) => { if (u < -0.1 || u > 1.1) return; const x = mix(-0.05, 1.05, u) * W; const y = H * 0.42 - Math.sin(u * Math.PI) * H * 0.26; const r = Math.max(26, W * 0.022); s.fillStyle = moon ? '#f3eedb' : '#ffd75e'; s.beginPath(); s.arc(x, y, r, 0, 7); s.fill(); if (moon) { s.fillStyle = col(2); s.beginPath(); s.arc(x + r * 0.45, y - r * 0.2, r * 0.86, 0, 7); s.fill(); } };
  orb((t - 0.48) / 0.56, false); orb((t + 0.04) / 0.5, true);
  root.style.setProperty('--night', clamp(Math.max(dark * 1.05, t < 0.1 ? 0.62 + t * 3 : 0, t > 0.93 ? (t - 0.93) * 8.8 : 0)).toFixed(3));
}
function loop() {
  requestAnimationFrame(loop);
  const want = aim; const gap = want - shown;
  if (still) shown = want; else shown += Math.abs(gap) < 0.001 ? gap : clamp(gap * 0.11, -0.4, 0.4);
  if (scrollY < innerHeight) drawSky(shown);
}

// ---- Tiles, painted by hand: no two blues are the same and a few were replaced. ----
function tiles() {
  const f = $('#front'); const W = f.clientWidth; const H = f.clientHeight; const d = Math.min(devicePixelRatio || 1, 2);
  const c = document.createElement('canvas'); c.width = W * d; c.height = H * d; const g = c.getContext('2d'); g.scale(d, d);
  const T = innerWidth < 821 ? 26 : 37;
  g.fillStyle = '#a9a28f'; g.fillRect(0, 0, W, H);
  for (let y = 0, j = 0; y < H; y += T, j += 1) for (let x = (W % T) / 2 - T, i = 0; x < W; x += T, i += 1) {
    const h = hash(i * 57 + j * 131); const odd = h > 0.982; const u = T - 1.3;
    g.save(); g.translate(x + T / 2, y + T / 2); g.rotate((hash(i + j * 9) - 0.5) * 0.012); g.rotate(((i % 2) + (j % 2) * 2 === 3 ? 2 : (i % 2) + (j % 2) * (i % 2 ? 1 : 3)) * Math.PI / 2);
    g.fillStyle = `hsl(${44 + h * 8},${30 + h * 14}%,${89 + h * 6}%)`; g.fillRect(-u / 2, -u / 2, u, u);
    g.beginPath(); g.rect(-u / 2, -u / 2, u, u); g.clip();
    const blue = `hsla(${214 + h * 9},${62 + h * 12}%,${34 + h * 13}%,${0.8 + h * 0.2})`;
    if (odd) { g.fillStyle = h > 0.991 ? '#d9a41b' : blue; g.beginPath(); g.arc(0, 0, u * 0.3, 0, 7); g.fill(); g.fillStyle = '#f2ecda'; g.beginPath(); g.arc(0, 0, u * 0.17, 0, 7); g.fill(); } else {
      const q = u / 2; g.fillStyle = blue; g.strokeStyle = blue;
      g.beginPath(); g.moveTo(-q, -q); g.quadraticCurveTo(q * 0.15, -q * 0.75, q * 0.62, q * 0.62); g.quadraticCurveTo(-q * 0.75, q * 0.15, -q, -q); g.fill(); // leaf
      g.lineWidth = u * 0.055; g.beginPath(); g.arc(q, q, u * 0.3, Math.PI, Math.PI * 1.5); g.stroke();
      g.beginPath(); g.arc(-q, q, u * 0.36, -Math.PI / 2, 0); g.stroke(); g.beginPath(); g.arc(q, -q, u * 0.36, Math.PI / 2, Math.PI); g.stroke();
      g.fillStyle = '#dca51d'; g.beginPath(); g.arc(q, q, u * 0.17, 0, 7); g.fill(); g.beginPath(); g.arc(-q, q, u * 0.12, 0, 7); g.fill(); g.beginPath(); g.arc(q, -q, u * 0.12, 0, 7); g.fill();
      g.strokeStyle = 'rgba(250,246,232,.85)'; g.lineWidth = u * 0.045; g.beginPath(); g.moveTo(-q * 0.72, -q * 0.72); g.quadraticCurveTo(-q * 0.1, -q * 0.2, q * 0.34, q * 0.34); g.stroke();
    }
    const gl = g.createLinearGradient(-u / 2, -u / 2, u / 2, u / 2); gl.addColorStop(0, `rgba(255,255,255,${0.12 + h * 0.2})`); gl.addColorStop(0.5, 'rgba(255,255,255,0)'); gl.addColorStop(1, `rgba(20,20,60,${0.1 + h * 0.08})`); g.fillStyle = gl; g.fillRect(-u / 2, -u / 2, u, u);
    if (h < 0.02) { g.strokeStyle = 'rgba(60,50,40,.6)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-u / 2, -u * 0.1); g.lineTo(-u * 0.1, u * 0.06); g.lineTo(u * 0.1, -u * 0.04); g.lineTo(u / 2, u * 0.3); g.stroke(); }
    g.restore();
  }
  c.toBlob((b) => { const old = f.dataset.u; const url = URL.createObjectURL(b); f.style.backgroundImage = `url(${url})`; f.dataset.u = url; if (old) setTimeout(() => URL.revokeObjectURL(old), 500); });
}
let wide = 0;
function size() { const d = Math.min(devicePixelRatio || 1, 1.5); sky.width = sky.clientWidth * d; sky.height = sky.clientHeight * d; lastKey = ''; if (innerWidth !== wide) { wide = innerWidth; tiles(); } }
addEventListener('resize', size);

// ---- In through the window ----
const inside = $('#inside'); const house = $('#house');
const cost = () => { const [, , p] = KINDS[state.room.kind]; const bed = p * state.nights; const food = $('#bf').checked ? 12 * state.guests * state.nights : 0; return { bed, food, all: bed + food, p }; };
const bill = () => { const c = cost(); $('#bill').innerHTML = `<dt>${state.nights} ${state.nights === 1 ? 'night' : 'nights'} at €${c.p}</dt><dd>€${c.bed}</dd>${c.food ? `<dt>Breakfast for ${state.guests}</dt><dd>€${c.food}</dd>` : ''}<dt class="t">Total</dt><dd class="t">€${c.all}</dd>`; };
function enter(r) {
  if (r.el.classList.contains('shut')) { r.el.animate([{ translate: '0' }, { translate: '-4px' }, { translate: '4px' }, { translate: '0' }], 220); return; }
  state.room = r; const [name, text] = KINDS[r.kind];
  $('#photo').src = `r${r.kind}.webp`; $('#photo').alt = name;
  $('#rn').textContent = `${r.no}. ${name}`; $('#rt').textContent = `${text}. ${fmt(state.day, { day: 'numeric', month: 'long' })} to ${fmt(state.day + state.nights, { day: 'numeric', month: 'long' })}.`;
  bill(); $('#book').hidden = false; $('#hook').hidden = true;
  const b = r.el.querySelector('.p').getBoundingClientRect(); const H = house.getBoundingClientRect();
  inside.style.transition = 'none'; inside.style.setProperty('--c', `${b.top}px ${innerWidth - b.right}px ${innerHeight - b.bottom}px ${b.left}px`); void inside.offsetWidth; inside.style.transition = '';
  const k = Math.max(innerWidth / b.width, innerHeight / b.height);
  house.style.transformOrigin = `${b.left + b.width / 2 - H.left}px ${b.top + b.height / 2 - H.top}px`;
  house.style.transform = `translateX(-50%) translate(${innerWidth / 2 - b.left - b.width / 2}px,${innerHeight / 2 - b.top - b.height / 2}px) scale(${Math.min(k, 9)})`;
  inside.classList.add('in'); inside.setAttribute('aria-hidden', 'false'); document.body.style.overflow = 'hidden';
  setTimeout(() => $('#out').focus({ preventScroll: true }), 1250);
}
function leave() {
  const r = state.room; if (!r) return;
  inside.classList.remove('in'); inside.setAttribute('aria-hidden', 'true'); house.style.transform = ''; document.body.style.overflow = ''; state.room = null; swing.on = false;
  r.el.focus({ preventScroll: true }); setTimeout(refresh, 700);
}
$('#out').onclick = leave; $('#home').onclick = leave; $('#bf').onchange = bill;
addEventListener('keydown', (e) => { if (e.key === 'Escape') leave(); });
const swing = { on: false, a: 0, v: 0, y: -520, vy: 0, t: 0, tv: 0 };
const key = $('#key'); const tag = $('#tag');
function sway(last) {
  if (!swing.on) return;
  const now = performance.now(); const dt = Math.min(0.03, (now - last) / 1000 || 0.016);
  swing.vy += (-swing.y * 95 - swing.vy * 11) * dt; swing.y += swing.vy * dt;
  swing.v += (-swing.a * 26 - swing.v * 0.75) * dt; swing.a += swing.v * dt;
  swing.tv += ((-swing.a * 0.9 - swing.t) * 60 - swing.tv * 3.2) * dt; swing.t += swing.tv * dt;
  key.style.transform = `translateY(${swing.y}px) rotate(${swing.a}rad)`; tag.style.transform = `rotate(${0.3 + swing.t}rad)`;
  requestAnimationFrame(() => sway(now));
}
let grab = null;
key.addEventListener('pointerdown', (e) => { grab = e.clientX; key.setPointerCapture(e.pointerId); });
key.addEventListener('pointermove', (e) => { if (grab !== null) { swing.v += (grab - e.clientX) * 0.012; grab = e.clientX; } });
key.addEventListener('pointerup', () => { grab = null; });
let last;
$('#book').addEventListener('submit', (e) => {
  e.preventDefault(); const r = state.room; const who = $('#who').value.trim(); if (!who) return;
  last = { no: r.no, who, from: dayNo(state.day), to: dayNo(state.day + state.nights), day: state.day, nights: state.nights, all: cost().all };
  mine.push(last); try { localStorage.setItem('vinte', JSON.stringify(mine.slice(-10))); } catch (x) { /* private window */ }
  tag.innerHTML = `<b>${r.no}</b><span>Hotel Vinte<br>Lisboa</span>`;
  $('#done h2').textContent = `${r.no} is yours, ${who}`; $('#done p').textContent = `${fmt(last.day)} to ${fmt(last.day + last.nights)}, €${last.all}. Your name is hanging from the window. Come any time after two.`;
  $('#book').hidden = true; $('#hook').hidden = false;
  Object.assign(swing, { on: true, a: 0.5, v: 0, y: still ? 0 : -560, vy: 0, t: 0, tv: 0 }); sway(performance.now()); $('#ics').focus({ preventScroll: true });
});
$('#ics').onclick = () => {
  const f = (d) => { const x = new Date(today.getTime() + d * DAY); return `${x.getFullYear()}${String(x.getMonth() + 1).padStart(2, '0')}${String(x.getDate()).padStart(2, '0')}`; };
  const t = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hotel Vinte//EN', 'BEGIN:VEVENT', `UID:${last.no}-${last.from}@vinte`, `DTSTAMP:${f(0)}T120000Z`, `DTSTART;VALUE=DATE:${f(last.day)}`, `DTEND;VALUE=DATE:${f(last.day + last.nights)}`, `SUMMARY:Hotel Vinte, room ${last.no} (sample booking)`, 'LOCATION:Lisbon', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/calendar' })); a.download = 'hotel-vinte.ics'; a.click();
};
size(); refresh(); requestAnimationFrame(loop);
