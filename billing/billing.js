// The counter screen: build a bill, take payment, print the receipt.

let bill = { lines: [], discount: 0 };
let category = 'All';
let view = 'sell';
let mode = ''; // 'Account' or 'Delivery' while the customer box is open.

function render() {
  drawCategories();
  drawGrid();
  drawBill();
  if (view === 'bills') drawPastBills();
}

function matches(p, text) {
  return p.name.toLowerCase().includes(text) || p.code.startsWith(text);
}

function drawCategories() {
  const names = ['All', ...new Set(state.products.map((p) => p.category))];
  $('#cats').innerHTML = names
    .map((name) => `<button data-cat="${name}" aria-pressed="${name === category}">${name}</button>`)
    .join('');
}

function drawGrid() {
  const text = $('#search').value.trim().toLowerCase();
  const shown = state.products.filter((p) => (category === 'All' || text || p.category === category) && matches(p, text));
  $('#grid').innerHTML = shown.map((p) => {
    const left = p.stock - inBill(p.id);
    const note = left <= 0 ? 'none left' : left <= p.low ? `${quantity(left)} left` : `per ${p.unit}`;
    const picture = photo(p) ? `<img src="${photo(p)}" alt="" width="180" height="96">` : '<i class="none"></i>';
    return `<button class="item" data-add="${escapeHtml(p.id)}">${picture}<span>${escapeHtml(p.name)}</span>
      <b>${money(p.price)} <small class="${left <= p.low ? 'warn' : ''}">${note}</small></b></button>`;
  }).join('') || '<p class="empty">No product matches that.</p>';
}

function inBill(id) {
  const line = bill.lines.find((l) => l.id === id);
  return line ? line.qty : 0;
}

function add(id) {
  const p = product(id);
  if (p.stock - inBill(id) <= 0) return toast(`${p.name}: none left in stock`);
  const line = bill.lines.find((l) => l.id === id);
  if (line) line.qty = Math.min(p.stock, line.qty + 1);
  else bill.lines.push({ id, name: p.name, unit: p.unit, price: p.price, cost: p.cost, qty: Math.min(1, p.stock) });
  render();
  $('#lines').scrollTop = 1e6;
}

function setQuantity(id, value) {
  const p = product(id);
  let qty = Math.max(0, parseFloat(value) || 0);
  qty = p.unit === 'kg' ? Math.round(qty * 1000) / 1000 : Math.floor(qty);
  if (qty > p.stock) {
    qty = p.stock;
    toast(`Only ${amountOf(p.stock, p.unit)} of ${p.name} in stock`);
  }
  if (qty === 0) bill.lines = bill.lines.filter((l) => l.id !== id);
  else bill.lines.find((l) => l.id === id).qty = qty;
  render();
}

function drawBill() {
  const { goods, discount, total, vat } = billTotals(bill);
  $('#billNo').textContent = `Bill ${state.nextSale}`;
  $('#clear').hidden = !bill.lines.length;
  $('#lines').innerHTML = bill.lines.map((line) => `
    <div class="line" data-line="${escapeHtml(line.id)}">
      <div>${escapeHtml(line.name)}<small>${money(line.price)} per ${line.unit}</small></div>
      <div class="step">
        <button data-step="-1" aria-label="Less ${escapeHtml(line.name)}">&minus;</button>
        <input type="number" min="0" step="any" value="${quantity(line.qty)}" inputmode="decimal" aria-label="Quantity of ${escapeHtml(line.name)}">
        <button data-step="1" aria-label="More ${escapeHtml(line.name)}">+</button>
      </div>
      <div class="num">${money(lineTotal(line))}</div>
    </div>`).join('') || '<p class="empty">Tap a product, or type its barcode and press Enter. Try 2001.</p>';

  const rows = [];
  if (discount) rows.push(['Goods', money(goods)], ['Discount', `&minus;${money(discount)}`]);
  rows.push([`VAT ${VAT}% included`, money(vat)]);
  $('#sums').innerHTML = rows.map(([name, value]) => `<div class="sum soft"><span>${name}</span><span>${value}</span></div>`).join('')
    + `<div class="sum total"><span>Total</span><span>AED ${money(total)}</span></div>`;
  $('#toBill').hidden = !bill.lines.length || view !== 'sell';
  $('#toBill').textContent = `See bill, AED ${money(total)}`;
  document.querySelectorAll('[data-pay]').forEach((b) => { b.disabled = total <= 0; });
}

// Payment

function finish(pay, extra = {}) {
  const sale = { no: state.nextSale, at: Date.now(), lines: bill.lines, discount: bill.discount, pay, ...extra };
  state.nextSale += 1;
  for (const line of sale.lines) {
    const p = product(line.id);
    p.stock = Math.max(0, Math.round((p.stock - line.qty) * 1000) / 1000);
  }
  state.sales.push(sale);
  db.save();
  bill = { lines: [], discount: 0 };
  $('#discount').value = 0;
  render();
  showReceipt(sale);
  return sale;
}

