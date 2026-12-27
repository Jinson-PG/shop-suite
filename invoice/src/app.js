// Counterfoil: an invoice you fill in by typing on it. No accounts, no server. Everything stays in this browser.
import { sums, num, parse, nextNo } from './sums.js';
import { WORDS, LANGS } from './words.js';
import { paper, totals, money, day, label, esc } from './paper.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => iso(new Date());
const later = (from, n) => { const [y, m, d] = from.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };
const copy = (o) => JSON.parse(JSON.stringify(o));
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(`cf-${k}`)) ?? d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(`cf-${k}`, JSON.stringify(v)); return true; } catch (e) { say('This browser is full. Save a backup, then delete some old ones.'); return false; } },
};

// Starting points. Every value can be changed afterwards.
const PLACES = {
  IN: ['India', { cur: 'INR', tax: 'add', taxName: 'IGST', rate: '18', split: true, whole: true, inWords: true, code: 1, unit: 0, codeName: 'HSN/SAC', paper: 'a4' }],
  AE: ['UAE', { cur: 'AED', tax: 'add', taxName: 'VAT', rate: '5', paper: 'a4' }],
  SA: ['Saudi Arabia', { cur: 'SAR', tax: 'add', taxName: 'VAT', rate: '15', paper: 'a4' }],
  GB: ['United Kingdom', { cur: 'GBP', tax: 'add', taxName: 'VAT', rate: '20', paper: 'a4' }],
  EU: ['Euro countries', { cur: 'EUR', tax: 'add', taxName: 'VAT', rate: '21', paper: 'a4' }],
  US: ['United States', { cur: 'USD', tax: 'none', taxName: 'Sales tax', rate: '', paper: 'letter' }],
  CA: ['Canada', { cur: 'CAD', tax: 'add', taxName: 'GST', rate: '5', paper: 'letter' }],
  AU: ['Australia', { cur: 'AUD', tax: 'add', taxName: 'GST', rate: '10', paper: 'a4' }],
  SG: ['Singapore', { cur: 'SGD', tax: 'add', taxName: 'GST', rate: '9', paper: 'a4' }],
  ZZ: ['Somewhere else', { cur: 'USD', tax: 'none', taxName: 'Tax', rate: '', paper: 'a4' }],
};
function guess() {
  const z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; const c = (navigator.language.split('-')[1] || '').toUpperCase();
  const by = { 'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Dubai': 'AE', 'Asia/Riyadh': 'SA', 'Europe/London': 'GB', 'Asia/Singapore': 'SG' }[z];
  if (by) return by; if (z.startsWith('Australia/')) return 'AU'; if (/Toronto|Vancouver|Edmonton|Winnipeg|Halifax/.test(z)) return 'CA'; if (z.startsWith('America/') && c === 'US') return 'US';
  if (/^Europe\/(Paris|Berlin|Madrid|Rome|Amsterdam|Brussels|Vienna|Lisbon|Dublin|Athens|Helsinki)/.test(z)) return 'EU'; return PLACES[c] ? c : 'ZZ';
}
const blank = (d = '') => ({ d, q: '', p: '', s: '', t: '', h: '', u: '' });
function fresh(me) {
  const t = today(); const b = { type: 'invoice', no: 'INV-0001', lang: 'en', place: guess(), cur: 'USD', from: { name: '', addr: '', tax: '' }, days: 14, tax: 'none', taxName: 'Tax', split1: 'CGST', split2: 'SGST', rate: '', shipTax: true, cols: { code: false, unit: false, disc: false, tax: false }, labels: {}, look: { layout: 'plain', font: 'plain', color: '#1c3f94', paper: 'a4' }, logo: '', sign: '', pay: '', payKind: '', payTo: '', notes: '', fields: [] };
  if (!me) apply(b, b.place);
  const o = Object.assign(b, me ? copy(me) : {});
  return Object.assign(o, { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, date: t, due: later(t, +o.days || 0), to: { name: '', addr: '', tax: '' }, lines: [blank()], disc: '', discKind: '%', ship: '', on: {}, paid: [], sent: '', at: Date.now(), fields: o.fields.map((x) => ({ l: x.l, v: '' })) });
}
function apply(o, k) { const p = PLACES[k][1]; o.place = k; ['cur', 'tax', 'taxName', 'rate', 'split', 'whole', 'inWords'].forEach((x) => { o[x] = p[x] ?? false; }); o.cols.code = !!p.code; if (p.codeName) o.labels.code = p.codeName; else delete o.labels.code; o.look.paper = p.paper; }
const MINE = ['lang', 'place', 'cur', 'from', 'days', 'tax', 'taxName', 'split', 'split1', 'split2', 'rate', 'shipTax', 'whole', 'inWords', 'cols', 'labels', 'look', 'logo', 'sign', 'pay', 'payKind', 'payTo', 'notes', 'fields'];

let book = store.get('book', []);
let img = store.get('img', {});
let inv = null;
let qrSrc = '';
const seen = new URLSearchParams(location.hash.slice(1)).get('v'); // someone opened a link
const isEmpty = (x) => !x.to.name && !x.to.addr && x.lines.every((l) => !l.d && !l.p);
const state = (x) => { const s = sums(x); if (x.type === 'quote') return x.sent ? 'sent' : 'draft'; if (s.paid > 0 && s.due <= 0) return 'paid'; if (x.sent && x.due && x.due < today() && ['invoice', 'proforma'].includes(x.type)) return 'late'; return x.sent ? 'sent' : 'draft'; };

let timer = 0;
function save(now) {
  clearTimeout(timer);
  const go = () => {
    if (seen || !inv) return; inv.at = Date.now(); store.set('me', Object.fromEntries(MINE.map((k) => [k, inv[k]])));
    const i = book.findIndex((x) => x.id === inv.id); if (isEmpty(inv)) { if (i >= 0) book.splice(i, 1); store.set('draft', inv); } else { if (i >= 0) book[i] = inv; else book.unshift(inv); store.set('draft', null); }
    store.set('book', book); store.set('open', inv.id); count();
  };
  if (now) go(); else timer = setTimeout(go, 350);
}
const count = () => { const n = book.filter((x) => state(x) === 'late').length; $('#bookn').textContent = book.length ? ` ${book.length}` : ''; $('#book-b').classList.toggle('late', n > 0); };

