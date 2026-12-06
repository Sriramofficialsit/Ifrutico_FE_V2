// Loyalty card helpers: logo as a data URL (so it survives print windows / PNG export), print sheet and PNG export.
import { useEffect, useState } from 'react';
import logoSrc from '../assets/logo.png';

// The logo as a data URL, so the card still has it inside the print window and the PNG export
let logoCache = null;
export function useLogoDataUrl() {
  const [src, setSrc] = useState(logoCache);
  useEffect(() => {
    if (logoCache) return;
    let alive = true;
    fetch(logoSrc)
      .then((r) => r.blob())
      .then((b) => new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); }))
      .then((d) => { logoCache = d; if (alive) setSrc(d); })
      .catch(() => { if (alive) setSrc(logoSrc); });
    return () => { alive = false; };
  }, []);
  return src || logoSrc;
}

// ── Print & export ────────────────────────────────────────────

const serialize = (el) => new XMLSerializer().serializeToString(el);

/**
 * Opens a print window with the card at true size (85.6 x 54 mm): front and back side by side with crop marks,
 * ready to print on A4 (cut, fold on the dashed line and laminate) or on a PVC card printer.
 */
export function printCard(frontEl, backEl, title = 'Loyalty card') {
  const w = window.open('', '_blank', 'width=900,height=700');
  if (!w) return false;
  const card = (svg, label) => `<figure><div class="crop">${svg}</div><figcaption>${label}</figcaption></figure>`;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${title.replace(/</g, '')}</title>
<style>
  @page { size: A4; margin: 12mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Inter, Arial, sans-serif; color: #444; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .sheet { display: flex; gap: 0; justify-content: center; padding-top: 6mm; }
  figure { margin: 0; }
  .crop { position: relative; width: 85.6mm; height: 54mm; }
  .crop svg { display: block; width: 85.6mm; height: 54mm; }
  .crop::before, .crop::after { content: ""; position: absolute; inset: -4mm; pointer-events: none;
    background:
      linear-gradient(#000,#000) 0 4mm/3mm .2mm no-repeat, linear-gradient(#000,#000) 4mm 0/.2mm 3mm no-repeat,
      linear-gradient(#000,#000) 100% 4mm/3mm .2mm no-repeat, linear-gradient(#000,#000) calc(100% - 4mm) 0/.2mm 3mm no-repeat,
      linear-gradient(#000,#000) 0 calc(100% - 4mm)/3mm .2mm no-repeat, linear-gradient(#000,#000) 4mm 100%/.2mm 3mm no-repeat,
      linear-gradient(#000,#000) 100% calc(100% - 4mm)/3mm .2mm no-repeat, linear-gradient(#000,#000) calc(100% - 4mm) 100%/.2mm 3mm no-repeat; }
  .crop::after { display: none; }
  .fold { width: 0; border-left: .2mm dashed #999; margin: -3mm 0; }
  figcaption { font-size: 8pt; text-align: center; margin-top: 5mm; color: #888; letter-spacing: .05em; }
  .note { font-size: 8.5pt; text-align: center; color: #777; margin-top: 8mm; line-height: 1.5; }
  @media screen { body { background: #eee; padding: 20px; } .sheet { background: #fff; padding: 14mm; width: fit-content; margin: 0 auto; box-shadow: 0 4px 20px rgba(0,0,0,.12); } }
</style></head><body>
<div class="sheet">${card(serialize(frontEl), 'FRONT')}<div class="fold"></div>${card(serialize(backEl), 'BACK')}</div>
<p class="note">Printed at true card size (85.6 × 54 mm). Print at 100% scale with "Background graphics" on.<br>Cut along the crop marks, fold on the dashed line and laminate — or print front and back separately on a PVC card printer.</p>
<script>window.onload = function () { setTimeout(function () { window.focus(); window.print(); }, 300); };</script>
</body></html>`);
  w.document.close();
  return true;
}

/** Saves one side as a 300 dpi PNG (1011 x 638 px; scale 2 = 600 dpi) for a card printing shop. */
export async function downloadCardPng(svgEl, fileName, scale = 1) {
  const W = Math.round(1011 * scale);
  const H = Math.round(638 * scale);
  const xml = serialize(svgEl).replace('<svg', `<svg width="${W}" height="${H}"`);
  const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    canvas.getContext('2d').drawImage(img, 0, 0, W, H);
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } finally {
    URL.revokeObjectURL(url);
  }
}