function openCash() {
  const { total } = billTotals(bill);
  const notes = [total, 1000, 2000, 5000, 10000, 20000].filter((n, i, all) => n >= total && all.indexOf(n) === i).slice(0, 4);
  $('#cashTitle').textContent = `Cash, AED ${money(total)}`;
  $('#notes').innerHTML = notes.map((n) => `<button class="btn" type="button" data-note="${n}">${n === total ? 'Exact' : n / 100}</button>`).join('');
  $('#given').value = '';
  $('#given').min = total / 100;
  $('#change').textContent = '';
  $('#cashBox').showModal();
}

function showChange() {
  const { total } = billTotals(bill);
  const change = toFils($('#given').value) - total;
  $('#change').textContent = change >= 0 ? `Change AED ${money(change)}` : `Short by AED ${money(-change)}`;
}

function openCustomer(kind) {
  mode = kind;
  $('#whoTitle').textContent = kind === 'Delivery' ? 'Send for delivery' : 'Add to account';
  $('#whoOk').textContent = kind === 'Delivery' ? 'Send to deliveries' : 'Add to account';
  $('#howWrap').hidden = kind !== 'Delivery';
  $('#who').innerHTML = state.customers.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
  showCustomer();
  $('#whoBox').showModal();
}

function chosenCustomer() {
  return state.customers.find((c) => c.id === Number($('#who').value));
}

function showCustomer() {
  const c = chosenCustomer();
  $('#whoInfo').textContent = mode === 'Delivery' ? c.address : `Owes AED ${money(c.owes)} now`;
}

function finishForCustomer() {
  const c = chosenCustomer();
  const { total } = billTotals(bill);
  if (mode === 'Account') {
    c.owes += total;
    finish('Account', { customer: c.name });
    return;
  }
  const how = $('#how').value;
  const names = bill.lines.map((l) => l.name).join(', ');
  const sale = finish(how, { customer: c.name, delivery: state.nextDelivery });
  state.deliveries.push({
    no: state.nextDelivery,
    saleNo: sale.no,
    at: sale.at,
    customer: c.name,
    phone: c.phone,
    address: c.address,
    lat: c.lat,
    lng: c.lng,
    items: names,
    amount: total,
    pay: how === 'Cash' ? 'Cash' : 'Paid',
    rider: '',
    status: 'Packed',
  });
  state.nextDelivery += 1;
  db.save();
}

function showReceipt(sale) {
  const { goods, discount, total, vat } = billTotals(sale);
  const row = (name, value, kind = '') => `<tr class="${kind}"><td>${name}</td><td class="num">${value}</td></tr>`;
  const extra = [];
  if (sale.given) extra.push(row('Cash received', money(sale.given)), row('Change', money(sale.given - total)));
  $('#receipt').innerHTML = `<div class="slip">
    <header><b>${SHOP.name}</b><br>${SHOP.address}<br>Tax invoice, sample</header>
    <table>
      ${row(`Bill ${sale.no}`, `${new Date(sale.at).toLocaleDateString('en-GB')} ${clock(sale.at)}`)}
      ${sale.customer ? row('Customer', escapeHtml(sale.customer)) : ''}
      ${sale.lines.map((l, i) => row(`${escapeHtml(l.name)}<br><span class="soft">${amountOf(l.qty, l.unit)} at ${money(l.price)}</span>`, money(lineTotal(l)), i ? '' : 'rule')).join('')}
      ${discount ? row('Goods', money(goods), 'rule') + row(`Discount ${sale.discount}%`, `&minus;${money(discount)}`) : ''}
      ${row('Total AED', money(total), 'rule big')}
      ${row(`Before VAT`, money(total - vat))}
      ${row(`VAT ${VAT}%`, money(vat))}
      ${row('Paid by', sale.delivery && sale.pay === 'Cash' ? 'Cash at the door' : sale.pay)}
      ${extra.join('')}
    </table>
    <footer>${sale.returned ? 'Returned' : 'Thank you'}</footer>
  </div>`;
  $('#receiptBox').showModal();
}

// Past bills