// ---- Drawing ----
const desk = $('#sheet');
function draw(keep) {
  let mark = null; const a = document.activeElement;
  if (keep && a?.dataset?.k) mark = [a.dataset.k, caret(a)];
  const st = state(inv); desk.className = `sheet ${st}`;
  desk.innerHTML = paper(inv, { ed: true, img, qr: qrSrc }) + stamp(st);
  if (mark) { const e = $(`[data-k="${mark[0]}"]`, desk); if (e) { e.focus(); if (e.isContentEditable) put(e, mark[1]); } }
  const m = $('.stamp', desk); const box = $('.sum', desk); if (m && box && desk.clientWidth > 640) { m.style.top = `${box.offsetTop + 34}px`; m.style[inv.lang === 'ar' ? 'right' : 'left'] = '64px'; }
  face(); tidy();
}
const stamp = (st) => { if (st === 'draft') return ''; const s = sums(inv); return `<div class="stamp" aria-label="Status">${st === 'paid' ? `Paid${inv.paid.length ? `<small>${esc(day({ lang: 'en' }, inv.paid.at(-1).d))}</small>` : ''}` : st === 'late' ? `Overdue<small>${esc(money(inv, s.due))}</small>` : `Sent<small>${esc(day({ lang: 'en' }, inv.sent))}</small>`}</div>`; };
function face() { document.title = seen ? `${label(inv, inv.type)} ${inv.no}` : inv.to.name ? `${inv.no} ${inv.to.name} | Counterfoil` : 'Free invoice maker: type on the paper, save a PDF | Counterfoil'; }
function refresh() { // numbers only, so typing stays instant
  const s = sums(inv); inv.lines.forEach((l, i) => { const e = $(`[data-t="line${i}"]`, desk); if (e) e.textContent = money(inv, s.lines[i], true); });
  const box = $('[data-sum]', desk); if (!box) return; const a = document.activeElement; const k = box.contains(a) && a.dataset.k; const c = k ? caret(a) : 0;
  box.innerHTML = totals(inv, s, true); if (k) { const e = $(`[data-k="${k}"]`, box); if (e) { e.focus(); put(e, c); } }
}
function caret(e) { const s = getSelection(); if (!s.rangeCount || !e.contains(s.anchorNode)) return 0; const r = s.getRangeAt(0).cloneRange(); r.setStart(e, 0); return r.toString().length; }
function put(e, n) { const r = document.createRange(); const t = e.firstChild; if (t && t.nodeType === 3) r.setStart(t, Math.min(n, t.length)); else r.selectNodeContents(e); r.collapse(!!t); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
const focus = (k) => { const e = $(`[data-k="${k}"]`, desk); if (e) { e.focus(); if (e.isContentEditable) put(e, 1e6); e.scrollIntoView({ block: 'nearest' }); } };
function set(path, v) { const ks = path.split('.'); const last = ks.pop(); const o = ks.reduce((a, k) => a[k], inv); o[last] = v; }

// ---- Typing on the sheet ----
desk.addEventListener('input', (e) => {
  const k = e.target.dataset.k; if (!k) return;
  const v = e.target.type === 'date' ? e.target.value : e.target.textContent.replace(/\u00a0/g, ' ');
  if (k.startsWith('labels.')) { const n = k.slice(7); if (v.trim() && v !== WORDS[inv.lang][n]) inv.labels[n] = v; else delete inv.labels[n]; save(); return; }
  set(k, v);
  if (e.target.type === 'date') { if (k === 'date' && v) inv.due = later(v, +inv.days || 0); if (k === 'due' && v && inv.date) inv.days = Math.round((new Date(v) - new Date(inv.date)) / 864e5); draw(); save(); return; }
  if (!e.target.textContent.trim() && e.target.innerHTML) e.target.innerHTML = '';
  if (/^(lines|disc|ship|rate)/.test(k)) refresh();
  suggest(e.target, k); face(); save();
});
desk.addEventListener('focusout', (e) => { const k = e.target.dataset?.k; if (k?.startsWith('labels.') && !e.target.textContent.trim()) e.target.textContent = label(inv, k.slice(7)); setTimeout(() => { if (!hint.contains(document.activeElement) && !desk.contains(document.activeElement)) hide(); }, 120); });
desk.addEventListener('focusin', (e) => { if (e.target.dataset?.k) suggest(e.target, e.target.dataset.k); });
desk.addEventListener('click', (e) => { // touching anywhere on a cell puts the cursor in it
  const d = e.target.closest('.date'); if (d) { const i = $('input', d); try { i.showPicker(); } catch (x) { i.focus(); } }
  if (e.target.matches('.c,.addr,.name,.tid,.free,.who')) $('.f', e.target)?.focus();
});
desk.addEventListener('paste', (e) => {
  const k = e.target.dataset?.k; const text = e.clipboardData.getData('text/plain'); if (!k) return;
  if (/^lines\.\d+\.d$/.test(k) && /\t|\n/.test(text.trim())) { e.preventDefault(); const i = +k.split('.')[1]; const add = parse(text).map((x) => ({ ...blank(x.d), q: x.q, p: x.p })); inv.lines.splice(inv.lines[i].d ? i + 1 : i, inv.lines[i].d ? 0 : 1, ...add); draw(); save(); say(`${add.length} lines pasted.`); }
});
desk.addEventListener('keydown', (e) => {
  const k = e.target.dataset?.k; const g = e.target.dataset?.grip;
  if (g !== undefined && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); shift(+g, +g + (e.key === 'ArrowUp' ? -1 : 1)); return; }
  if (!k || e.target.type === 'date') return;
  if (!hint.hidden && ['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); const b = $$('button', hint); const i = b.findIndex((x) => x.classList.contains('on')); b.forEach((x) => x.classList.remove('on')); b[(i + (e.key === 'ArrowDown' ? 1 : -1) + b.length) % b.length].classList.add('on'); return; }
  if (e.key === 'Escape') { hide(); return; }
  const m = k.match(/^lines\.(\d+)\.(\w)$/);
  if (e.key === 'Enter' && !hint.hidden && $('.on', hint)) { e.preventDefault(); $('.on', hint).click(); return; }
  if (e.key === 'Enter' && m && !e.shiftKey) {
    e.preventDefault(); const i = +m[1]; const l = inv.lines[i];
    if (m[2] === 'd') { const x = parse(l.d.replace(/\n/g, ' '))[0]; if (x && x.p) { l.d = x.d; l.p = x.p; if (x.q) l.q = x.q; next(i); } else if (!l.d) { focus('pay'); } else { focus(`lines.${i}.${l.q === '' ? 'q' : l.p === '' ? 'p' : 'q'}`); } } else if (m[2] === 'q' && inv.type !== 'delivery') focus(`lines.${i}.p`); else next(i);
    return;
  }
  if (e.key === 'Enter' && e.target.getAttribute('aria-multiline') !== 'true') { e.preventDefault(); const all = $$('.f:not(.lab)', desk); all[all.indexOf(e.target) + 1]?.focus(); return; }
  if (e.key === 'Backspace' && m && m[2] === 'd' && !inv.lines[m[1]].d && inv.lines.length > 1 && !inv.lines[m[1]].p) { e.preventDefault(); const i = +m[1]; inv.lines.splice(i, 1); draw(); focus(`lines.${Math.max(0, i - 1)}.d`); save(); }
});
function next(i) { if (!inv.lines[i + 1]) inv.lines.push(blank()); draw(); focus(`lines.${i + 1}.d`); save(); }
function shift(a, b) { if (b < 0 || b >= inv.lines.length || a === b) return; const [l] = inv.lines.splice(a, 1); inv.lines.splice(b, 0, l); draw(); $(`[data-grip="${b}"]`, desk)?.focus(); save(); }
// Drag a line by its handle.
desk.addEventListener('pointerdown', (e) => {
  const g = e.target.closest('[data-grip]'); if (!g) return; e.preventDefault(); const from = +g.dataset.grip; const rows = $$('.r[data-i]', desk); const me = rows[from]; const y0 = e.clientY; let to = from; me.classList.add('drag'); const mids = rows.map((r) => { const q = r.getBoundingClientRect(); return q.top + q.height / 2; }); const h = me.offsetHeight;
  const mv = (x) => { const dy = x.clientY - y0; me.style.transform = `translateY(${dy}px)`; const c = mids[from] + dy; to = mids.filter((v, i) => i !== from && v < c).length; rows.forEach((r, i) => { if (i !== from) r.style.transform = i > from && i <= to ? `translateY(${-h}px)` : i < from && i >= to ? `translateY(${h}px)` : ''; }); };
  const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (to !== from) shift(from, to); else draw(); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});
desk.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const { act, del, field, on, off } = b.dataset;
  if (del !== undefined) { const i = +del; const [l] = inv.lines.splice(i, 1); if (!inv.lines.length) inv.lines.push(blank()); draw(); save(); if (l.d || l.p) say('Line removed.', 'Undo', () => { if (inv.lines.length === 1 && !inv.lines[0].d && !inv.lines[0].p) inv.lines = []; inv.lines.splice(i, 0, l); draw(); save(); }); return; }
  if (field !== undefined) { inv.fields.splice(+field, 1); draw(); save(); return; }
  if (on) { if (on === 'tax') { inv.tax = 'add'; if (!inv.rate) inv.rate = ''; } else inv.on[on] = true; draw(); save(); panel(); focus(on === 'tax' ? 'rate' : on); return; }
  if (off) { if (off === 'tax') inv.tax = 'none'; else { inv.on[off] = false; inv[off] = ''; } draw(); save(); panel(); return; }
  if (act === 'line') { inv.lines.push(blank()); draw(); focus(`lines.${inv.lines.length - 1}.d`); }
  if (act === 'field') { inv.fields.push({ l: '', v: '' }); draw(); focus(`fields.${inv.fields.length - 1}.l`); save(); }
  if (act === 'kind') { inv.discKind = inv.discKind === '%' ? 'amt' : '%'; draw(); focus('disc'); save(); }
  if (act === 'logo') pickImage('logo');
  if (act === 'nologo') { inv.logo = ''; draw(); save(); panel(); }
  if (act === 'nosign') { inv.sign = ''; draw(); save(); panel(); }
});

