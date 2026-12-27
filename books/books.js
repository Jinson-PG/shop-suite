// Next month as a wall calendar. Hale crosses off every day but one, and that one is yours.
const $ = (s) => document.querySelector(s);
const now = new Date(); const Y = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear(); const M = (now.getMonth() + 1) % 12;
const days = new Date(Y, M + 1, 0).getDate(); const lead = (new Date(Y, M, 1).getDay() + 6) % 7; const at = (d) => new Date(Y, M, d, 12);
const long = (d) => at(d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const work = (d) => ![0, 6].includes(at(d).getDay()); const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let me = 12; while (!work(me)) me += 1; let time = '10:00'; const cells = []; const rnd = (n) => { const x = Math.sin(n * 57.3) * 9731.7; return x - Math.floor(x); };
$('#mon').textContent = at(1).toLocaleDateString('en-GB', { month: 'long' });
for (let i = 0; i < lead; i += 1) $('#grid').append(document.createElement('span'));
for (let d = 1; d <= days; d += 1) {
  const b = document.createElement(work(d) ? 'button' : 'span'); if (work(d)) { b.type = 'button'; b.setAttribute('aria-label', long(d)); b.onclick = () => { me = d; $('#b').hidden = false; $('#ok').hidden = true; write(); if (scrollY > innerHeight * 0.6) scrollTo({ top: 0 }); }; } else b.className = 'off';
  const j = (k, s) => (rnd(d * 9 + k) - 0.5) * s; b.innerHTML = `${d}<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M${4 + j(1, 16)} ${92 + j(2, 14)}C${30 + j(3, 20)} ${66 + j(4, 22)} ${60 + j(5, 20)} ${40 + j(6, 22)} ${95 + j(7, 14)} ${9 + j(8, 16)}"/></svg>`;
  $('#grid').append(b); cells[d] = b; setTimeout(() => b.classList.add('x'), calm ? 0 : 500 + d * 62);
}
$('#times').innerHTML = ['10:00', '12:30', '16:00'].map((t) => `<button type="button">${t}</button>`).join(''); $('#times').onclick = (e) => { if (e.target.tagName === 'BUTTON') { time = e.target.textContent; write(); } };
function write() { cells.forEach((c, d) => { c.classList.toggle('me', d === me); if (c.tagName === 'BUTTON') c.setAttribute('aria-pressed', String(d === me)); }); [...$('#times').children].forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === time))); $('#go').textContent = `Call me on ${long(me)} at ${time}`; }
write();
$('#b').addEventListener('submit', (e) => {
  e.preventDefault(); const p = (n) => String(n).padStart(2, '0'); const [h, m] = time.split(':').map(Number); const s = `${Y}${p(M + 1)}${p(me)}T`; const end = h * 60 + m + 20;
  const ics = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Hale//EN\r\nBEGIN:VEVENT\r\nUID:hale-${s}${p(h)}${p(m)}\r\nDTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}\r\nDTSTART:${s}${p(h)}${p(m)}00\r\nDTEND:${s}${p(Math.floor(end / 60))}${p(end % 60)}00\r\nSUMMARY:Books with Hale (sample)\r\nEND:VEVENT\r\nEND:VCALENDAR`;
  $('#b').hidden = true; $('#ok').hidden = false; $('#ok').innerHTML = `${long(me)}, ${time}. Twenty minutes, then the month is ours. <a download="hale.ics" href="data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}">Put it in my calendar</a>`;
});
const secs = [...document.querySelectorAll('.txt section')]; let lit = '';
function scroll() { const line = innerHeight * (innerWidth < 821 ? 0.66 : 0.5); const far = (x) => { const q = x.getBoundingClientRect(); return Math.abs((q.top + q.bottom) / 2 - line); }; const s = scrollY < 60 ? secs[0] : secs.reduce((x, y) => (far(y) < far(x) ? y : x)); const r = s.dataset.d; if (r === lit) return; lit = r; const [a, b] = r ? r.split('-').map(Number) : [99, 0]; cells.forEach((c, d) => c.classList.toggle('lit', d >= a && d <= b)); }
addEventListener('scroll', scroll, { passive: true });
const price = () => { const n = +$('#n').value; $('#cnt').textContent = n; $('#eur').textContent = `€${Math.round((55 + n * 0.75) / 5) * 5}`; }; $('#n').addEventListener('input', price); price();
