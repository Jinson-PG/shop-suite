// Reads the finished sheet from the page and writes the same thing as a real PDF: text stays text.
import { PDFDocument, rgb, setCharacterSpacing } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';

void setCharacterSpacing;
const PT = 0.75; // one CSS pixel in points
const ink = (s) => { const m = s.match(/[\d.]+/g); if (!m || (m.length > 3 && +m[3] === 0)) return null; return rgb(m[0] / 255, m[1] / 255, m[2] / 255); };
export class NoGlyph extends Error {}

export async function makePdf(sheet, { font, height, title, author, pageWord, files }) {
  const doc = await PDFDocument.create(); doc.registerFontkit(fontkit);
  const raw = await Promise.all(files.map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error('font'); return r.arrayBuffer(); })));
  const check = raw.map((b) => fontkit.create(new Uint8Array(b)));
  const feats = { features: { tnum: true, lnum: true, kern: false, liga: false }, subset: true };
  const faces = [await doc.embedFont(raw[0], feats), await doc.embedFont(raw[1], feats)];
  const root = sheet.getBoundingClientRect(); const W = root.width; const ops = [];
  const g = document.createElement('canvas').getContext('2d'); const asc = {};
  const rise = (size, bold) => { const k = `${bold ? 700 : 400} ${size}px ${font}`; if (!asc[k]) { g.font = k; asc[k] = g.measureText('Hg').fontBoundingBoxAscent; } return asc[k]; };
  const walk = document.createTreeWalker(sheet, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let n = walk.currentNode; n; n = walk.nextNode()) {
    if (n.nodeType === 1) {
      const c = getComputedStyle(n); const r = n.getBoundingClientRect(); const x = r.left - root.left; const y = r.top - root.top;
      if (n !== sheet) { const bg = ink(c.backgroundColor); if (bg) ops.push({ k: 'box', x, y, w: r.width, h: r.height, c: bg }); }
      [['Top', x, y, r.width, 0], ['Bottom', x, y + r.height, r.width, 0], ['Left', x, y, 0, r.height], ['Right', x + r.width, y, 0, r.height]].forEach(([s, bx, by, w, h]) => { const b = parseFloat(c[`border${s}Width`]); if (!b || c[`border${s}Style`] === 'none') return; const col = ink(c[`border${s}Color`]); if (col) ops.push({ k: 'box', x: s === 'Right' ? bx - b : bx, y: s === 'Bottom' ? by - b : by, w: w || b, h: h || b, c: col, at: s === 'Bottom' ? by - b - 1 : by }); });
      if (n.tagName === 'IMG') ops.push({ k: 'img', x, y, w: r.width, h: r.height, src: n.src });
    } else if (n.data.trim()) {
      const c = getComputedStyle(n.parentElement); const size = parseFloat(c.fontSize); const bold = +c.fontWeight >= 600 ? 1 : 0; const col = ink(c.color); const range = document.createRange();
      for (const m of n.data.matchAll(/[^\s\u00a0]+/g)) {
        for (const ch of m[0]) if (!check[bold].hasGlyphForCodePoint(ch.codePointAt(0))) throw new NoGlyph(ch);
        range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length); const rects = range.getClientRects();
        if (rects.length > 1) { // one long word broken over lines
          let run = ''; let first = null;
          const flush = () => { if (run) ops.push({ k: 'text', x: first.left - root.left, y: first.top - root.top, h: first.height, s: run, size, bold, c: col }); run = ''; };
          for (let i = 0; i < m[0].length; i += 1) { range.setStart(n, m.index + i); range.setEnd(n, m.index + i + 1); const q = range.getBoundingClientRect(); if (first && Math.abs(q.top - first.top) > 2) { flush(); first = null; } if (!first) first = q; run += m[0][i]; } flush();
        } else if (rects.length) ops.push({ k: 'text', x: rects[0].left - root.left, y: rects[0].top - root.top, h: rects[0].height, s: m[0], size, bold, c: col });
      }
    }
  }
  // Page breaks: a line never gets cut in half, and the column names come back on the next page.
  const H = height || root.height; const foot = height ? 52 : 0; const top = 50; const cuts = []; let shift = 0; let page = 0; const heads = [];
  const head = sheet.querySelector('.r.head'); const hr = head?.getBoundingClientRect(); const headH = hr ? hr.height : 0; const headY = hr ? hr.top - root.top : 0;
  if (height) [...sheet.querySelectorAll('.block')].map((e) => ({ e, r: e.getBoundingClientRect() })).sort((a, b) => a.r.top - b.r.top).forEach(({ e, r }) => {
    const y = r.top - root.top; if (y + r.height + shift <= (page + 1) * H - foot || (y + shift <= page * H + top + headH + 1)) return;
    page += 1; const line = e.classList.contains('r'); const want = page * H + top + (line ? headH : 0); shift = want - y; cuts.push({ y: y - 0.5, shift }); if (line) heads.push(page);
  });
  const move = (y) => { let s = 0; for (const c of cuts) if (y >= c.y) s = c.shift; return s; };
  const pages = Array.from({ length: page + 1 }, () => doc.addPage([W * PT, H * PT])); const pics = {};
  const put = async (o, y) => {
    const p = Math.min(pages.length - 1, Math.max(0, Math.floor(y / H))); const pg = pages[p]; const Y = (b) => (H - (b - p * H)) * PT;
    if (o.k === 'box') pg.drawRectangle({ x: o.x * PT, y: Y(y + o.h), width: o.w * PT, height: o.h * PT, color: o.c });
    else if (o.k === 'img') { if (!pics[o.src]) { const b = await fetch(o.src).then((r) => r.arrayBuffer()); pics[o.src] = o.src.startsWith('data:image/jpeg') ? await doc.embedJpg(b) : await doc.embedPng(b); } pg.drawImage(pics[o.src], { x: o.x * PT, y: Y(y + o.h), width: o.w * PT, height: o.h * PT }); } else pg.drawText(o.s, { x: o.x * PT, y: Y(y + rise(o.size, o.bold)), size: o.size * PT, font: faces[o.bold], color: o.c });
  };
  const order = { box: 0, img: 1, text: 2 }; const all = ops.sort((a, b) => order[a.k] - order[b.k]);
  for (const o of all) await put(o, o.y + move(o.at ?? o.y));
  for (const p of heads) for (const o of all) if (o.y >= headY - 1 && o.y + o.h <= headY + headH + 1) await put(o, o.y - headY + p * H + top);
  if (pages.length > 1) pages.forEach((pg, i) => { const s = `${pageWord} ${i + 1} / ${pages.length}`; pg.drawText(s, { x: (W - 56) * PT - faces[0].widthOfTextAtSize(s, 8), y: 20, size: 8, font: faces[0], color: rgb(0.35, 0.35, 0.35) }); });
  doc.setTitle(title); if (author) doc.setAuthor(author); doc.setCreator('Counterfoil');
  return new Blob([await doc.save()], { type: 'application/pdf' });
}