// ---- It remembers customers and things you sold ----
const hint = $('#hint');
function hide() { hint.hidden = true; hint.replaceChildren(); }
function suggest(el, k) {
  const v = el.textContent.trim().toLowerCase(); let list = [];
  if (k === 'to.name') { const m = new Map(); book.filter((x) => x.id !== inv.id && x.to.name).sort((a, b) => b.at - a.at).forEach((x) => { const n = x.to.name.trim(); if (!m.has(n.toLowerCase())) m.set(n.toLowerCase(), x.to); }); list = [...m.values()].filter((t) => t.name.toLowerCase().includes(v) && t.name.toLowerCase() !== v).map((t) => [t.name, t.addr.split('\n')[0], () => { inv.to = copy(t); draw(); save(); focus('lines.0.d'); }]); }
  const l = k.match(/^lines\.(\d+)\.d$/);
  if (l && v) { const m = new Map(); [...book].sort((a, b) => b.at - a.at).forEach((x) => x.cur === inv.cur && x.lines.forEach((y) => { if (x.id === inv.id && y === inv.lines[l[1]]) return; const n = y.d.trim(); if (n && y.p && !m.has(n.toLowerCase())) m.set(n.toLowerCase(), y); })); list = [...m.values()].filter((y) => y.d.toLowerCase().includes(v) && y.d.toLowerCase() !== v).map((y) => [y.d.split('\n')[0], money(inv, num(y.p)), () => { Object.assign(inv.lines[l[1]], { d: y.d, p: y.p, t: y.t, h: y.h, u: y.u }); draw(); save(); focus(`lines.${l[1]}.q`); }]); }
  if (!list.length) { hide(); return; }
  hint.replaceChildren(...list.slice(0, 5).map(([a, b, f]) => { const x = document.createElement('button'); x.type = 'button'; x.innerHTML = `<b>${esc(a)}</b> <span>${esc(b)}</span>`; x.onpointerdown = (e) => e.preventDefault(); x.onclick = () => { hide(); f(); }; return x; }));
  const r = el.getBoundingClientRect(); hint.hidden = false; const w = Math.min(340, innerWidth - 24); hint.style.width = `${w}px`; hint.style.left = `${Math.max(12, Math.min(r.left, innerWidth - w - 12)) + scrollX}px`; hint.style.top = `${r.bottom + scrollY + 6}px`;
}

