import make from 'qrcode-generator';

export default function qr(text) { // drawn big so it stays sharp in print
  const q = make(0, 'M'); q.addData(unescape(encodeURIComponent(text)), 'Byte'); q.make(); const n = q.getModuleCount(); const k = 8; const c = document.createElement('canvas'); c.width = c.height = (n + 4) * k; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000';
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) if (q.isDark(y, x)) g.fillRect((x + 2) * k, (y + 2) * k, k, k);
  return c.toDataURL('image/png');
}
