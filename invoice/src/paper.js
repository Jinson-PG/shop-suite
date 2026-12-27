// The invoice itself. The same function draws the sheet you type on and the sheet that goes into the PDF.
import { sums, num, places, words } from './sums.js';
import { WORDS } from './words.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const LOC = { en: 'en-GB', es: 'es', fr: 'fr', de: 'de', pt: 'pt', it: 'it', nl: 'nl', ar: 'ar-AE-u-nu-latn', hi: 'hi-IN-u-nu-latn', ml: 'ml-IN-u-nu-latn' };
const loc = (inv) => (inv.lang === 'en' ? ({ INR: 'en-IN', USD: 'en-US' }[inv.cur] || 'en-GB') : LOC[inv.lang] || 'en-GB');
const flat = (s) => s.replace(/[\u202f\u2009]/g, '\u00a0').replace(/[\u200e\u200f\u061c]/g, '');
export function money(inv, n, bare) {
  const p = places(inv.cur);
  try { return flat(new Intl.NumberFormat(loc(inv), bare ? { minimumFractionDigits: p, maximumFractionDigits: p } : { style: 'currency', currency: inv.cur, currencyDisplay: 'narrowSymbol' }).format(n)); } catch (e) { return `${inv.cur} ${n.toFixed(p)}`; }
}
export const day = (inv, iso) => { if (!/^\d{4}-\d\d-\d\d$/.test(iso || '')) return ''; const [y, m, d] = iso.split('-').map(Number); return flat(new Intl.DateTimeFormat(LOC[inv.lang] || 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(y, m - 1, d))); };
export const label = (inv, k) => inv.labels[k] || (WORDS[inv.lang] || WORDS.en)[k];
const pic = (s) => (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s || '') ? s : '');
export const tint = (s) => (/^#[0-9a-f]{6}$/i.test(s) ? s : '#1c3f94');
const dark = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(tint(h).slice(i, i + 2), 16)); return r * 0.299 + g * 0.587 + b * 0.114 < 160; };