// ---- Pictures ----
function pickImage(k) { const i = $('#file'); i.value = ''; i.accept = 'image/*'; i.onchange = () => { const f = i.files[0]; if (f) shrink(f).then((d) => keep(k, d)).catch(() => say('That picture could not be opened. Try a PNG or JPG.')); }; i.click(); }
async function shrink(f) {
  const u = URL.createObjectURL(f); try { const im = new Image(); im.src = u; await im.decode(); const w = im.naturalWidth || 600; const h = im.naturalHeight || 300; const s = Math.min(1, 700 / w, 360 / h); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/png'); } finally { URL.revokeObjectURL(u); }
}
function keep(k, data) { const id = `i${Date.now().toString(36)}`; const used = new Set(book.flatMap((x) => [x.logo, x.sign]).concat(inv.logo, inv.sign)); Object.keys(img).forEach((x) => { if (!used.has(x)) delete img[x]; }); img[id] = data; if (!store.set('img', img)) { delete img[id]; return; } inv[k] = id; draw(); save(); panel(); }

// ---- The drawer: how it looks and what it shows ----
const COLORS = ['#1c3f94', '#1d1d1b', '#0b6b50', '#a3271f', '#c2570c', '#5d2a5f', '#0f6f86', '#d8a100'];
const LAYOUTS = { plain: 'Plain', band: 'Band', letter: 'Letterhead', boxed: 'Boxed', big: 'Big number' };
const FONTS = { plain: 'Clear', narrow: 'Narrow', book: 'Book', type: 'Typed', soft: 'Soft' };
const CURS = ['USD', 'EUR', 'GBP', 'INR', 'AED', 'SAR', 'QAR', 'KWD', 'OMR', 'BHD', 'AUD', 'CAD', 'NZD', 'SGD', 'MYR', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'JPY', 'CNY', 'HKD', 'ZAR', 'NGN', 'KES', 'BRL', 'MXN', 'LKR', 'PKR', 'BDT', 'NPR', 'PHP', 'IDR', 'THB', 'TRY'];
const curName = (c) => { try { return `${c}, ${new Intl.DisplayNames(['en'], { type: 'currency' }).of(c)}`; } catch (e) { return c; } };
const opt = (o, v) => Object.entries(o).map(([k, n]) => `<option value="${k}"${k === String(v) ? ' selected' : ''}>${esc(n)}</option>`).join('');
const tick = (b, n, v) => `<label class="tick"><input type="checkbox" data-b="${b}"${v ? ' checked' : ''}><span>${n}</span></label>`;
const pick = (b, n, o, v) => `<label class="pick"><span>${n}</span><select data-b="${b}">${opt(o, v)}</select></label>`;
const line = (b, n, v, ph = '') => `<label class="pick"><span>${n}</span><input data-b="${b}" value="${esc(v)}" placeholder="${esc(ph)}" autocomplete="off"></label>`;
function panel() {
  const o = $$('details[open]', $('#drawer')).map((d) => d.dataset.g); const open = (g) => (o.includes(g) ? ' open' : ''); const c = inv.cols; const L = inv.look;
  $('#groups').innerHTML = `
<fieldset class="lay"><legend>Layout</legend>${Object.entries(LAYOUTS).map(([k, n]) => `<label><input type="radio" name="lay" data-b="look.layout" value="${k}"${L.layout === k ? ' checked' : ''}><i class="m-${k}"><u></u><u></u><u></u><u></u></i><span>${n}</span></label>`).join('')}</fieldset>
<fieldset class="ink"><legend>Colour</legend>${COLORS.map((x) => `<label style="--i:${x}"><input type="radio" name="ink" data-b="look.color" value="${x}"${L.color === x ? ' checked' : ''}><span class="hid">${x}</span></label>`).join('')}<label class="own" style="--i:${esc(L.color)}"><input type="color" data-b="look.color" value="${esc(L.color)}"><span>Your own</span></label></fieldset>
<fieldset class="let"><legend>Lettering</legend>${Object.entries(FONTS).map(([k, n]) => `<label class="ft-${k}"><input type="radio" name="font" data-b="look.font" value="${k}"${L.font === k ? ' checked' : ''}><span>${n}</span></label>`).join('')}</fieldset>
<div class="duo"><button data-do="logo">${inv.logo ? 'Change logo' : 'Add logo'}</button><button data-do="sign">${inv.sign ? 'Sign again' : 'Sign it'}</button></div>
<details data-g="money"${open('money')}><summary>Country, currency, language</summary>${pick('place', 'Set up for', Object.fromEntries(Object.entries(PLACES).map(([k, v]) => [k, v[0]])), inv.place)}${pick('cur', 'Currency', Object.fromEntries([...new Set([inv.cur, ...CURS])].map((x) => [x, curName(x)])), inv.cur)}${pick('lang', 'Words in', LANGS, inv.lang)}${tick('inWords', 'Write the total in words (English)', inv.inWords)}${tick('whole', 'Round the total to a whole number', inv.whole)}</details>
<details data-g="tax"${open('tax')}><summary>Tax</summary>${pick('tax', 'Prices are', { none: 'without any tax', add: 'before tax, add it', in: 'with tax inside' }, inv.tax)}${inv.tax === 'none' ? '' : `${line('taxName', 'It is called', inv.taxName)}${line('rate', 'Usual rate, %', inv.rate)}${tick('cols.tax', 'Different rate on each line', c.tax)}${tick('split', 'Split in two halves, like CGST and SGST', inv.split)}${tick('shipTax', 'Tax the delivery cost too', inv.shipTax)}`}<p class="small">These are starting rates. Check the ones that apply to you.</p></details>
<details data-g="cols"${open('cols')}><summary>Columns</summary>${tick('cols.code', 'Item code or HSN', c.code)}${tick('cols.unit', 'Unit, like hours or kg', c.unit)}${tick('cols.disc', 'Discount on each line', c.disc)}<p class="small">Any heading on the sheet can be retyped. Click it.</p></details>
<details data-g="pay"${open('pay')}><summary>Pay by QR code</summary>${pick('payKind', 'Type', { '': 'No QR code', upi: 'UPI (India)', sepa: 'Bank transfer (Europe)', link: 'Payment link' }, inv.payKind)}${inv.payKind ? line('payTo', { upi: 'UPI ID', sepa: 'IBAN', link: 'Link' }[inv.payKind], inv.payTo, { upi: 'name@bank', sepa: 'DE00 0000 0000 0000', link: 'https://' }[inv.payKind]) : ''}${inv.payKind && inv.payKind !== 'link' ? '<p class="small">The amount and invoice number go into the code. Try it once with your own phone before you send it.</p>' : ''}</details>
<details data-g="page"${open('page')}><summary>Paper</summary>${pick('look.paper', 'Size', { a4: 'A4', letter: 'US Letter', slip: 'Till roll, 80 mm' }, L.paper)}${line('days', 'Days to pay', inv.days)}</details>`;
}
const PAINT = ['look.layout', 'look.color', 'look.font', 'look.paper'];
$('#groups').addEventListener('input', (e) => {
  const b = e.target.dataset.b; if (!b) return; const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value; const text = e.target.matches('input:not([type=checkbox]):not([type=radio]):not([type=color])');
  if (b === 'place') apply(inv, v); else set(b, v);
  if (b === 'days' && inv.date) inv.due = later(inv.date, Math.round(num(v)));
  if (b === 'split' && v && inv.tax === 'in') inv.tax = 'add';
  draw(); save(); if (!text && !PAINT.includes(b)) panel(); if (/^(pay|cur|place)/.test(b)) code();
  if (PAINT.includes(b) && e.target.type === 'radio') $$('input[type=color]', $('#groups')).forEach((x) => { x.value = inv.look.color; });
});
$('#groups').addEventListener('click', (e) => { const d = e.target.dataset.do; if (d === 'logo') pickImage('logo'); if (d === 'sign') signing(); });

// ---- QR ----
function payload() {
  const s = sums(inv); const t = inv.payTo.trim(); if (!t || inv.type === 'delivery') return '';
  if (inv.payKind === 'upi') return /^[\w.-]+@[\w.-]+$/.test(t) ? `upi://pay?pa=${encodeURIComponent(t).replace('%40', '@')}&pn=${encodeURIComponent(inv.from.name || 'Payee')}${inv.cur === 'INR' && s.due > 0 ? `&am=${s.due.toFixed(2)}&cu=INR` : ''}&tn=${encodeURIComponent(inv.no)}` : '';
  if (inv.payKind === 'sepa') { const i = t.replace(/\s/g, '').toUpperCase(); return /^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(i) && inv.cur === 'EUR' && s.due > 0 ? ['BCD', '002', '1', 'SCT', '', (inv.from.name || 'Payee').slice(0, 70), i, `EUR${s.due.toFixed(2)}`, '', '', inv.no.slice(0, 140)].join('\n') : ''; }
  return inv.payKind === 'link' && /^https:\/\/\S+\.\S+/.test(t) ? t : '';
}
let qrMod = null; let qrFor = '';
async function code() { const p = payload(); if (p === qrFor) return qrSrc; qrFor = p; if (!p) qrSrc = ''; else { qrMod ||= (await import('./qr.js')).default; if (qrFor !== p) return qrSrc; qrSrc = qrMod(p); } const old = $('.qr', desk); if (old && qrSrc) old.src = qrSrc; else if (!seen || qrSrc) draw(true); return qrSrc; }

// ---- PDF ----
const FAM = { plain: 'cfplain', narrow: 'cfnarrow', book: 'cfbook', type: 'cftype', soft: 'cfsoft' };
const fileName = () => `${[label(inv, inv.type), inv.no, inv.to.name].filter(Boolean).join(' ').replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 90)}.pdf`;
async function sheetOut() {
  await code(); const f = FAM[inv.look.font] || 'cfplain'; await Promise.all([document.fonts.load(`400 14px ${f}`), document.fonts.load(`700 14px ${f}`)]);
  const o = $('#out'); o.innerHTML = paper(inv, { img, qr: qrSrc }); await Promise.all($$('img', o).map((i) => i.decode().catch(() => {}))); return o.firstElementChild;
}
let warm = null; const heat = () => { warm ||= import('./pdf.js').catch(() => { warm = null; }); };
async function pdf() {
  const sheet = await sheetOut(); const m = await import('./pdf.js'); const f = inv.look.font in FAM ? inv.look.font : 'plain';
  try { return await m.makePdf(sheet, { font: FAM[f], height: { a4: 1123, letter: 1056 }[inv.look.paper] || 0, title: `${label(inv, inv.type)} ${inv.no}`, author: inv.from.name, pageWord: label(inv, 'page'), files: [`${f}4.woff`, `${f}7.woff`] }); } catch (e) { if (e instanceof m.NoGlyph) return null; throw e; } finally { $('#out').innerHTML = ''; }
}
async function printIt() { await sheetOut(); let s = $('#pg'); if (!s) { s = document.createElement('style'); s.id = 'pg'; document.head.append(s); } s.textContent = `@page{size:${{ a4: 'A4', letter: 'letter' }[inv.look.paper] || '80mm 297mm'};margin:0}`; const t = document.title; document.title = fileName().replace(/\.pdf$/, ''); print(); document.title = t; setTimeout(() => { $('#out').innerHTML = ''; }, 1500); }
function missing() { if (inv.from.name.trim() && inv.to.name.trim() && (sums(inv).sub || inv.type === 'delivery')) return false; const k = !inv.from.name.trim() ? 'from.name' : !inv.to.name.trim() ? 'to.name' : 'lines.0.p'; focus(k); say({ 'from.name': 'Your own name is missing.', 'to.name': 'Who is it for?', 'lines.0.p': 'There is no price on it yet.' }[k], 'Save anyway', () => download(true)); return true; }
let busy = false;
async function download(force) {
  if (busy || (!force && !seen && missing())) return; busy = true; $('#save').classList.add('busy');
  try {
    const b = await pdf();
    if (!b) { say('This language prints through your browser. Choose “Save as PDF” there.'); await printIt(); } else { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = fileName(); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); }
    if (!seen) sent();
  } catch (e) { console.error(e); say('The PDF could not be made. You can still print it.', 'Print', printIt); }
  busy = false; $('#save').classList.remove('busy');
}
// The white sheet is torn off and the yellow copy stays in the book.
function sent() {
  const first = !inv.sent; if (first) inv.sent = today(); save(true);
  if (!first || calm) { draw(); return; }
  const c = desk.cloneNode(true); c.removeAttribute('id'); c.className = 'sheet draft torn'; c.inert = true; c.setAttribute('aria-hidden', 'true'); $$('[contenteditable]', c).forEach((x) => x.removeAttribute('contenteditable')); desk.parentElement.append(c); draw(); c.addEventListener('animationend', () => c.remove()); setTimeout(() => c.remove(), 1600);
}

