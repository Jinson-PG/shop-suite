// All the arithmetic, kept apart so it can be tested on its own.
export const num = (v) => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  let s = String(v ?? '').replace(/[^\d.,-]/g, '');
  const c = s.lastIndexOf(','); const d = s.lastIndexOf('.');
  if (c > -1 && d > -1) s = c > d ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (c > -1) s = /^-?\d{1,3}(,\d{2,3})*,\d{3}$/.test(s) ? s.replace(/,/g, '') : s.replace(/,(?=.*,)/g, '').replace(',', '.');
  const n = parseFloat(s); return Number.isFinite(n) ? n : 0;
};
export const places = (cur) => { try { return new Intl.NumberFormat('en', { style: 'currency', currency: cur }).resolvedOptions().maximumFractionDigits; } catch (e) { return 2; } };
export const round = (n, p = 2) => { const f = 10 ** p; return (Math.sign(n) * Math.round((Math.abs(n) + 1e-9) * f)) / f || 0; };

export function sums(inv) {
  const p = places(inv.cur); const r = (n) => round(n, p);
  const lines = inv.lines.map((l) => r(num(l.q === '' || l.q == null ? 1 : l.q) * num(l.p) * (1 - (inv.cols.disc ? num(l.s) : 0) / 100)));
  const sub = r(lines.reduce((a, b) => a + b, 0));
  const off = r(Math.min(sub > 0 ? sub : 0, inv.discKind === 'amt' ? num(inv.disc) : sub * num(inv.disc) / 100));
  const ship = r(num(inv.ship));
  // The discount comes off every line in proportion, before tax.
  const keep = sub ? (sub - off) / sub : 1;
  const by = new Map();
  if (inv.tax !== 'none') {
    inv.lines.forEach((l, i) => { const t = num(inv.cols.tax ? (l.t === '' || l.t == null ? inv.rate : l.t) : inv.rate); if (lines[i]) by.set(t, (by.get(t) || 0) + lines[i] * keep); });
    if (ship && inv.shipTax) { const t = num(inv.rate); by.set(t, (by.get(t) || 0) + ship); }
  }
  const taxes = [...by].filter(([t]) => t > 0).sort((a, b) => a[0] - b[0]).map(([t, base]) => ({ rate: t, base: r(inv.tax === 'in' ? base / (1 + t / 100) : base), tax: inv.tax === 'in' ? r(base - base / (1 + t / 100)) : inv.split ? r(2 * r(r(base) * t / 200)) : r(base * t / 100) }));
  const tax = r(taxes.reduce((a, b) => a + b.tax, 0));
  const exact = r(sub - off + ship + (inv.tax === 'add' ? tax : 0));
  const total = inv.whole ? Math.round(exact) : exact;
  const paid = r((inv.paid || []).reduce((a, x) => a + num(x.a), 0));
  return { lines, sub, off, ship, taxes, tax, round: r(total - exact), total, paid, due: r(total - paid) };
}

const W1 = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const W10 = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const under = (n) => { const h = Math.floor(n / 100); const t = n % 100; const a = t < 20 ? W1[t] : W10[Math.floor(t / 10)] + (t % 10 ? `-${W1[t % 10]}` : ''); return [h ? `${W1[h]} hundred` : '', a].filter(Boolean).join(h && t ? ' and ' : ''); };
export function words(n, cur) {
  const p = places(cur); const whole = Math.floor(Math.abs(n) + 1e-9); const part = Math.round((Math.abs(n) - whole) * 10 ** p);
  const steps = ['INR', 'PKR', 'BDT', 'NPR', 'LKR'].includes(cur) ? [[1e7, 'crore'], [1e5, 'lakh'], [1e3, 'thousand']] : [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']];
  const say = (v) => { if (!v) return ''; for (const [s, w] of steps) if (v >= s) return `${say(Math.floor(v / s))} ${w}${v % s ? ` ${say(v % s)}` : ''}`; return under(v); };
  let name = cur; try { name = new Intl.NumberFormat('en', { style: 'currency', currency: cur, currencyDisplay: 'name' }).formatToParts(2).find((x) => x.type === 'currency').value; } catch (e) { /* unknown code */ }
  const s = `${n < 0 ? 'minus ' : ''}${say(whole) || 'zero'} ${name}${part ? ` and ${part}/${10 ** p}` : ''} only`;
  return s[0].toUpperCase() + s.slice(1);
}
// "3 x Chairs @ 45" or rows pasted from a spreadsheet.
export function parse(text) {
  return text.replace(/\r/g, '').split('\n').filter((x) => x.trim()).map((row) => {
    const c = row.split('\t').map((x) => x.trim());
    if (c.length > 1) { const n = (x) => x !== '' && /^[^\p{L}]*\d[\d.,\s]*[^\p{L}]*$/u.test(x); const nums = c.slice(1).filter(n); return { d: c[0], q: nums.length > 1 ? String(num(nums[0])) : '1', p: nums.length ? String(num(nums[nums.length > 2 ? 1 : nums.length - 1])) : '' }; }
    const m = row.trim().match(/^(?:(\d+(?:[.,]\d+)?)\s*[x×*]\s+)?(.+?)(?:\s+@\s*\D{0,3}(\d[\d.,]*))?$/);
    return { d: m[2], q: m[1] ? String(num(m[1])) : '', p: m[3] ? String(num(m[3])) : '' };
  });
}
export function nextNo(no) { const m = String(no).match(/^(.*?)(\d+)(\D*)$/); return m ? m[1] + String(+m[2] + 1).padStart(m[2].length, '0') + m[3] : `${no}-2`; }
