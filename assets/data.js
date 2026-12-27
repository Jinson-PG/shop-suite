// Shared data for the three apps.
// Money is kept as whole fils (1 dirham = 100 fils) so totals never drift.
// Everything is stored in this browser only. A real shop would use a server here.

const KEY = 'shop-suite-v1';
const VAT = 5; // Percent, already inside the shelf price.

const SHOP = {
  name: 'Marigold Grocers',
  address: 'Al Karama, Dubai',
  lat: 25.2445,
  lng: 55.3037,
};

const RIDERS = ['Imran', 'Joseph', 'Sunil'];

// id, name, unit, category, price, cost, stock, reorder level, supplier, barcode
const CATALOGUE = [
  ['tomatoes', 'Tomatoes', 'kg', 'Vegetables', 550, 360, 18, 8, 'Al Aweer Produce', '1001'],
  ['onions', 'Red onions', 'kg', 'Vegetables', 325, 190, 42, 15, 'Al Aweer Produce', '1002'],
  ['potatoes', 'Potatoes', 'kg', 'Vegetables', 375, 220, 55, 20, 'Al Aweer Produce', '1003'],
  ['carrots', 'Carrots', 'kg', 'Vegetables', 450, 270, 6, 8, 'Al Aweer Produce', '1004'],
  ['peppers', 'Mixed peppers', 'kg', 'Vegetables', 1250, 840, 9, 5, 'Al Aweer Produce', '1005'],
  ['bananas', 'Bananas', 'kg', 'Fruit', 595, 390, 24, 10, 'Al Aweer Produce', '1101'],
  ['apples', 'Apples', 'kg', 'Fruit', 795, 540, 31, 12, 'Al Aweer Produce', '1102'],
  ['oranges', 'Oranges', 'kg', 'Fruit', 695, 460, 27, 12, 'Al Aweer Produce', '1103'],
  ['lemons', 'Lemons', 'kg', 'Fruit', 850, 560, 11, 6, 'Al Aweer Produce', '1104'],
  ['strawberries', 'Strawberries 250 g', 'pack', 'Fruit', 1295, 880, 3, 8, 'Al Aweer Produce', '1105'],
  ['milk', 'Fresh milk 500 ml', 'bottle', 'Dairy', 425, 310, 36, 24, 'Creek Dairy', '2001'],
  ['cheese', 'Aged cheese 200 g', 'piece', 'Dairy', 2150, 1520, 14, 6, 'Creek Dairy', '2002'],
  ['rolls', 'Bread rolls, 2', 'pack', 'Bakery', 300, 160, 16, 10, 'Satwa Bakery', '3001'],
  ['croissant', 'Butter croissant', 'piece', 'Bakery', 550, 290, 7, 10, 'Satwa Bakery', '3002'],
  ['cookies', 'Chocolate cookies, 6', 'pack', 'Bakery', 1150, 690, 19, 8, 'Satwa Bakery', '3003'],
  ['coffee', 'Coffee beans 250 g', 'bag', 'Pantry', 3450, 2380, 12, 5, 'Deira Dry Goods', '4001'],
  ['pasta', 'Dried pasta 500 g', 'pack', 'Pantry', 750, 480, 40, 15, 'Deira Dry Goods', '4002'],
  ['tea', 'Black tea, 50 bags', 'box', 'Pantry', 1375, 920, 22, 10, 'Deira Dry Goods', '4003'],
];

// Made-up customers. The phone numbers are not real.
const PEOPLE = [
  ['Aisha R.', '000 0101', 'Flat 12, 18B Street, Al Karama', 25.2486, 55.3022],
  ['David M.', '000 0102', 'Villa 7, 10 Street, Al Jafiliya', 25.2359, 55.2934],
  ['Leena K.', '000 0103', 'Flat 304, Oud Metha Road', 25.2409, 55.3136],
  ['Omar S.', '000 0104', 'Flat 21, Al Mankhool Road', 25.2528, 55.2946],
  ['Grace T.', '000 0105', 'Flat 606, Umm Hurair Road', 25.2519, 55.3090],
];

const db = { load, save, reset };
let state = load();

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && saved.products) return saved;
  } catch (error) {
    // Private windows can refuse storage. The app then runs on fresh sample data.
  }
  return sampleData();
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (error) {
    toast('This browser is not keeping data. It will be lost when you close the page.');
  }
}

function reset() {
  state = sampleData();
  save();
  location.reload();
}

// Pick up changes made by another open tab, so a sale shows in stock at once.
window.addEventListener('storage', (event) => {
  if (event.key !== KEY) return;
  state = load();
  if (window.render) window.render();
});

