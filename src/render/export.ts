import { APP_META, creditLine } from '../data/meta';
import { ISO_BIREFRINGENCE_LINES, LABELLED_DN } from '../data/minerals';
import { encodeColor } from '../engine/encode';
import { getInterferenceOrder, ORDER_STEP_NM } from '../engine/order';
import { footerHeight, niceStep } from './canvas';
import { ChartParams } from './chart';

// ============================================================================
// 16. EXPORT HELPERS (work inside sandboxed iframes such as Google Sites embeds:
//     if the browser blocks the download, the export dialog shows the file for manual saving)
// ============================================================================
export type DrawFn = (ctx: CanvasRenderingContext2D, W: number, H: number, scale: number) => void;

export function triggerDownload(url: string, filename: string) {
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch (e) {
    /* blocked: the export dialog offers a manual route */
  }
}

// --- PNG metadata: iTXt chunks (UTF-8) inserted after IHDR, so credit and licence travel with the file
export const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
export function pngWithMetadata(dataUrl: string, meta: Record<string, string>): string {
  try {
    const bin = atob(dataUrl.split(',')[1]);
    const png = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) png[i] = bin.charCodeAt(i);
    const enc = new TextEncoder();
    const chunks: Uint8Array[] = [];
    Object.entries(meta).forEach(([k, v]) => {
      if (!v) return;
      // keyword \0 compression-flag(0) compression-method(0) language-tag \0 translated-keyword \0 text
      const body = new Uint8Array([...enc.encode(k), 0, 0, 0, 0, 0, ...enc.encode(v)]);
      const typeAndData = new Uint8Array([...enc.encode('iTXt'), ...body]);
      const chunk = new Uint8Array(12 + body.length);
      const dv = new DataView(chunk.buffer);
      dv.setUint32(0, body.length);
      chunk.set(typeAndData, 4);
      dv.setUint32(8 + body.length, crc32(typeAndData));
      chunks.push(chunk);
    });
    const ihdrEnd = 8 + 25; // signature + IHDR chunk
    const total = png.length + chunks.reduce((a, c) => a + c.length, 0);
    const out = new Uint8Array(total);
    out.set(png.subarray(0, ihdrEnd), 0);
    let o = ihdrEnd;
    chunks.forEach((c) => {
      out.set(c, o);
      o += c.length;
    });
    out.set(png.subarray(ihdrEnd), o);
    let s = '';
    for (let i = 0; i < out.length; i += 0x8000) s += String.fromCharCode.apply(null, Array.from(out.subarray(i, i + 0x8000)));
    return 'data:image/png;base64,' + btoa(s);
  } catch (e) {
    return dataUrl; // metadata is optional; never block the export
  }
}

export function figureMetadata(title: string, settings: string | null): Record<string, string> {
  return {
    Title: title,
    Author: APP_META.author,
    Copyright: `${APP_META.license}. ${APP_META.licenseNote} ${APP_META.licenseUrl}`,
    Software: `${APP_META.title} v${APP_META.version} (${APP_META.role})`,
    Description: settings || '',
    Source: APP_META.url
  };
}

export function renderOffscreen(draw: DrawFn, W: number, H: number, scale: number, meta?: Record<string, string>): string {
  const c = document.createElement('canvas');
  c.width = Math.round(W * scale);
  c.height = Math.round(H * scale);
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  draw(ctx, W, H, scale);
  const url = c.toDataURL('image/png');
  return meta ? pngWithMetadata(url, meta) : url;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) {
    /* fall through to legacy path (clipboard API is often blocked in iframes) */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (e) {
    return false;
  }
}

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Vector SVG of the current chart. The Michel-Lévy colour field is a gradient with stops every 2 nm;
 *  the Raith–Sørensen field is embedded as a high-resolution raster. */