// ---- A link that carries the whole invoice inside it ----
const b64 = (u) => { let s = ''; u.forEach((x) => { s += String.fromCharCode(x); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const un64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const through = async (u, S) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(S)).arrayBuffer());
async function link() { const o = copy(inv); ['id', 'at', 'sent', 'place', 'days'].forEach((k) => delete o[k]); const im = {}; ['logo', 'sign'].forEach((k) => { if (o[k] && img[o[k]]?.length < 6000) im[o[k]] = img[o[k]]; else o[k] = ''; }); const z = await through(new TextEncoder().encode(JSON.stringify([o, im])), new CompressionStream('deflate-raw')); return `${location.origin}${location.pathname}#v=${b64(z)}`; }
function safe(o) { // the link comes from outside, so rebuild it field by field
  const f = fresh({}); const T = (v, n = 2000) => String(v ?? '').slice(0, n); const who = (w) => ({ name: T(w?.name, 200), addr: T(w?.addr), tax: T(w?.tax, 200) });
  return { ...f, type: ['invoice', 'quote', 'proforma', 'receipt', 'credit', 'delivery'].includes(o.type) ? o.type : 'invoice', no: T(o.no, 60), date: T(o.date, 10), due: T(o.due, 10), lang: LANGS[o.lang] ? o.lang : 'en', cur: /^[A-Z]{3}$/.test(o.cur) ? o.cur : 'USD', from: who(o.from), to: who(o.to), tax: ['add', 'in'].includes(o.tax) ? o.tax : 'none', taxName: T(o.taxName, 60), split: !!o.split, split1: T(o.split1, 60), split2: T(o.split2, 60), rate: T(o.rate, 12), shipTax: !!o.shipTax, whole: !!o.whole, inWords: !!o.inWords, cols: Object.fromEntries(['code', 'unit', 'disc', 'tax'].map((k) => [k, !!o.cols?.[k]])), labels: Object.fromEntries(Object.entries(o.labels || {}).filter(([k]) => k in WORDS.en).map(([k, v]) => [k, T(v, 80)])), look: { layout: LAYOUTS[o.look?.layout] ? o.look.layout : 'plain', font: FONTS[o.look?.font] ? o.look.font : 'plain', color: T(o.look?.color, 7), paper: ['a4', 'letter', 'slip'].includes(o.look?.paper) ? o.look.paper : 'a4' }, logo: T(o.logo, 40), sign: T(o.sign, 40), pay: T(o.pay), payKind: ['upi', 'sepa', 'link'].includes(o.payKind) ? o.payKind : '', payTo: T(o.payTo, 300), notes: T(o.notes, 6000), fields: (Array.isArray(o.fields) ? o.fields : []).slice(0, 20).map((x) => ({ l: T(x?.l, 80), v: T(x?.v, 300) })), lines: (Array.isArray(o.lines) ? o.lines : []).slice(0, 500).map((l) => Object.fromEntries('dqpsthu'.split('').map((k) => [k, T(l?.[k], 1000)]))), disc: T(o.disc, 20), discKind: o.discKind === 'amt' ? 'amt' : '%', ship: T(o.ship, 20), paid: (Array.isArray(o.paid) ? o.paid : []).slice(0, 50).map((x) => ({ d: T(x?.d, 10), a: T(x?.a, 20) })) };
}

// ---- Send ----
const menu = $('#menu');
async function toClip(t, ok) { try { await navigator.clipboard.writeText(t); say(ok); } catch (e) { prompt('Copy this', t); } }
const note = () => { const s = sums(inv); return `${label(inv, inv.type)} ${inv.no}${inv.type === 'delivery' ? '' : `, ${money(inv, s.due)}`}${inv.due && ['invoice', 'proforma'].includes(inv.type) ? `. ${label(inv, 'due')} ${day(inv, inv.due)}` : ''}`; };
const SEND = {
  share: async () => { const b = await pdf(); const f = b && new File([b], fileName(), { type: 'application/pdf' }); try { await navigator.share(f && navigator.canShare?.({ files: [f] }) ? { files: [f], title: fileName() } : { title: note(), text: note(), url: await link() }); sent(); } catch (e) { if (e.name !== 'AbortError') say('Sharing did not open. Save the PDF and attach it.'); } },
  link: async () => { await toClip(await link(), 'Link copied. Whoever has it can see this invoice.'); sent(); },
  whatsapp: async () => { const w = open('', '_blank'); const u = `https://wa.me/?text=${encodeURIComponent(`${note()}\n${await link()}`)}`; if (w) { w.opener = null; w.location = u; } else location.href = u; sent(); },
  mail: async () => { const u = await link(); location.href = `mailto:?subject=${encodeURIComponent(`${label(inv, inv.type)} ${inv.no}${inv.from.name ? `, ${inv.from.name}` : ''}`)}&body=${encodeURIComponent(`${note()}\n\n${u}\n`)}`; sent(); },
  print: async () => { await printIt(); },
};
$('#send').onclick = () => { const o = menu.hidden; menu.hidden = !o; $('#send').setAttribute('aria-expanded', String(o)); if (o) $('button:not([hidden])', menu).focus(); };
menu.onclick = (e) => { const k = e.target.closest('button')?.dataset.s; if (!k) return; menu.hidden = true; $('#send').setAttribute('aria-expanded', 'false'); if (k !== 'print' && missing()) return; SEND[k]().catch(() => say('That did not work. Save the PDF instead.')); };
if (!navigator.share) $('[data-s=share]').hidden = true;
addEventListener('click', (e) => { if (!menu.hidden && !e.target.closest('#menu,#send')) { menu.hidden = true; $('#send').setAttribute('aria-expanded', 'false'); } });
$('#save').onclick = () => download(); $('#save').onpointerenter = heat; $('#save').onfocus = heat;

// ---- What kind of paper ----
const PRE = { invoice: 'INV-', quote: 'QUO-', proforma: 'PRO-', receipt: 'REC-', credit: 'CRN-', delivery: 'DEL-' };
const freeNo = (type) => { const same = book.filter((x) => x.type === type && x.no && /\d/.test(x.no)).sort((a, b) => b.at - a.at || 0); let n = same.length ? nextNo(same.sort((a, b) => (parseInt(b.no.match(/\d+(?=\D*$)/)?.[0] || 0, 10)) - (parseInt(a.no.match(/\d+(?=\D*$)/)?.[0] || 0, 10)))[0].no) : `${PRE[type]}0001`; while (book.some((x) => x.no === n && x.type === type)) n = nextNo(n); return n; };
$('#kind').onchange = (e) => { const was = inv.type; inv.type = e.target.value; if (inv.no === freeNo(was) || !inv.no || inv.no.startsWith(PRE[was])) inv.no = freeNo(inv.type); draw(); save(); };
function open2(x) { inv = x; qrFor = '\0'; qrSrc = ''; $('#kind').value = inv.type; draw(); panel(); code(); store.set('open', inv.id); }
function make(from) { save(true); const n = fresh(store.get('me', null)); if (from) { const c = copy(from); ['type', 'cur', 'lang', 'to', 'lines', 'disc', 'discKind', 'ship', 'on', 'cols', 'labels', 'fields', 'notes', 'pay', 'payKind', 'payTo', 'tax', 'taxName', 'split', 'rate', 'look', 'logo', 'sign', 'whole', 'inWords', 'shipTax'].forEach((k) => { n[k] = c[k]; }); } n.no = freeNo(n.type); open2(n); scrollTo({ top: 0 }); if (!from) focus(n.from.name ? 'to.name' : 'from.name'); save(); }
$('#new').onclick = () => { leave(); make(); };

// ---- The book ----
let filter = 'all'; let find = '';
const NAMES = { draft: 'Draft', sent: 'Sent', late: 'Overdue', paid: 'Paid' };
function shelf() {
  const list = book.filter((x) => (filter === 'all' || state(x) === filter || (filter === 'sent' && state(x) === 'late')) && `${x.no} ${x.to.name} ${x.lines.map((l) => l.d).join(' ')}`.toLowerCase().includes(find)).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.at - a.at);
  const owed = {}; book.filter((x) => ['sent', 'late'].includes(state(x)) && x.type === 'invoice').forEach((x) => { owed[x.cur] = (owed[x.cur] || 0) + sums(x).due; }); const o = Object.entries(owed);
  $('#owed').innerHTML = o.length ? `You are owed ${o.map(([c, n]) => `<b>${esc(money({ cur: c, lang: 'en' }, n))}</b>`).join(' and ')}.` : book.length ? 'Nobody owes you anything.' : '';
  $$('#filters button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === filter)));
  $('#slips').innerHTML = list.length ? list.slice(0, 300).map((x) => { const st = state(x); const s = sums(x); return `<li class="${st}" data-id="${x.id}"><button class="open"><b class="serial">${esc(x.no || 'No number')}</b><span class="nm">${esc(x.to.name || 'No name yet')}</span><span class="dt">${esc(day({ lang: 'en' }, x.date))}</span><span class="am">${x.type === 'delivery' ? '' : esc(money({ ...x, lang: 'en' }, s.total))}</span><em>${x.type === 'invoice' ? NAMES[st] : `${WORDS.en[x.type]}, ${NAMES[st].toLowerCase()}`}</em></button><div class="do">${['sent', 'late', 'draft'].includes(st) && ['invoice', 'proforma'].includes(x.type) && s.due > 0 ? '<button data-d="paid">Money came in</button>' : ''}${['quote', 'proforma'].includes(x.type) ? '<button data-d="turn">Make the invoice</button>' : ''}<button data-d="copy">Copy</button><button data-d="bin">Delete</button></div></li>`; }).join('') : `<li class="none">${book.length ? 'Nothing here.' : 'Every invoice you make is kept here, in this browser.'}</li>`;
}
$('#slips').onclick = (e) => {
  const li = e.target.closest('li[data-id]'); if (!li) return; const x = book.find((y) => y.id === li.dataset.id); const d = e.target.dataset.d;
  if (!d && e.target.closest('.open')) { closeAll(); open2(x); return; }
  if (d === 'copy') { closeAll(); make(x); say('Copied with a new number and today’s date.'); }
  if (d === 'turn') { closeAll(); const c = copy(x); c.type = 'invoice'; ['valid'].forEach((k) => delete c.labels[k]); make(c); say(`Made from ${x.no}.`); }
  if (d === 'bin') { const i = book.indexOf(x); book.splice(i, 1); store.set('book', book); if (inv.id === x.id) open2(fresh(store.get('me', null))); inv.no = freeNo(inv.type); shelf(); count(); say(`${x.no} deleted.`, 'Undo', () => { book.splice(i, 0, x); store.set('book', book); shelf(); count(); }); }
  if (d === 'paid') { const s = sums(x); const f = document.createElement('form'); f.className = 'got'; f.innerHTML = `<label>How much <input inputmode="decimal" value="${s.due}" required></label><label>When <input type="date" value="${today()}" required></label><button>Save</button>`; f.onsubmit = (z) => { z.preventDefault(); const [a, w] = $$('input', f); const n = num(a.value); if (!n) return; x.paid.push({ a: String(n), d: w.value }); if (!x.sent) x.sent = x.date || today(); store.set('book', book); if (inv.id === x.id) { inv = x; draw(); } shelf(); count(); }; $('.do', li).replaceWith(f); $('input', f).select(); }
};
$('#filters').onclick = (e) => { if (e.target.dataset.f) { filter = e.target.dataset.f; shelf(); } };
$('#find').oninput = (e) => { find = e.target.value.trim().toLowerCase(); shelf(); };
const give = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); };
$('#csv').onclick = () => { const q = (v) => { let s = String(v ?? ''); if (/^[=+@\t]|^-(?![\d.])/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; }; const rows = [['Type', 'Number', 'Date', 'Pay by', 'Customer', 'Customer tax number', 'Currency', 'Before tax', 'Tax', 'Total', 'Paid', 'Still to pay', 'Status'], ...book.map((x) => { const s = sums(x); return [WORDS.en[x.type], x.no, x.date, x.due, x.to.name, x.to.tax, x.cur, s.total - s.tax - s.round, s.tax, s.total, s.paid, s.due, NAMES[state(x)]].map((v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)); })]; give(`invoices ${today()}.csv`, `\ufeff${rows.map((r) => r.map(q).join(',')).join('\r\n')}`, 'text/csv'); };
$('#backup').onclick = () => give(`counterfoil backup ${today()}.json`, JSON.stringify({ counterfoil: 1, book, img, me: store.get('me', null) }), 'application/json');
$('#restore').onclick = () => { const i = $('#file'); i.value = ''; i.accept = '.json,application/json'; i.onchange = async () => { try { const d = JSON.parse(await i.files[0].text()); if (!d.counterfoil || !Array.isArray(d.book)) throw new Error('not ours'); const have = new Set(book.map((x) => x.id)); const add = d.book.filter((x) => x && x.id && !have.has(x.id)).map((x) => ({ ...safe(x), id: String(x.id).replace(/\W/g, ''), at: +x.at || Date.now(), sent: /^\d{4}-\d\d-\d\d$/.test(x.sent) ? x.sent : '', on: { disc: !!x.on?.disc, ship: !!x.on?.ship }, place: PLACES[x.place] ? x.place : 'ZZ', days: num(x.days) })); Object.entries(d.img || {}).forEach(([k, v]) => { if (/^\w+$/.test(k) && /^data:image\/png;base64,/.test(v)) img[k] = v; }); book.push(...add); store.set('img', img); store.set('book', book); shelf(); count(); say(`${add.length} brought back.`); } catch (e) { say('That is not a Counterfoil backup.'); } }; i.click(); };

// ---- Signing with a finger ----
function signing() {
  const d = $('#signing'); const c = $('canvas', d); d.showModal(); const g = c.getContext('2d'); c.width = c.clientWidth * 2; c.height = c.clientHeight * 2; g.lineWidth = 5; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#14264f'; let p = null; let any = false; let box = [1e9, 1e9, 0, 0];
  const xy = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
  c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); p = xy(e); }; c.onpointermove = (e) => { if (!p) return; for (const ev of e.getCoalescedEvents?.() || [e]) { const q = xy(ev); g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); p = q; any = true; box = [Math.min(box[0], q[0]), Math.min(box[1], q[1]), Math.max(box[2], q[0]), Math.max(box[3], q[1])]; } }; c.onpointerup = c.onpointercancel = () => { p = null; };
  $('.again', d).onclick = () => { g.clearRect(0, 0, c.width, c.height); any = false; box = [1e9, 1e9, 0, 0]; }; $('.no', d).onclick = () => d.close();
  $('.ok', d).onclick = () => { if (any) { const x = Math.max(0, box[0] - 8); const y = Math.max(0, box[1] - 8); const w = Math.min(c.width - x, box[2] - x + 8); const h = Math.min(c.height - y, box[3] - y + 8); const o = document.createElement('canvas'); o.width = w; o.height = h; o.getContext('2d').drawImage(c, x, y, w, h, 0, 0, w, h); keep('sign', o.toDataURL('image/png')); } d.close(); };
}

