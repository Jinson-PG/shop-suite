const $ = (s) => document.querySelector(s);
const JOB = { letter: ['Loose letter back on its screw', 20], pic: ['Picture hung straight', 15], lamp: ['Flickering lamp', 40], door: ['Cupboard door rehung', 30], tap: ['Dripping tap', 45], crack: ['Cracked plaster filled', 90] };
const jobs = []; const span = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);
function draw() {
  $('#list').innerHTML = jobs.map((k) => `<li>${JOB[k][0]}<span>${span(JOB[k][1])}</span><button type="button" data-x="${k}" aria-label="Take off: ${JOB[k][0]}">&times;</button></li>`).join('') || '<li class="no">Nothing yet. Tap something broken on the wall, or write it in the form.</li>';
  const m = jobs.reduce((s, k) => s + JOB[k][1], 0); const p = Math.max(48, Math.ceil(m / 60 * 48 / 5) * 5); $('#sum').textContent = m ? `About £${p}, ${span(m)} of work` : '';
  $('#bar').hidden = !m; $('#bar').textContent = `${jobs.length} ${jobs.length === 1 ? 'job' : 'jobs'}, about £${p}. Get a free quote`;
  const left = Object.keys(JOB).length - jobs.length; $('#hint').textContent = !m ? 'Tap a broken thing. We fix it and it goes on your quote.' : left ? `${left} more to go.` : 'That’s the wall done. Now yours.';
}
document.querySelectorAll('.fault').forEach((b) => b.addEventListener('click', () => {
  const k = b.dataset.k; if (jobs.includes(k)) return; b.classList.add('ok'); if (k === 'crack') $('#crack').classList.add('mended'); jobs.push(k); draw();
  const r = b.getBoundingClientRect(); const w = $('#wall').getBoundingClientRect(); const t = document.createElement('div'); t.className = 'tagx'; t.textContent = `Fixed. ${span(JOB[k][1])}`; t.style.left = `${Math.max(12, Math.min(w.width - 150, r.left + r.width / 2 - 60))}px`; t.style.top = `${r.top - w.top + r.height * 0.4}px`; $('#wall').append(t); setTimeout(() => t.remove(), 2400);
}));
$('#list').addEventListener('click', (e) => { const k = e.target.dataset?.x; if (!k) return; jobs.splice(jobs.indexOf(k), 1); $(`[data-k=${k}]`).classList.remove('ok'); if (k === 'crack') $('#crack').classList.remove('mended'); draw(); });
$('#form').addEventListener('submit', (e) => {
  e.preventDefault(); const f = e.target; let bad = null; for (const n of ['name', 'how', 'post']) { const x = f[n]; const no = !x.value.trim(); x.classList.toggle('bad', no); if (no && !bad) bad = x; }
  if (bad) { $('#msg').textContent = { name: 'Who should we ask for?', how: 'We need a phone number or an email to reply to.', post: 'Your postcode tells us who is nearest.' }[bad.name]; bad.focus(); return; }
  if (!jobs.length && !f.note.value.trim()) { $('#msg').textContent = 'Tell us what is broken, or tap it on the wall.'; f.note.focus(); return; }
  $('#msg').textContent = `Thanks ${f.name.value.trim().split(' ')[0]}. On a real site this lands in the inbox and on the phone at once: ${jobs.length ? `${jobs.length} ${jobs.length === 1 ? 'job' : 'jobs'}` : 'your note'} in ${f.post.value.trim().toUpperCase()}, ${f.when.value}. Here it goes nowhere.`;
});
const pair = (n) => { $('#cmp .be').style.backgroundImage = `url(${n}0.webp)`; $('#cmp .af').style.backgroundImage = `url(${n}1.webp)`; };
$('#cmp input').addEventListener('input', (e) => $('#cmp').style.setProperty('--x', `${e.target.value}%`));
document.querySelectorAll('[data-b]').forEach((b) => b.addEventListener('click', () => { document.querySelectorAll('[data-b]').forEach((o) => o.setAttribute('aria-pressed', o === b)); pair(b.dataset.b); }));
new IntersectionObserver((x, o) => { if (x[0].isIntersecting) { pair('wall'); o.disconnect(); } }, { rootMargin: '600px' }).observe($('#cmp'));
draw();
