// The drawing and the photo are the same picture. Scrolling moves one line across them.
const $ = (s) => document.querySelector(s);
const hero = $('#hero'); const pin = $('.pin');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let shown = 0; let peek = calm ? 0 : 1; const t0 = performance.now();
const goal = () => { const r = hero.getBoundingClientRect(); const p = -r.top / (r.height - innerHeight); return Math.min(1, Math.max(0, (p - 0.06) / 0.7)); };
function frame(t) {
  const g = goal(); if (g > 0) peek = 0;
  // Until you scroll, the line leans in from the left and back so you can see that it moves.
  const lean = peek ? Math.max(0, Math.sin(((t - t0) / 1000 - 0.8) * 0.9)) * 0.17 : 0;
  const to = Math.max(g, lean); shown += (to - shown) * (calm ? 1 : 0.14); if (Math.abs(to - shown) < 0.0004) shown = to;
  pin.style.setProperty('--x', `${(shown * 100).toFixed(2)}%`); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
$('#cmp input').addEventListener('input', (e) => $('#cmp').style.setProperty('--c', `${e.target.value}%`));
$('#f').addEventListener('submit', (e) => {
  e.preventDefault(); const d = new FormData(e.target); const w = { 'One room': 'the room', 'An extension': 'the extension', 'A new house': 'the plot' }[d.get('w')] || 'the place';
  e.target.hidden = true; $('#ok').hidden = false; $('#ok').textContent = `Thank you, ${d.get('n').trim()}. We would come to ${d.get('t').trim()}, look at ${w} with you, and bring a pencil.`;
});
