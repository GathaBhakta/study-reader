// Spike: extract words from a PDF with PDFium (the Chrome engine) via @embedpdf/pdfium.
// usage: node scripts/pdfium-words.js <file.pdf> [page=1]
const fs = require('fs');
const path = require('path');

async function main() {
  const [file, pageArg] = process.argv.slice(2);
  if (!file) throw new Error('usage: node scripts/pdfium-words.js <file.pdf> [page]');
  const { init } = await import('@embedpdf/pdfium');
  const wasmBinary = fs.readFileSync(path.join(__dirname, '..', 'node_modules/@embedpdf/pdfium/dist/pdfium.wasm'));
  const P = await init({ wasmBinary });
  const m = P.pdfium;
  P.FPDF_InitLibrary();

  const bytes = fs.readFileSync(file);
  const buf = m.wasmExports.malloc(bytes.length);
  new Uint8Array(m.wasmExports.memory ? m.wasmExports.memory.buffer : m.HEAPU8.buffer, buf, bytes.length).set(bytes);
  const doc = P.FPDF_LoadMemDocument(buf, bytes.length, '');
  if (!doc) throw new Error('load failed');

  const pageIdx = (+pageArg || 1) - 1;
  const page = P.FPDF_LoadPage(doc, pageIdx);
  const tp = P.FPDFText_LoadPage(page);
  const n = P.FPDFText_CountChars(tp);
  const box = m.wasmExports.malloc(32); // 4 doubles: left, right, bottom, top
  const pageH = P.FPDF_GetPageHeightF(page);

  const words = []; let cur = null;
  for (let i = 0; i < n; i++) {
    const u = P.FPDFText_GetUnicode(tp, i);
    const ws = u === 32 || u === 9 || u === 10 || u === 13 || u === 0xa0 || u === 0x2028 || u === 0x2029 || u === 0xfffe;
    if (ws) { cur = null; continue; }
    P.FPDFText_GetCharBox(tp, i, box, box + 8, box + 16, box + 24);
    const l = m.getValue(box, 'double'), r = m.getValue(box + 8, 'double'), b = m.getValue(box + 16, 'double'), t = m.getValue(box + 24, 'double');
    if (!cur) { cur = { t: '', l, r, b, top: t }; words.push(cur); }
    cur.t += String.fromCodePoint(u); cur.r = Math.max(cur.r, r); cur.l = Math.min(cur.l, l); cur.b = Math.min(cur.b, b); cur.top = Math.max(cur.top, t);
  }
  console.log(`page ${pageIdx + 1}: ${n} chars -> ${words.length} words (page height ${pageH.toFixed(1)})`);
  for (const w of words.slice(0, 40)) console.log(JSON.stringify([w.t, +w.l.toFixed(1), +(pageH - w.top).toFixed(1), +(w.r - w.l).toFixed(1), +(w.top - w.b).toFixed(1)]));
  P.FPDFText_ClosePage(tp); P.FPDF_ClosePage(page); P.FPDF_CloseDocument(doc);
}
main().catch(e => { console.error(e); process.exit(1); });
