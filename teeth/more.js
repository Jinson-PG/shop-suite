// The dentists in the glass, and the map. Leaflet loads only when the map is near.
(() => {
  const WHO = [
    ['Dr Ines Moura', 'Fillings and root canals', 'Talks you through all of it, or none of it. You choose. She has seen worse.', 'In on Monday, Tuesday, Thursday'],
    ['Dr Samuel Achebe', 'Crowns, chips and whitening', 'Used to make guitars. Now he matches a tooth to the one beside it until you cannot tell.', 'In on Tuesday, Wednesday, Friday, Saturday'],
    ['Dr Karin Lind', 'Children, and grown-ups who act like it', 'Counts teeth out loud and lets you press the chair button. Yes, at any age.', 'In on Monday, Wednesday, Friday'],
  ];
  const row = document.querySelector('.row'); const bio = document.querySelector('.bio');
  const show = (i) => { const w = WHO[i]; bio.querySelector('h3').textContent = w[0]; bio.querySelector('.job').textContent = w[1]; bio.querySelector('.txt').textContent = w[2]; bio.querySelector('.on').textContent = w[3]; row.querySelectorAll('button').forEach((b, n) => b.setAttribute('aria-pressed', n === i)); };
  row.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) show(+b.dataset.w); }); show(0);
  const at = [51.4549, -2.5943]; const el = document.querySelector('#map');
  new IntersectionObserver((x, o) => {
    if (!x[0].isIntersecting) return; o.disconnect();
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '../assets/leaflet/leaflet.css'; document.head.append(l);
    const s = document.createElement('script'); s.src = '../assets/leaflet/leaflet.js';
    s.onload = () => { const m = L.map(el, { scrollWheelZoom: false, dragging: !matchMedia('(pointer:coarse)').matches }).setView(at, 16); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m); L.marker(at, { icon: L.divIcon({ className: '', html: '<div class="pinn">28</div>', iconSize: [62, 62], iconAnchor: [0, 62] }), title: 'Twenty-Eight Dental' }).addTo(m); };
    document.body.append(s);
  }, { rootMargin: '500px' }).observe(el);
})();
