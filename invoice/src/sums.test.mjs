import { sums, words, parse, num, nextNo, places } from './sums.js';
import assert from 'node:assert';
const b = (o) => ({ cur: 'EUR', cols: {}, lines: [], disc: '', discKind: '%', tax: 'add', rate: 20, ship: '', ...o }); const e = assert.deepStrictEqual;
let s = sums(b({ lines: [{ q: 2, p: 50 }, { q: 1, p: 100 }], disc: 10 })); e([s.sub, s.off, s.tax, s.total], [200, 20, 36, 216]);
s = sums(b({ lines: [{ q: 1, p: 120 }], tax: 'in' })); e([s.taxes[0].base, s.tax, s.total], [100, 20, 120]);
s = sums(b({ cols: { tax: 1 }, lines: [{ q: 1, p: 100, t: 5 }, { q: 1, p: 100, t: 18 }, { q: 1, p: 100, t: 0 }], cur: 'INR' })); e(s.taxes.map((x) => x.tax), [5, 18]); e(s.total, 323);
s = sums(b({ lines: [{ q: 3, p: '1.115' }], rate: 0 })); e(s.total, 3.35);
s = sums(b({ cur: 'JPY', lines: [{ q: 1, p: 999 }], rate: 10 })); e([s.tax, s.total], [100, 1099]);
s = sums(b({ cur: 'KWD', lines: [{ q: 1, p: '1.2345' }], rate: 0 })); e(s.total, 1.235);
s = sums(b({ whole: 1, lines: [{ q: 1, p: 99.6 }], rate: 0, paid: [{ a: 40 }] })); e([s.round, s.total, s.due], [0.4, 100, 60]);
s = sums(b({ lines: [{ q: 1, p: 50 }], disc: 80, discKind: 'amt' })); e(s.total, 0);
s = sums(b({ lines: [{ q: 1, p: 100 }], ship: 10, shipTax: 1 })); e(s.total, 132);
s = sums(b({ lines: [{ q: '', p: '1.234,50' }], rate: 0 })); e(s.total, 1234.5);
e([num('1,25,000'), num('1,250.75'), num('1.250,75'), num('12,5'), num('₹ 1,500'), num('-5'), num('abc')], [125000, 1250.75, 1250.75, 12.5, 1500, -5, 0]);
e(words(125430.5, 'INR'), 'One lakh twenty-five thousand four hundred and thirty Indian rupees and 50/100 only');
e(words(1000000, 'USD'), 'One million US dollars only'); e(words(0, 'USD'), 'Zero US dollars only');
e(parse('3 x Chairs @ 45'), [{ d: 'Chairs', q: '3', p: '45' }]); e(parse('Design\t2\t150\t300\nHosting\t99'), [{ d: 'Design', q: '2', p: '150' }, { d: 'Hosting', q: '1', p: '99' }]); e(parse('2 x 4 timber'), [{ d: '4 timber', q: '2', p: '' }]);
e(nextNo('INV-0009'), 'INV-0010'); e(nextNo('2026/099'), '2026/100'); console.log('sums ok');
s = sums(b({ split: 1, rate: 18, lines: [{ q: 1, p: '2912.40' }] })); e(s.tax, 524.24);console.log('split ok')
