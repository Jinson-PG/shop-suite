// The office side of the shop: sales, products, supplier orders and accounts.

const DAY = 24 * 60 * 60 * 1000;
let view = 'sales';
let chosenDay = 0; // Days back from today.
let find = '';
let editing = null;
let paying = null;

const pages = { sales: salesPage, products: productsPage, orders: ordersPage, accounts: accountsPage };

function render() {
  document.querySelectorAll('#views button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === view));
  $('#page').innerHTML = pages[view]();
}

function dayStart(back) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - back);
  return d;
}

function dayName(back) {
  if (back === 0) return 'Today';
  if (back === 1) return 'Yesterday';
  return dayStart(back).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

function salesOn(back) {
  const day = dayStart(back);
  return state.sales.filter((s) => !s.returned && sameDay(s.at, day));
}

function sum(list, fn) {
  return list.reduce((total, item) => total + fn(item), 0);
}

function table(head, rows, none) {
  if (!rows.length) return `<p class="empty">${none}</p>`;
  const cells = head.map((h) => (h.startsWith('>') ? `<th class="num">${h.slice(1)}</th>` : `<th>${h}</th>`)).join('');
  return `<div class="scroll"><table><thead><tr>${cells}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}

function salesPage() {
  const sales = salesOn(chosenDay);
  const takings = sum(sales, (s) => billTotals(s).total);
  const vat = sum(sales, (s) => billTotals(s).vat);
  const cost = sum(sales, (s) => sum(s.lines, (l) => Math.round((l.cost || 0) * l.qty)));

  const week = [6, 5, 4, 3, 2, 1, 0].map((back) => ({ back, total: sum(salesOn(back), (s) => billTotals(s).total) }));
  const best = Math.max(1, ...week.map((d) => d.total));

  const sold = {};
  for (const line of sales.flatMap((s) => s.lines)) {
    sold[line.name] ??= { qty: 0, unit: line.unit, total: 0 };
    sold[line.name].qty += line.qty;
    sold[line.name].total += lineTotal(line);
  }
  const top = Object.entries(sold).sort((a, b) => b[1].total - a[1].total).slice(0, 8);
  const low = state.products.filter((p) => p.stock <= p.low);

  return `
    <div class="head"><h1>${dayName(chosenDay)}</h1></div>
    <dl class="figures">
      <div><dt>Takings, AED</dt><dd>${money(takings)}</dd></div>
      <div><dt>Bills</dt><dd>${sales.length}</dd></div>
      <div><dt>Average bill</dt><dd>${sales.length ? money(Math.round(takings / sales.length)) : '0.00'}</dd></div>
      <div><dt>Profit on goods</dt><dd>${money(takings - vat - cost)}</dd></div>
      <div><dt>VAT to keep aside</dt><dd>${money(vat)}</dd></div>
    </dl>
    <div class="cols">
      <div class="pane"><h2>Last seven days</h2><div class="week">${week.map((d) => `
        <button data-day="${d.back}" aria-pressed="${d.back === chosenDay}"><span>${dayName(d.back)}</span>
        <span class="track"><i style="width:${Math.round(d.total / best * 78)}%"></i>${money(d.total)}</span></button>`).join('')}</div></div>
      <div class="pane"><h2>Running low</h2>${table(['Product', '>Left', ''], low.map((p) => `<tr>
        <td>${escapeHtml(p.name)}</td><td class="num warn">${amountOf(p.stock, p.unit)}</td>
        <td>${onOrder(p.id) ? '<span class="soft">Ordered</span>' : `<button class="text" data-order="${escapeHtml(p.id)}">Order more</button>`}</td></tr>`), 'Everything is above its reorder level.')}</div>
      <div class="pane"><h2>Best sellers</h2>${table(['Product', '>Sold', '>AED'], top.map(([name, s]) => `<tr>
        <td>${escapeHtml(name)}</td><td class="num">${amountOf(s.qty, s.unit)}</td><td class="num">${money(s.total)}</td></tr>`), 'No bills on this day yet.')}</div>
    </div>`;
}

function productsPage() {
  const text = find.toLowerCase();
  const rows = state.products.filter((p) => (p.name + p.code + p.category).toLowerCase().includes(text)).map((p) => `<tr>
    <td><span class="name">${photo(p) ? `<img src="${photo(p)}" alt="">` : '<i class="none"></i>'}${escapeHtml(p.name)}</span></td>
    <td>${p.category}</td><td>${escapeHtml(p.code)}</td>
    <td class="num ${p.stock <= p.low ? 'warn' : ''}">${amountOf(p.stock, p.unit)}</td>
    <td class="num">${money(p.cost)}</td><td class="num">${money(p.price)}</td>
    <td class="num">${margin(p)}%</td>
    <td><button class="text" data-edit="${escapeHtml(p.id)}">Edit</button></td></tr>`);
  const value = sum(state.products, (p) => Math.round(p.cost * p.stock));
  return `
    <div class="head"><div><h1>Products</h1><p class="soft">Stock at cost: AED ${money(value)}</p></div>
      <div class="row"><input class="search" id="find" type="search" value="${escapeHtml(find)}" placeholder="Name, barcode or category" aria-label="Find a product">
      <button class="btn main" data-edit="">Add product</button></div></div>
    <div class="pane">${table(['Product', 'Category', 'Barcode', '>In stock', '>Cost', '>Price', '>Margin', ''], rows, 'No product matches that.')}</div>`;
}

// Margin on the price without VAT.
function margin(p) {
  const net = p.price * 100 / (100 + VAT);
  return Math.round((net - p.cost) / net * 100);
}

function onOrder(id) {
  return state.orders.some((o) => !o.received && o.lines.some((l) => l.id === id));
}

function orderMore(id) {
  const p = product(id);
  const qty = Math.max(1, Math.ceil(p.low * 3 - p.stock));
  let order = state.orders.find((o) => !o.received && o.supplier === p.supplier);
  if (!order) {
    order = { no: state.nextOrder, supplier: p.supplier, at: Date.now(), lines: [], received: false };
    state.nextOrder += 1;
    state.orders.push(order);
  }
  order.lines.push({ id, name: p.name, unit: p.unit, cost: p.cost, qty });
  db.save();
  render();
  toast(`${amountOf(qty, p.unit)} of ${p.name} added to order ${order.no}`);
}

function ordersPage() {
  const waiting = state.products.filter((p) => p.stock <= p.low && !onOrder(p.id));
  const orders = [...state.orders].reverse().map((o) => `
    <div class="pane" style="margin-bottom:14px">
      <div class="row title" style="justify-content:space-between"><h2>Order ${o.no}, ${escapeHtml(o.supplier)}</h2>
        ${o.received ? '<span class="good">Received</span>' : `<button class="btn main" data-receive="${o.no}">Goods received</button>`}</div>
      ${table(['Product', '>Quantity', '>Cost', '>AED'], o.lines.map((l) => `<tr><td>${escapeHtml(l.name)}</td>
        <td class="num">${amountOf(l.qty, l.unit)}</td><td class="num">${money(l.cost)}</td><td class="num">${money(Math.round(l.cost * l.qty))}</td></tr>`), '')}
      <p class="title num">Total AED ${money(sum(o.lines, (l) => Math.round(l.cost * l.qty)))}</p></div>`).join('');
  return `
    <div class="head"><h1>Supplier orders</h1>
      <button class="btn main" data-order-all ${waiting.length ? '' : 'disabled'}>Order all low stock (${waiting.length})</button></div>
    ${orders || '<div class="pane"><p class="empty">No orders yet. Order the low stock and it will be sorted by supplier.</p></div>'}`;
}

function receive(no) {
  const order = state.orders.find((o) => o.no === no);
  order.received = true;
  for (const line of order.lines) {
    const p = product(line.id);
    if (p) p.stock = Math.round((p.stock + line.qty) * 1000) / 1000;
  }
  db.save();
  render();
  toast(`Order ${no} added to stock`);
}

function accountsPage() {
  const owed = sum(state.customers, (c) => c.owes);
  return `
    <div class="head"><div><h1>Customer accounts</h1><p class="soft">Owed to the shop: AED ${money(owed)}</p></div></div>
    <div class="pane">${table(['Customer', 'Phone', 'Address', '>Owes, AED', ''], state.customers.map((c) => `<tr>
      <td>${escapeHtml(c.name)}</td><td>${c.phone}</td><td>${escapeHtml(c.address)}</td>
      <td class="num ${c.owes ? 'warn' : ''}">${money(c.owes)}</td>
      <td>${c.owes ? `<button class="text" data-take="${c.id}">Take payment</button>` : ''}</td></tr>`), '')}</div>`;
}

function openEditor(id) {
  editing = id ? product(id) : null;
  const form = $('#editForm');
  const suppliers = [...new Set(state.products.map((p) => p.supplier))];
  form.supplier.innerHTML = suppliers.map((s) => `<option>${escapeHtml(s)}</option>`).join('');
  form.reset();
  $('#editTitle').textContent = editing ? editing.name : 'Add product';
  $('#editError').textContent = '';
  if (editing) {
    for (const key of ['name', 'stock', 'low', 'unit', 'category', 'supplier', 'code']) form.elements[key].value = editing[key];
    form.price.value = (editing.price / 100).toFixed(2);
    form.cost.value = (editing.cost / 100).toFixed(2);
  }
  $('#editBox').showModal();
}

function saveProduct(event) {
  event.preventDefault();
  const form = event.target;
  const code = form.code.value.trim();
  const name = form.elements.name.value.trim();
  if (!name) { $('#editError').textContent = 'Give the product a name.'; return; }
  const clash = state.products.find((p) => p.code === code && p !== editing);
  if (clash) {
    $('#editError').textContent = `Barcode ${code} already belongs to ${clash.name}.`;
    return;
  }
  const values = {
    name,
    code,
    price: toFils(form.price.value),
    cost: toFils(form.cost.value),
    stock: Math.max(0, parseFloat(form.stock.value) || 0),
    low: Math.max(0, parseFloat(form.low.value) || 0),
    unit: form.unit.value,
    category: form.category.value,
    supplier: form.supplier.value,
  };
  if (editing) Object.assign(editing, values);
  else state.products.push({ id: `p${Date.now()}`, photo: false, ...values });
  db.save();
  $('#editBox').close();
  render();
  toast(`${name} saved`);
}

$('#views').addEventListener('click', (event) => {
  if (!event.target.dataset.view) return;
  view = event.target.dataset.view;
  render();
});

$('#page').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  const d = button.dataset;
  if (d.day) { chosenDay = Number(d.day); render(); }
  if (d.order) orderMore(d.order);
  if ('orderAll' in d) state.products.filter((p) => p.stock <= p.low && !onOrder(p.id)).forEach((p) => orderMore(p.id));
  if (d.receive) receive(Number(d.receive));
  if ('edit' in d) openEditor(d.edit);
  if (d.take) {
    paying = state.customers.find((c) => c.id === Number(d.take));
    $('#payTitle').textContent = `${paying.name} owes AED ${money(paying.owes)}`;
    $('#amount').value = (paying.owes / 100).toFixed(2);
    $('#amount').max = paying.owes / 100;
    $('#payBox').showModal();
  }
});

$('#page').addEventListener('input', (event) => {
  if (event.target.id !== 'find') return;
  find = event.target.value;
  const at = event.target.selectionStart;
  render();
  $('#find').focus();
  $('#find').setSelectionRange(at, at);
});

$('#editForm').addEventListener('submit', saveProduct);
$('#payForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const amount = Math.min(paying.owes, toFils($('#amount').value));
  paying.owes -= amount;
  db.save();
  $('#payBox').close();
  render();
  toast(`AED ${money(amount)} received from ${paying.name}`);
});

if (!salesOn(0).length) chosenDay = 1; // Early in the morning, start on yesterday.
render();