// ---- Rooms, messages, keys ----
let sayT = 0;
function say(t, b, f) { const s = $('#say'); s.replaceChildren(t); if (b) { const x = document.createElement('button'); x.textContent = b; x.onclick = () => { s.hidden = true; f(); }; s.append(' ', x); } s.hidden = false; clearTimeout(sayT); sayT = setTimeout(() => { s.hidden = true; }, b ? 7000 : 3600); }
function room(k) { const o = document.body.dataset.room === k ? '' : k; document.body.dataset.room = o; $('#look-b').setAttribute('aria-expanded', String(o === 'look')); $('#book-b').setAttribute('aria-expanded', String(o === 'book')); if (o === 'book') { save(true); shelf(); $('#book h2').focus(); } }
const big = matchMedia('(min-width:1100px)');
const closeAll = () => { const o = document.body.dataset.room; if (o === 'book' && big.matches) room('look'); else if (o) room(o); };
const leave = () => { if (!(big.matches && document.body.dataset.room === 'look')) closeAll(); };
$('#look-b').onclick = () => room('look'); $('#book-b').onclick = () => room('book'); $$('.shut').forEach((b) => { b.onclick = closeAll; });
addEventListener('keydown', (e) => { const m = e.ctrlKey || e.metaKey; if (m && e.key.toLowerCase() === 's') { e.preventDefault(); download(); } else if (m && e.key.toLowerCase() === 'p') { e.preventDefault(); printIt(); } else if (e.key === 'Escape' && !$('#signing').open) closeAll(); });
addEventListener('pagehide', () => save(true)); addEventListener('visibilitychange', () => { if (document.hidden) save(true); });
addEventListener('storage', (e) => { if (e.key === 'cf-book' && document.hidden) { book = store.get('book', []); const x = book.find((y) => y.id === inv.id); if (x) { inv = x; draw(); } count(); } });
desk.addEventListener('input', () => { if (inv.payKind) { clearTimeout(tidy.t); tidy.t = setTimeout(code, 500); } });
function tidy() { $('#kind').value = inv.type; $('#ruler').textContent = ''; }