function drawPastBills() {
  const text = $('#search').value.trim().toLowerCase();
  const list = [...state.sales].reverse()
    .filter((s) => !text || String(s.no).includes(text) || (s.customer || '').toLowerCase().includes(text))
    .slice(0, 60);
  $('#bills').innerHTML = list.length ? `<table>
    <thead><tr><th>Bill</th><th>Time</th><th>Items</th><th>Paid by</th><th class="num">AED</th><th></th></tr></thead>
    <tbody>${list.map((s) => `<tr>
      <td><button class="text" data-show="${s.no}">${s.no}</button></td>
      <td>${sameDay(s.at, Date.now()) ? 'Today' : new Date(s.at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}, ${clock(s.at)}</td>
      <td>${s.lines.length}</td><td>${s.pay}${s.customer ? `, ${escapeHtml(s.customer)}` : ''}</td>
      <td class="num">${money(billTotals(s).total)}</td>
      <td>${s.returned ? '<span class="bad">Returned</span>' : `<button class="text" data-return="${s.no}">Return</button>`}</td>
    </tr>`).join('')}</tbody></table>` : '<p class="empty">No bill matches that.</p>';
}

function returnBill(no) {
  const sale = state.sales.find((s) => s.no === no);
  if (sale.delivery) return toast('This bill has a delivery. Close the delivery first.');
  if (!confirmTwice(`return-${no}`, 'Press Return again to refund this bill')) return;
  sale.returned = true;
  for (const line of sale.lines) {
    const p = product(line.id);
    if (p) p.stock = Math.round((p.stock + line.qty) * 1000) / 1000;
  }
  if (sale.pay === 'Account') {
    const c = state.customers.find((x) => x.name === sale.customer);
    c.owes = Math.max(0, c.owes - billTotals(sale).total);
  }
  db.save();
  render();
  toast(`Bill ${no} returned, stock put back`);
}

let asked = '';
function confirmTwice(key, message) {
  if (asked === key) { asked = ''; return true; }
  asked = key;
  toast(message);
  setTimeout(() => { if (asked === key) asked = ''; }, 2600);
  return false;
}

// Events

$('#views').addEventListener('click', (event) => {
  if (!event.target.dataset.view) return;
  view = event.target.dataset.view;
  document.querySelectorAll('#views button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === view));
  $('#sell').hidden = view !== 'sell';
  $('#bills').hidden = view !== 'bills';
  $('#search').value = '';
  $('#search').placeholder = view === 'sell' ? 'Name or barcode, then Enter' : 'Bill number or customer';
  render();
});

$('#cats').addEventListener('click', (event) => {
  if (!event.target.dataset.cat) return;
  category = event.target.dataset.cat;
  $('#search').value = '';
  render();
});

$('#search').addEventListener('input', () => (view === 'sell' ? drawGrid() : drawPastBills()));
$('#search').addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' || view !== 'sell') return;
  const text = event.target.value.trim().toLowerCase();
  if (!text) return;
  const found = state.products.find((p) => p.code === text) || state.products.find((p) => matches(p, text));
  if (!found) return toast('No product matches that');
  event.target.value = '';
  add(found.id);
});

$('#grid').addEventListener('click', (event) => {
  const button = event.target.closest('[data-add]');
  if (button) add(button.dataset.add);
});

$('#lines').addEventListener('click', (event) => {
  const step = Number(event.target.dataset.step);
  if (!step) return;
  const { line } = event.target.closest('[data-line]').dataset;
  setQuantity(line, inBill(line) + step * (product(line).unit === 'kg' ? 0.5 : 1));
});
$('#lines').addEventListener('change', (event) => setQuantity(event.target.closest('[data-line]').dataset.line, event.target.value));

$('#discount').addEventListener('input', (event) => {
  bill.discount = Math.min(100, Math.max(0, parseFloat(event.target.value) || 0));
  drawBill();
});

$('#clear').addEventListener('click', () => {
  bill = { lines: [], discount: 0 };
  $('#discount').value = 0;
  render();
});

$('.pay').addEventListener('click', (event) => {
  const { pay } = event.target.dataset;
  if (pay === 'Cash') openCash();
  if (pay === 'Card') finish('Card');
  if (pay === 'Account' || pay === 'Delivery') openCustomer(pay);
});

$('#given').addEventListener('input', showChange);
$('#notes').addEventListener('click', (event) => {
  if (!event.target.dataset.note) return;
  $('#given').value = (event.target.dataset.note / 100).toFixed(2);
  showChange();
});
$('#cashForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const given = toFils($('#given').value);
  if (given < billTotals(bill).total) return showChange();
  $('#cashBox').close();
  finish('Cash', { given });
});

$('#who').addEventListener('change', showCustomer);
$('#whoForm').addEventListener('submit', (event) => {
  event.preventDefault();
  $('#whoBox').close();
  finishForCustomer();
});

$('#toBill').addEventListener('click', () => $('.bill').scrollIntoView({ behavior: 'smooth' }));
new IntersectionObserver(([entry]) => {
  $('#toBill').classList.toggle('away', entry.isIntersecting);
}).observe($('.bill'));

$('#print').addEventListener('click', () => window.print());
$('#bills').addEventListener('click', (event) => {
  const { show, return: back } = event.target.dataset;
  if (show) showReceipt(state.sales.find((s) => s.no === Number(show)));
  if (back) returnBill(Number(back));
});

render();