export function buildChartSVG(p: ChartParams, rsFieldPNG: string | null): string {
  const W = 1200;
  const H = 660 + Math.round(footerHeight(p.footer) * 1.2);
  const T = p.theme;
  const isML = p.chartType === 'michel-levy';
  const padL = 84;
  const padR = 84;
  const padT = 74;
  const fH = footerHeight(p.footer) * 1.2;
  const padB = 110 + fH;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const xG = (g: number) => padL + (g / p.maxG) * plotW;
  const xDn = (dn: number) => padL + (dn / p.maxDn) * plotW;
  const yD = (d: number) => padT + plotH - (d / p.maxD) * plotH;
  const out: string[] = [];
  const f = (v: number) => v.toFixed(2);
  const txt = (x: number, y: number, s: string, size = 12, anchor = 'middle', weight = 400, fill = T.text, extra = '') =>
    `<text x="${f(x)}" y="${f(y)}" font-family="Arial, Helvetica, sans-serif" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="${fill}" ${extra}>${esc(s)}</text>`;
  out.push(`<rect width="100%" height="100%" fill="${T.bg}"/>`);
  out.push(`<defs><clipPath id="plot"><rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}"/></clipPath>`);
  if (isML) {
    const stops: string[] = [];
    for (let g = 0; g <= p.maxG; g += 2) {
      stops.push(`<stop offset="${((g / p.maxG) * 100).toFixed(3)}%" stop-color="${encodeColor(p.lut.lin(g), p.enc).hex}"/>`);
    }
    out.push(`<linearGradient id="ml" x1="0" y1="0" x2="1" y2="0">${stops.join('')}</linearGradient>`);
  }
  out.push('</defs>');
  if (isML) out.push(`<rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="url(#ml)"/>`);
  else if (rsFieldPNG)
    out.push(`<image x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" preserveAspectRatio="none" href="${rsFieldPNG}"/>`);
  out.push(`<g clip-path="url(#plot)">`);
  const dStep = niceStep(p.maxD / 10);
  for (let d = 0; d <= p.maxD + 1e-9; d += dStep)
    out.push(`<line x1="${padL}" y1="${f(yD(d))}" x2="${padL + plotW}" y2="${f(yD(d))}" stroke="#000" stroke-opacity="0.28" stroke-width="0.8"/>`);
  p.minerals.forEach((m) => {
    if (isML) {
      const far = p.maxD * 4;
      out.push(
        `<polygon points="${f(xG(0))},${f(yD(0))} ${f(xG(1000 * far * m.lo))},${f(yD(far))} ${f(xG(1000 * far * m.hi))},${f(yD(far))}" fill="#fff" fill-opacity="0.22" stroke="#fff" stroke-dasharray="5 3" stroke-width="1.2"/>`
      );
    } else {
      const x0 = xDn(m.lo);
      const x1 = Math.max(xDn(m.hi), x0 + 2);
      out.push(`<rect x="${f(x0)}" y="${padT}" width="${f(x1 - x0)}" height="${plotH}" fill="#fff" fill-opacity="0.22" stroke="#fff" stroke-dasharray="5 3"/>`);
    }
  });
  if (isML) {
    for (let g = 0; g <= p.maxG; g += 100)
      out.push(`<line x1="${f(xG(g))}" y1="${padT}" x2="${f(xG(g))}" y2="${padT + plotH}" stroke="#000" stroke-opacity="${g % 500 === 0 ? 0.45 : 0.16}" stroke-width="0.8"/>`);
    if (p.showIso)
      ISO_BIREFRINGENCE_LINES.forEach((dn) => {
        const major = LABELLED_DN.has(dn);
        out.push(
          `<line x1="${f(xG(0))}" y1="${f(yD(0))}" x2="${f(xG(1000 * p.maxD * dn))}" y2="${f(yD(p.maxD))}" stroke="#000" stroke-opacity="${major ? 0.78 : 0.36}" stroke-width="${major ? 1.1 : 0.6}"/>`
        );
      });
  } else {
    for (let k = 1; k <= 12; k++) {
      const G = k * ORDER_STEP_NM;
      const dn0 = G / (1000 * p.maxD);
      if (dn0 > p.maxDn) break;
      const pts: string[] = [];
      for (let i = 0; i <= 120; i++) {
        const dn = dn0 + ((p.maxDn - dn0) * i) / 120;
        pts.push(`${f(xDn(dn))},${f(yD(G / (1000 * dn)))}`);
      }
      out.push(`<polyline points="${pts.join(' ')}" fill="none" stroke="#000" stroke-opacity="0.6" stroke-dasharray="4 4"/>`);
    }
  }
  if (p.show30 && p.maxD >= 30)
    out.push(`<line x1="${padL}" y1="${f(yD(30))}" x2="${padL + plotW}" y2="${f(yD(30))}" stroke="#000" stroke-opacity="0.85" stroke-dasharray="6 4" stroke-width="1.3"/>`);
  out.push('</g>');
  p.minerals.forEach((m, i) => {
    const mid = (m.lo + m.hi) / 2;
    let x: number;
    let y: number;
    if (isML) {
      let dl = p.maxD * (0.9 - 0.07 * (i % 6));
      x = xG(1000 * dl * mid);
      if (x > padL + plotW - 40) {
        dl = (p.maxG * 0.93) / (1000 * mid);
        x = xG(p.maxG * 0.93);
      }
      y = yD(dl);
    } else {
      x = xDn(mid);
      y = padT + 16 + 18 * (i % 6);
    }
    out.push(txt(x, y + 4, m.name, 11, 'middle', 700, '#fff', 'stroke="#000" stroke-width="2.5" paint-order="stroke"'));
  });
  if (p.show30 && p.maxD >= 30) out.push(txt(padL + 6, yD(30) - 6, '30 µm thin section', 11, 'start', 700, '#000'));
  out.push(`<rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="${T.frame}" stroke-width="1.5"/>`);
  for (let d = 0; d <= p.maxD + 1e-9; d += dStep) out.push(txt(padL - 10, yD(d) + 4, `${d}`, 12, 'end'));
  out.push(txt(28, padT + plotH / 2, 'Sample thickness d (µm)', 14, 'middle', 700, T.text, `transform="rotate(-90 28 ${padT + plotH / 2})"`));
  if (isML) {
    for (let g = 0; g <= p.maxG; g += 500) out.push(txt(xG(g), padT + plotH + 20, `${g}`, 12, 'middle', 700));
    if (p.showIso)
      ISO_BIREFRINGENCE_LINES.forEach((dn) => {
        if (!LABELLED_DN.has(dn)) return;
        const gTop = 1000 * p.maxD * dn;
        if (gTop <= p.maxG) out.push(txt(xG(gTop), padT - 8, String(dn), 11, 'middle', 400, T.sub));
        else out.push(txt(padL + plotW + 8, yD(p.maxG / (1000 * dn)) + 4, dn.toFixed(dn < 0.1 ? 2 : 1), 11, 'start', 400, T.sub));
      });
    if (p.showOrders) {
      const oy = padT + plotH + 44;
      for (let ord = 1; ord <= Math.ceil(p.maxG / ORDER_STEP_NM); ord++) {
        const g0 = (ord - 1) * ORDER_STEP_NM;
        const g1 = Math.min(p.maxG, ord * ORDER_STEP_NM);
        if (g1 > g0 + 60) out.push(txt(xG((g0 + g1) / 2), oy + 5, getInterferenceOrder(g0 + 1).roman, 14, 'middle', 700));
        if (ord * ORDER_STEP_NM <= p.maxG)
          out.push(
            `<circle cx="${f(xG(ord * ORDER_STEP_NM))}" cy="${oy}" r="6" fill="${encodeColor(p.lut.lin(ord * ORDER_STEP_NM), p.enc).hex}" stroke="${T.frame}" stroke-width="1.5"/>`
          );
      }
    }
    out.push(txt(W / 2, padT + plotH + 84, `Path difference Γ (nm); orders separated at multiples of ${ORDER_STEP_NM} nm`, 13, 'middle', 700));
    out.push(txt(W / 2, 30, 'Calculated Michel-Lévy interference colour chart', 18, 'middle', 700));
    out.push(txt(W / 2, 50, 'Birefringence Δn = nγ − nα (diagonal lines)', 12, 'middle', 400, T.sub));
  } else {
    const step = niceStep(p.maxDn / 8 / 0.001) * 0.001;
    for (let dn = 0; dn <= p.maxDn + 1e-9; dn += step) out.push(txt(xDn(dn), padT + plotH + 20, dn.toFixed(3), 12, 'middle', 700));
    for (let k = 1; k <= 12; k++) {
      const d = (k * ORDER_STEP_NM) / (1000 * p.maxDn);
      if (d > p.maxD) break;
      out.push(txt(padL + plotW + 6, yD(d) + 4, `${k * ORDER_STEP_NM} nm`, 11, 'start', 400, T.sub));
    }
    out.push(txt(W / 2, padT + plotH + 46, 'Birefringence Δn = nγ − nα', 14, 'middle', 700));
    out.push(txt(W / 2, 30, 'Raith–Sørensen chart: interference colour vs. birefringence and thickness', 18, 'middle', 700));
    out.push(txt(W / 2, 50, `Dashed curves: order boundaries Γ = k × ${ORDER_STEP_NM} nm`, 12, 'middle', 400, T.sub));
  }
  if (p.footer) {
    let y = H - 8;
    if (p.footer.credit) {
      out.push(txt(12, y, p.footer.credit, 10, 'start', 400, T.sub));
      y -= 14;
    }
    if (p.footer.settings) out.push(txt(12, y, p.footer.settings, 10, 'start', 400, T.faint));
  }
  const title = isML ? 'Calculated Michel-Lévy interference colour chart' : 'Raith–Sørensen interference colour chart';
  const meta = `<title>${esc(title)}</title>
<desc>${esc(`Generated with ${APP_META.title} v${APP_META.version}. ${APP_META.role}. ${APP_META.license}: ${APP_META.licenseUrl}`)}</desc>
<metadata>
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:cc="http://creativecommons.org/ns#">
    <cc:Work rdf:about="">
      <dc:title>${esc(title)}</dc:title>
      <dc:creator>${esc(APP_META.author)}</dc:creator>
      <dc:source>${esc(APP_META.url || APP_META.title)}</dc:source>
      <dc:rights>${esc(APP_META.licenseNote)}</dc:rights>
      <cc:license rdf:resource="${APP_META.licenseUrl}"/>
    </cc:Work>
  </rdf:RDF>
</metadata>`;
  // H is extended for the footer lines
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!-- ${esc(creditLine())} -->\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">\n${meta}\n${out.join('\n')}\n</svg>`;
}