export function totals(inv, s, ed) {
  const f = field(inv, ed); const L = (k) => f(`labels.${k}`, '', { v: label(inv, k), lab: 1 });
  const row = (c, a, b, x = '') => `<div class="t ${c}"><span>${a}</span><b data-t="${c}">${b}</b>${x}</div>`;
  const x = (k, name) => (ed ? `<button class="x" data-off="${k}" aria-label="Remove ${name}">×</button>` : '');
  const out = []; const m = (n) => money(inv, n); const many = s.off || s.ship || inv.tax !== 'none' || inv.on?.disc || inv.on?.ship || s.round;
  if (many) out.push(row('sub', L('sub'), m(s.sub)));
  if (ed ? inv.on?.disc : s.off) out.push(row('off', `${L('off')} ${inv.discKind === '%' || ed ? f('disc', '0', { num: 1 }) : ''}${ed ? `<button class="kind" data-act="kind" aria-label="Percent or amount">${inv.discKind === '%' ? '%' : esc(inv.cur)}</button>` : inv.discKind === '%' ? '%' : ''}`, `−${m(s.off)}`, x('disc', 'discount')));
  if (ed ? inv.on?.ship : s.ship) out.push(row('ship', `${L('ship')} ${ed ? f('ship', '0', { num: 1 }) : ''}`, m(s.ship), x('ship', 'delivery')));
  if (inv.tax !== 'none') {
    const inc = inv.tax === 'in'; const name = f('taxName', 'Tax'); const list = s.taxes.length ? s.taxes : [{ rate: num(inv.rate), tax: 0, base: 0 }];
    list.forEach((t, i) => {
      const rate = ed && !inv.cols.tax && i === 0 && !inv.split ? f('rate', '0', { num: 1 }) : esc(t.rate);
      const over = list.length > 1 ? ` ${label(inv, 'on')} ${m(t.base)}` : '';
      if (inv.split && !inc) { const a = t.tax / 2; const b = a; out.push(row(`tax${i}`, `${f('split1', 'CGST')} ${t.rate / 2}%${over}`, m(a), i ? '' : x('tax', 'tax')), row(`taxb${i}`, `${f('split2', 'SGST')} ${t.rate / 2}%${over}`, m(b))); } else out.push(row(`tax${i}${inc ? ' inc' : ''}`, `${inc ? `${label(inv, 'incl')} ` : ''}${name} ${rate}%${over}`, m(t.tax), i ? '' : x('tax', 'tax')));
    });
  }
  if (s.round) out.push(row('round', L('round'), m(s.round)));
  out.push(row('total', L('total'), m(s.total)));
  if (s.paid) out.push(row('paid', L('paid'), `−${m(s.paid)}`), row('left', L('left'), m(s.due)));
  if (inv.inWords) out.push(`<p class="inwords" data-t="words">${esc(words(s.total, inv.cur))}</p>`);
  if (ed) { const add = [!inv.on?.disc && ['disc', 'discount'], !inv.on?.ship && ['ship', 'delivery'], inv.tax === 'none' && ['tax', 'tax']].filter(Boolean); if (add.length) out.push(`<div class="add">Add ${add.map(([k, n]) => `<button data-on="${k}">${n}</button>`).join(' ')}</div>`); }
  return out.join('');
}
const at = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
function field(inv, ed) {
  return (k, ph = '', o = {}) => {
    const v = o.v ?? at(inv, k) ?? '';
    if (!ed) return `<span>${esc(v)}</span>`;
    return `<span class="f${o.lab ? ' lab' : ''}${o.num ? ' n' : ''}" contenteditable="plaintext-only" role="textbox" spellcheck="false" data-k="${k}" data-ph="${esc(ph)}" aria-label="${esc(o.name || ph || k.split('.').pop())}"${o.num ? ' inputmode="decimal"' : ''}${o.many ? ' aria-multiline="true"' : ''} enterkeyhint="${o.many ? 'enter' : 'next'}">${esc(v)}</span>`;
  };
}
export function cols(inv) {
  const c = inv.cols; const isNote = inv.type === 'delivery';
  const all = [['d', 'item', 'minmax(0,1fr)'], c.code && ['h', 'code', '78px'], ['q', 'qty', '58px'], c.unit && ['u', 'unit', '62px'], !isNote && ['p', 'price', '92px'], !isNote && c.disc && ['s', 'disc', '66px'], !isNote && c.tax && inv.tax !== 'none' && ['t', 'taxc', '56px'], !isNote && ['a', 'amount', '112px']].filter(Boolean);
  const slim = { h: '62px', q: '38px', u: '44px', p: '74px', s: '58px', t: '40px', a: '86px' };
  return all.length > 6 ? all.map((x) => [x[0], x[1], slim[x[0]] || x[2]]) : all;
}
export function paper(inv, { ed = false, img = {}, qr = '' } = {}) {
  const f = field(inv, ed); const s = sums(inv); const L = (k) => f(`labels.${k}`, '', { v: label(inv, k), lab: 1 });
  const C = cols(inv); const logo = pic(img[inv.logo]); const sign = pic(img[inv.sign]); const note = inv.type === 'delivery'; const lines = (t) => String(t || '').split('\n').map((x) => `<p class="block">${esc(x) || '&nbsp;'}</p>`).join('');
  const who = (k, name, a, b, c) => `<div class="who ${k}"><h2>${L(k)}</h2><div class="name">${f(`${k}.name`, a, { name })}</div>${ed || inv[k].addr ? `<div class="addr">${f(`${k}.addr`, b, { many: 1 })}</div>` : ''}${ed || inv[k].tax ? `<div class="tid">${f(`${k}.tax`, c)}</div>` : ''}</div>`;
  const date = (k, lab) => (ed || inv[k] ? `<div class="m"><span>${L(lab)}</span><b>${ed ? `<label class="date"><span data-d="${k}">${esc(day(inv, inv[k]) || 'Pick a day')}</span><input type="date" data-k="${k}" value="${esc(inv[k])}" aria-label="${esc(label(inv, lab))}"></label>` : esc(day(inv, inv[k]))}</b></div>` : '');
  const cell = (l, i, [k]) => {
    const K = `lines.${i}.${k}`;
    if (k === 'a') return `<span class="c a" data-t="line${i}">${money(inv, s.lines[i], 1)}</span>`;
    if (!ed) return `<span class="c ${k}">${esc(k === 'p' && l.p !== '' ? money(inv, num(l.p), 1) : k === 's' && num(l.s) ? `${num(l.s)}%` : k === 't' ? `${num(l.t === '' || l.t == null ? inv.rate : l.t)}%` : k === 'q' ? (l.q === '' ? '1' : l.q) + (inv.look.paper === 'slip' && inv.type !== 'delivery' ? ' ×' : '') : l[k])}</span>`;
    return `<span class="c ${k}">${f(K, { d: i ? 'Next line' : 'What did you sell or do?', q: '1', p: '0', s: '0', t: String(inv.rate || 0), h: '', u: '' }[k], { num: 'qpst'.includes(k), many: k === 'd', name: `${label(inv, C.find((x) => x[0] === k)[1])}, line ${i + 1}` })}</span>`;
  };
  const extra = (inv.fields || []).map((x, i) => (ed || x.v ? `<div class="m"><span>${f(`fields.${i}.l`, 'Name')}</span><b>${f(`fields.${i}.v`, 'Value')}</b>${ed ? `<button class="x" data-field="${i}" aria-label="Remove this field">×</button>` : ''}</div>` : '')).join('');
  return `<article class="paper l-${esc(inv.look.layout)} s-${esc(inv.look.paper)}${dark(inv.look.color) ? ' inkw' : ''}" lang="${esc(inv.lang)}" dir="${inv.lang === 'ar' ? 'rtl' : 'ltr'}" data-font="${esc(inv.look.font)}" style="--c:${tint(inv.look.color)};--cols:${C.map((c) => c[2]).join(' ')};--gap:${C.length > 6 ? 9 : 14}px">
<header class="hd block"><div class="logo">${logo ? `<img src="${logo}" alt="Logo">${ed ? '<button class="x" data-act="nologo" aria-label="Remove logo">×</button>' : ''}` : ed ? '<button class="addlogo" data-act="logo">Add your logo</button>' : ''}</div><div class="ti"><h1>${L(inv.type)}</h1><div class="no"><span>${L('no')}</span> <b>${f('no', '0001', { name: 'Number' })}</b></div></div></header>
<section class="parties block">${who('from', 'Your name or company', 'Your name or company', 'Address, phone, email', 'Tax or registration number')}${who('to', 'Customer', 'Who is it for?', 'Their address', 'Their tax number')}<div class="meta">${date('date', 'date')}${['receipt', 'credit', 'delivery'].includes(inv.type) ? '' : date('due', inv.type === 'quote' ? 'valid' : 'due')}${extra}${ed ? '<button class="more" data-act="field">Add a field</button>' : ''}</div></section>
<section class="lines"><div class="r head">${C.map(([k, w]) => `<span class="c ${k}">${L(w)}</span>`).join('')}</div>${inv.lines.map((l, i) => (!ed && !l.d && !num(l.p) ? '' : `<div class="r block" data-i="${i}">${C.map((c) => cell(l, i, c)).join('')}${ed ? `<button class="x" data-del="${i}" aria-label="Remove line ${i + 1}">×</button><button class="grip" data-grip="${i}" aria-label="Move line ${i + 1}. Use the up and down keys">⋮⋮</button>` : ''}</div>`)).join('')}${ed ? '<button class="more line" data-act="line">Add a line</button>' : ''}</section>
${note ? '' : `<section class="sum block" data-sum>${totals(inv, s, ed)}</section>`}
${ed || inv.pay || qr ? `<section class="pay block"><div><h2>${L('pay')}</h2><div class="free">${f('pay', 'Bank name, account number, or a payment link', { many: 1 })}</div></div>${qr ? `<img class="qr" src="${esc(qr)}" alt="QR code to pay">` : ''}</section>` : ''}
${ed ? `<section class="notes"><h2>${L('notes')}</h2><div class="free">${f('notes', 'Thank you, terms, anything else', { many: 1 })}</div></section>` : inv.notes ? `<section class="notes"><h2 class="block">${L('notes')}</h2><div class="free">${lines(inv.notes)}</div></section>` : ''}
${sign ? `<section class="sign block"><img src="${sign}" alt="Signature">${ed ? '<button class="x" data-act="nosign" aria-label="Remove signature">×</button>' : ''}<span>${L('sign')}</span></section>` : ''}
</article>`;
}