const SAMPLE = { type: 'invoice', to: { name: 'Harbour Lane Studio', addr: '14 Quay Street\nBristol BS1 4DJ', tax: '' }, from: { name: 'Marlow Joinery Ltd', addr: 'Unit 3, Mill Road, Bath BA2 3QX\naccounts@marlowjoinery.example', tax: 'VAT 123 4567 89' }, lines: [['Oak reception desk, made to measure', '1', '1850'], ['Wall shelves, 1200 mm', '6', '94.50'], ['Fitting, two people', '7.5', '68']].map(([d, q, p]) => ({ ...blank(d), q, p })), pay: 'Marlow Joinery Ltd\nSort code 00-00-00, account 00000000', notes: 'Thank you. The oak needs oil again in about six months.' };
$('#demo').onclick = () => { leave(); const n = fresh(null); apply(n, 'GB'); Object.assign(n, copy(SAMPLE)); n.no = 'INV-0042'; const me = store.get('me', null); inv = n; draw(); panel(); $('#kind').value = 'invoice'; save(true); store.set('me', me); scrollTo({ top: 0 }); say('A made-up example. Change anything, or press New for your own.'); };

async function start() {
  if (seen) {
    document.body.classList.add('guest');
    try { const [o, im] = JSON.parse(new TextDecoder().decode(await through(un64(seen), new DecompressionStream('deflate-raw')))); inv = safe(o); img = {}; Object.entries(im || {}).forEach(([k, v]) => { if (/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(v)) img[k] = v; }); qrSrc = ''; await code(); desk.className = 'sheet draft'; desk.innerHTML = paper(inv, { img, qr: qrSrc }); face(); $('#guest').textContent = `${label(inv, inv.type)} ${inv.no}${inv.from.name ? `, ${inv.from.name}` : ''}`; } catch (e) { desk.innerHTML = '<p class="bad">This link is cut off or damaged. Ask for it again.</p>'; $('#save').hidden = true; }
    return;
  }
  const id = store.get('open', ''); const x = book.find((y) => y.id === id) || store.get('draft', null); if (x && !x.id) open2(fresh(store.get('me', null))); else open2(x || fresh(store.get('me', null))); if (isEmpty(inv)) { inv.no = freeNo(inv.type); inv.date = today(); inv.due = later(inv.date, +inv.days || 0); draw(); } count();
  if (matchMedia('(min-width:1100px)').matches) { document.body.dataset.room = 'look'; $('#look-b').setAttribute('aria-expanded', 'true'); if (isEmpty(inv)) focus(inv.from.name ? 'to.name' : 'from.name'); }
}
addEventListener('hashchange', () => location.reload());
start();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
