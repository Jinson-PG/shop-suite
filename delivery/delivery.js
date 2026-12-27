// Two views of the same orders: the dispatch desk and the rider's screen.

let view = 'desk';
let selected = null;
let closing = null;
const markers = new Map();

const map = L.map('map', { scrollWheelZoom: true }).setView([SHOP.lat, SHOP.lng], 14);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
}).addTo(map);
L.marker([SHOP.lat, SHOP.lng], { icon: label('Shop', 'shop'), keyboard: false }).addTo(map);
map.fitBounds(L.latLngBounds([...state.deliveries.map((d) => [d.lat, d.lng]), [SHOP.lat, SHOP.lng]]), { padding: [46, 46] });

function label(text, kind) {
  return L.divIcon({ html: `<span class="pin ${kind}">${text}</span>`, iconSize: [46, 26], iconAnchor: [23, 13] });
}

function kindOf(job) {
  if (job.status === 'Delivered') return 'done';
  return job.status === 'On the way' ? 'away' : '';
}

const order = { 'On the way': 0, Packed: 1, 'Not home': 2, Delivered: 3 };

function jobs() {
  const mine = view === 'rider' ? state.deliveries.filter((d) => d.rider === $('#rider').value) : state.deliveries;
  return [...mine].sort((a, b) => order[a.status] - order[b.status] || a.at - b.at);
}

function render() {
  const list = jobs();
  const open = list.filter((d) => d.status !== 'Delivered');
  const cash = open.filter((d) => d.pay === 'Cash').reduce((sum, d) => sum + d.amount, 0);
  document.querySelectorAll('#views button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === view));
  $('#riderWrap').hidden = view !== 'rider';
  $('#count').textContent = open.length ? `${open.length} to deliver, AED ${money(cash)} to collect` : 'Nothing left to deliver';
  $('#list').innerHTML = list.map(card).join('') || '<p class="empty">No orders for this rider. Give one out at the dispatch desk.</p>';
  drawMarkers(list);
}

function card(job) {
  const due = job.status === 'Delivered' ? 'Delivered' : job.pay === 'Cash' ? 'Collect cash' : 'Already paid';
  return `<article class="job ${job.no === selected ? 'on' : ''}">
    <div class="job-top">
      <span class="pin ${kindOf(job)}">${job.no}</span>
      <button data-focus="${job.no}"><b>${escapeHtml(job.customer)}</b><br>${escapeHtml(job.address)}<br><span class="soft">${escapeHtml(job.items)}</span></button>
      <div class="num">AED ${money(job.amount)}<br><span class="${due === 'Collect cash' ? 'warn' : 'soft'}">${due}</span></div>
    </div>
    <div class="row">${view === 'desk' ? deskControls(job) : riderControls(job)}</div>
  </article>`;
}

function waited(job) {
  const minutes = Math.max(0, Math.round((Date.now() - job.at) / 60000));
  return minutes < 60 ? `${minutes} min ago` : `${clock(job.at)}`;
}

function deskControls(job) {
  if (job.status === 'Delivered') return `<span class="soft">${escapeHtml(job.rider)}, received by ${escapeHtml(job.receiver)} at ${clock(job.doneAt)}</span>`;
  const options = ['', ...RIDERS].map((r) => `<option value="${r}" ${r === job.rider ? 'selected' : ''}>${r || 'Choose rider'}</option>`).join('');
  const locked = job.status === 'On the way' ? 'disabled' : '';
  return `<select data-rider="${job.no}" aria-label="Rider for order ${job.no}" ${locked}>${options}</select>
    <span class="${job.status === 'Not home' ? 'bad' : 'soft'}">${job.status}, ordered ${waited(job)}</span>`;
}

function riderControls(job) {
  if (job.status === 'Delivered') return `<span class="good">Delivered at ${clock(job.doneAt)}</span>`;
  const route = `https://www.openstreetmap.org/directions?from=${SHOP.lat},${SHOP.lng}&to=${job.lat},${job.lng}`;
  const directions = `<a class="text" href="${route}" target="_blank" rel="noopener">Directions</a>`;
  if (job.status === 'On the way') {
    return `<button class="btn main" data-done="${job.no}">Hand over</button><button class="btn" data-away="${job.no}">Not home</button>${directions}`;
  }
  return `<button class="btn main" data-start="${job.no}">${job.status === 'Not home' ? 'Try again' : 'Start'}</button>${directions}`;
}

function drawMarkers(list) {
  markers.forEach((m) => m.remove());
  markers.clear();
  for (const job of list) {
    const marker = L.marker([job.lat, job.lng], { icon: label(job.no, kindOf(job)), title: `${job.no}, ${job.customer}` }).addTo(map);
    marker.on('click', () => focusJob(job.no, false));
    markers.set(job.no, marker);
  }
}

function focusJob(no, move = true) {
  selected = no;
  render();
  if (move) {
    const job = find(no);
    map.panTo([job.lat, job.lng]);
  } else {
    $(`[data-focus="${no}"]`).scrollIntoView({ block: 'center' });
  }
}

function find(no) {
  return state.deliveries.find((d) => d.no === Number(no));
}

function update(no, changes, message) {
  Object.assign(find(no), changes);
  db.save();
  render();
  if (message) toast(message);
}

$('#views').addEventListener('click', (event) => {
  if (!event.target.dataset.view) return;
  view = event.target.dataset.view;
  selected = null;
  render();
});

$('#rider').innerHTML = RIDERS.map((r) => `<option>${r}</option>`).join('');
$('#rider').addEventListener('change', render);

$('#list').addEventListener('change', (event) => {
  const { rider } = event.target.dataset;
  if (rider) update(rider, { rider: event.target.value }, event.target.value ? `Order ${rider} given to ${event.target.value}` : '');
});

$('#list').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  const d = button.dataset;
  if (d.focus) focusJob(Number(d.focus));
  if (d.start) update(d.start, { status: 'On the way' }, `Order ${d.start} is on the way`);
  if (d.away) update(d.away, { status: 'Not home' }, `The desk can see that nobody was home`);
  if (d.done) {
    closing = find(d.done);
    $('#doneTitle').textContent = `Hand over order ${closing.no}`;
    $('#doneText').textContent = closing.pay === 'Cash' ? `Collect AED ${money(closing.amount)} in cash first.` : 'Already paid. Nothing to collect.';
    $('#receiver').value = closing.customer;
    $('#doneBox').showModal();
  }
});

$('#doneForm').addEventListener('submit', (event) => {
  event.preventDefault();
  $('#doneBox').close();
  update(closing.no, { status: 'Delivered', doneAt: Date.now(), receiver: $('#receiver').value.trim() || closing.customer }, `Order ${closing.no} delivered`);
});

render();