function sampleData() {
  const products = CATALOGUE.map(([id, name, unit, category, price, cost, stock, low, supplier, code]) => (
    { id, name, unit, category, price, cost, stock, low, supplier, code }
  ));
  const customers = PEOPLE.map(([name, phone, address, lat, lng], i) => (
    { id: i + 1, name, phone, address, lat, lng, owes: [0, 8450, 0, 3125, 0][i] }
  ));

  // A small repeatable generator, so the sample week looks the same every time.
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const sales = [];
  const now = Date.now();
  let number = 2041;
  for (let back = 6; back >= 0; back -= 1) {
    const day = new Date();
    day.setDate(day.getDate() - back);
    const count = 15 + Math.floor(random() * 11);
    const times = Array.from({ length: count }, () => {
      const at = new Date(day);
      at.setHours(8 + Math.floor(random() * 14), Math.floor(random() * 60), 0, 0);
      return at.getTime();
    }).sort((a, b) => a - b);
    for (const at of times) {
      const lines = [];
      const size = 1 + Math.floor(random() * 5);
      while (lines.length < size) {
        const p = products[Math.floor(random() * products.length)];
        if (lines.some((line) => line.id === p.id)) continue;
        const qty = p.unit === 'kg' ? (1 + Math.floor(random() * 5)) / 2 : 1 + Math.floor(random() * 2);
        lines.push({ id: p.id, name: p.name, unit: p.unit, price: p.price, cost: p.cost, qty });
      }
      const pay = random() < 0.45 ? 'Cash' : 'Card';
      if (at <= now) sales.push({ no: number++, at, lines, discount: 0, pay });
    }
  }

  const deliveries = customers.map((c, i) => ({
    no: 311 + i,
    saleNo: null,
    at: now - (52 - i * 9) * 60000,
    customer: c.name,
    phone: c.phone,
    address: c.address,
    lat: c.lat,
    lng: c.lng,
    items: ['Milk, bread rolls, apples', 'Coffee beans, cookies', 'Potatoes, onions, carrots, tea', 'Aged cheese, tomatoes, pasta', 'Oranges, lemons, milk'][i],
    amount: [2045, 4600, 3150, 4175, 2320][i],
    pay: ['Cash', 'Paid', 'Cash', 'Paid', 'Cash'][i],
    rider: ['Imran', 'Imran', 'Joseph', '', ''][i],
    status: ['On the way', 'On the way', 'Packed', 'Packed', 'Packed'][i],
  }));

  return { products, customers, sales, deliveries, orders: [], nextSale: number, nextDelivery: 316, nextOrder: 88 };
}

// Sums for one bill. Shelf prices include VAT, so VAT is taken out of the total.
function lineTotal(line) {
  return Math.round(line.price * line.qty);
}

function billTotals(sale) {
  const goods = sale.lines.reduce((sum, line) => sum + lineTotal(line), 0);
  const discount = Math.round(goods * (sale.discount || 0) / 100);
  const total = goods - discount;
  const vat = Math.round(total * VAT / (100 + VAT));
  return { goods, discount, total, vat };
}

function money(fils) {
  return (fils / 100).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function toFils(text) {
  return Math.max(0, Math.round((parseFloat(text) || 0) * 100));
}

function quantity(n) {
  return String(Math.round(n * 1000) / 1000);
}

// "3 packs", "1 pack", "2.5 kg"
function amountOf(n, unit) {
  const word = unit === 'kg' || n === 1 ? unit : unit === 'box' ? 'boxes' : `${unit}s`;
  return `${quantity(n)} ${word}`;
}

function clock(at) {
  return new Date(at).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' });
}

function sameDay(a, b) {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

function product(id) {
  return state.products.find((p) => p.id === id);
}

function photo(p) {
  return p.photo === false ? '' : `../assets/img/${p.id}.webp`;
}

function $(selector) {
  return document.querySelector(selector);
}

function escapeHtml(text) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
  return String(text ?? '').replace(/[&<>"]/g, (c) => map[c]);
}

let toastTimer;
function toast(message) {
  let box = $('.toast');
  if (!box) {
    box = document.createElement('div');
    box.className = 'toast';
    box.setAttribute('role', 'status');
    document.body.append(box);
  }
  box.textContent = message;
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, 2600);
}

// Buttons marked data-close shut the dialog they sit in.
document.addEventListener('click', (event) => {
  if (event.target.matches('[data-close]')) event.target.closest('dialog').close();
  if (event.target.matches('[data-reset]')) db.reset();
});
