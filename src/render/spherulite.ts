import { Encoder } from '../engine/encode';
import { ORDER_STEP_NM } from '../engine/order';
import { compensatedLinRGB, SpectralBasis } from '../engine/spectral';
import { SpheruliteParams, spheruliteRadialState } from '../spherulite/model';
import { beginOverlay, drawFooter, endOverlay, FigFooter, FigTheme, font, footerHeight, Layer, niceStep, rasterize, rasterizeAlpha, titleFont } from './canvas';

// ============================================================================
// 13. BANDED SPHERULITE POM VIEW
// ============================================================================
export interface SphDrawParams {
  basis: SpectralBasis;
  enc: Encoder;
  sph: SpheruliteParams;
  plateNm: number;
  plateSign: 1 | -1; // +1: plate slow axis NE–SW, −1: NW–SE
  triplet: boolean;
  probeR: number;
  probeAz: number;
  theme: FigTheme;
  footer: FigFooter | null;
  annotate: boolean;
  layer?: Layer;
}

export function sphLayout(W: number, H: number, triplet: boolean, footerH: number) {
  const usableH = H - footerH;
  if (!triplet) {
    const rad = Math.floor(Math.min(W, usableH) * 0.37);
    return [{ cx: W / 2, cy: usableH / 2 + 10, rad }];
  }
  const rad = Math.floor(Math.min((W * 0.33) / 2.3, usableH * 0.36));
  return [0.17, 0.5, 0.83].map((f) => ({ cx: W * f, cy: usableH / 2 + 12, rad }));
}

export function renderSpheruliteDisk(
  ctx: CanvasRenderingContext2D,
  scale: number,
  cx: number,
  cy: number,
  rad: number,
  plateNm: number,
  plateSign: 1 | -1,
  p: SphDrawParams
) {
  const { basis, enc, sph } = p;
  const fieldR = rad * 1.12;
  const radPhys = rad * scale;
  const nR = Math.ceil(radPhys) + 2;
  const addR = new Float32Array(nR * 3);
  const subR = new Float32Array(nR * 3);
  for (let i = 0; i < nR; i++) {
    const st = spheruliteRadialState((i / radPhys) * sph.R, sph);
    const a = compensatedLinRGB(basis, st.gamma, plateNm, 1);
    const s = compensatedLinRGB(basis, st.gamma, plateNm, -1);
    addR.set(a, i * 3);
    subR.set(s, i * 3);
  }
  const c0 = compensatedLinRGB(basis, 0, plateNm, 0);
  const bg = [enc.enc8(c0[0]), enc.enc8(c0[1]), enc.enc8(c0[2])];
  const cxP = cx * scale;
  const cyP = cy * scale;
  const fieldP = fieldR * scale;
  rasterizeAlpha(ctx, cx - fieldR, cy - fieldR, fieldR * 2, fieldR * 2, scale, (data, pw, ph) => {
    const ox = Math.round((cx - fieldR) * scale);
    const oy = Math.round((cy - fieldR) * scale);
    for (let y = 0; y < ph; y++) {
      const dy = cyP - (oy + y + 0.5);
      for (let x = 0; x < pw; x++) {
        const dx = ox + x + 0.5 - cxP;
        const r2 = dx * dx + dy * dy;
        const k = (y * pw + x) * 4;
        data[k + 3] = 255;
        if (r2 > fieldP * fieldP) {
          data[k + 3] = 0; // outside the field stop: leave transparent
          continue;
        }
        const r = Math.sqrt(r2);
        if (r > radPhys) {
          data[k] = bg[0];
          data[k + 1] = bg[1];
          data[k + 2] = bg[2];
          continue;
        }
        const i = Math.min(nR - 2, Math.floor(r));
        const t = r - i;
        const u = r > 0 ? (plateSign * 2 * dx * dy) / r2 : 0;
        const w0 = 1 - u * u;
        const wa = 0.5 * u * (u + 1);
        const ws = 0.5 * u * (u - 1);
        for (let ch = 0; ch < 3; ch++) {
          const a = addR[i * 3 + ch] + (addR[(i + 1) * 3 + ch] - addR[i * 3 + ch]) * t;
          const s = subR[i * 3 + ch] + (subR[(i + 1) * 3 + ch] - subR[i * 3 + ch]) * t;
          data[k + ch] = enc.enc8(w0 * c0[ch] + wa * a + ws * s);
        }
      }
    }
  });
  ctx.strokeStyle = p.theme.faint;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, fieldR, 0, Math.PI * 2);
  ctx.stroke();
}

export function drawPolarIcons(ctx: CanvasRenderingContext2D, x: number, y: number, plateNm: number, plateSign: 1 | -1, T: FigTheme, compact = false) {
  ctx.strokeStyle = T.sub;
  ctx.fillStyle = T.sub;
  ctx.lineWidth = 1.5;
  ctx.font = font(600, 10);
  ctx.textBaseline = 'middle';
  // P (E–W) and A (N–S)
  ctx.beginPath();
  ctx.moveTo(x, y + 18);
  ctx.lineTo(x + 30, y + 18);
  ctx.moveTo(x + 15, y + 3);
  ctx.lineTo(x + 15, y + 33);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillText('P', x + 33, y + 18);
  ctx.fillText('A', x + 18, y + 2);
  if (plateNm > 0) {
    const bx = x + 70;
    const by = y + 18;
    const s = 13;
    ctx.strokeStyle = T.addCol;
    ctx.fillStyle = T.addCol;
    ctx.beginPath();
    ctx.moveTo(bx - s, by + s * plateSign);
    ctx.lineTo(bx + s, by - s * plateSign);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillText(compact ? 'γ′' : `γ′ plate ${plateNm} nm`, bx + s + 6, by);
  }
}

export function drawProbe(ctx: CanvasRenderingContext2D, cx: number, cy: number, rad: number, p: SphDrawParams) {
  const pr = (p.probeAz * Math.PI) / 180;
  const pxr = (Math.min(p.probeR, p.sph.R) / p.sph.R) * rad;
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(pr) * rad, cy - Math.sin(pr) * rad);
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx + Math.cos(pr) * pxr, cy - Math.sin(pr) * pxr, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#000000';
  ctx.stroke();
}

export function drawSpherulite(ctx: CanvasRenderingContext2D, W: number, H: number, scale: number, p: SphDrawParams) {
  const T = p.theme;
  const disks = sphLayout(W, H, p.triplet, footerHeight(p.footer));
  if (p.layer === 'overlay') {
    ctx.clearRect(0, 0, W, H);
    if (!p.triplet && p.annotate) drawProbe(ctx, disks[0].cx, disks[0].cy, disks[0].rad, p);
    return;
  }
  ctx.fillStyle = T.bg;
  ctx.fillRect(0, 0, W, H);
  if (!p.triplet) {
    const { cx, cy, rad } = disks[0];
    renderSpheruliteDisk(ctx, scale, cx, cy, rad, p.plateNm, p.plateSign, p);
    ctx.fillStyle = T.text;
    ctx.font = titleFont(15);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(
      p.plateNm > 0 ? `Crossed polars + ${p.plateNm} nm plate` : 'Crossed polars, no compensator',
      W / 2,
      8
    );
    if (p.annotate) {
      drawPolarIcons(ctx, 16, W < 640 ? 34 : 12, p.plateNm, p.plateSign, T, W < 640);
      if (p.plateNm > 0) {
        const fieldR = rad * 1.12;
        const parallelAngles = p.plateSign === 1 ? [45, 225] : [135, 315];
        [45, 135, 225, 315].forEach((a) => {
          const par = parallelAngles.includes(a);
          const rr = (a * Math.PI) / 180;
          const lx = cx + Math.cos(rr) * (fieldR + 10);
          const ly = cy - Math.sin(rr) * (fieldR + 10);
          ctx.fillStyle = par ? T.addCol : T.subCol;
          ctx.font = font(600, 10.5);
          ctx.textAlign = Math.cos(rr) > 0 ? 'left' : 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(par ? 'radial ∥ γ′' : 'radial ⊥ γ′', lx, ly);
        });
      }
      if (p.layer !== 'base') drawProbe(ctx, cx, cy, rad, p);
    }
    // scale bar
    const step = niceStep(p.sph.R * 0.25);
    const barPx = (step / p.sph.R) * rad;
    const bx = W - 24 - barPx;
    const by = H - 18 - footerHeight(p.footer);
    ctx.fillStyle = T.text;
    ctx.fillRect(bx, by, barPx, 4);
    ctx.font = font(600, 10.5);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${step} µm`, bx + barPx / 2, by - 3);
  } else {
    const plate = p.plateNm > 0 ? p.plateNm : 530;
    const cfg: { plate: number; sign: 1 | -1; label: string }[] = [
      { plate, sign: -1, label: `(a) ${plate} nm plate, γ′ NW–SE` },
      { plate: 0, sign: 1, label: '(b) no compensator' },
      { plate, sign: 1, label: `(c) ${plate} nm plate, γ′ NE–SW` }
    ];
    disks.forEach((dk, i) => {
      renderSpheruliteDisk(ctx, scale, dk.cx, dk.cy, dk.rad, cfg[i].plate, cfg[i].sign, p);
      ctx.fillStyle = T.text;
      ctx.font = titleFont(14);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(cfg[i].label, dk.cx, dk.cy - dk.rad * 1.12 - 8);
    });
  }
  drawFooter(ctx, W, H, p.footer, T);
}

// ============================================================================
// 14. RADIAL PROFILE
// ============================================================================
export function drawRadialProfile(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  scale: number,
  p: { basis: SpectralBasis; enc: Encoder; sph: SpheruliteParams; plateNm: number; probeR: number; theme: FigTheme; footer: FigFooter | null; layer?: Layer }
) {
  const T = p.theme;
  const ov = p.layer === 'overlay';
  if (ov) beginOverlay(ctx, W, H);
  ctx.fillStyle = T.bg;
  ctx.fillRect(0, 0, W, H);
  const fH = footerHeight(p.footer);
  H -= fH;
  const padL = 112;
  const padR = 20;
  const padT = 14;
  const stripH = 15;
  const stripGap = 4;
  const nStrips = p.plateNm > 0 ? 3 : 1;
  const stripsH = nStrips * (stripH + stripGap) + 6;
  const plotH = H - padT - stripsH - 24;
  const plotW = W - padL - padR;
  const N = 300;
  const rs = Array.from({ length: N + 1 }, (_, i) => (i / N) * p.sph.R);
  const st = rs.map((r) => spheruliteRadialState(r, p.sph));
  const curves = [
    { label: 'sample Γ(r), signed', col: T.text, f: (g: number) => g },
    ...(p.plateNm > 0
      ? [
          { label: `|Γp + Γ| radial ∥ γ′`, col: T.addCol, f: (g: number) => Math.abs(p.plateNm + g) },
          { label: `|Γp − Γ| radial ⊥ γ′`, col: T.subCol, f: (g: number) => Math.abs(p.plateNm - g) }
        ]
      : [])
  ];
  let yMin = 0;
  let yMax = 600;
  curves.forEach((c) =>
    st.forEach((s) => {
      const v = c.f(s.gamma);
      yMin = Math.min(yMin, v);
      yMax = Math.max(yMax, v);
    })
  );
  yMax *= 1.06;
  yMin = yMin < 0 ? yMin * 1.06 : 0;
  const yOf = (v: number) => padT + plotH - ((v - yMin) / (yMax - yMin)) * plotH;
  const xOf = (r: number) => padL + (r / p.sph.R) * plotW;
  ctx.fillStyle = T.panel;
  ctx.fillRect(padL, padT, plotW, plotH);
  ctx.save();
  ctx.beginPath();
  ctx.rect(padL, padT, plotW, plotH);
  ctx.clip();
  ctx.setLineDash([3, 3]);
  ctx.font = font(500, 9.5);
  for (let k = Math.ceil(yMin / ORDER_STEP_NM); k * ORDER_STEP_NM < yMax; k++) {
    const y = yOf(k * ORDER_STEP_NM);
    ctx.strokeStyle = k === 0 ? T.faint : 'rgba(236,72,153,0.55)';
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + plotW, y);
    ctx.stroke();
    if (k !== 0) {
      ctx.fillStyle = '#e46aa8';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`${k * ORDER_STEP_NM} nm`, padL + plotW - 4, y - 1);
    }
  }
  ctx.setLineDash([]);
  curves.forEach((c) => {
    ctx.strokeStyle = c.col;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    st.forEach((s, i) => {
      const x = xOf(s.rUm);
      const y = yOf(c.f(s.gamma));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  });
  ctx.restore();
  ctx.strokeStyle = T.faint;
  ctx.strokeRect(padL, padT, plotW, plotH);
  // legend
  ctx.fillStyle = T.name === 'dark' ? 'rgba(20,20,20,0.85)' : 'rgba(255,255,255,0.88)';
  ctx.fillRect(padL + 4, padT + 3, 150, curves.length * 14 + 4);
  ctx.font = font(500, 10);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  curves.forEach((c, i) => {
    ctx.fillStyle = c.col;
    ctx.fillRect(padL + 8, padT + 10 + i * 14, 12, 2.5);
    ctx.fillText(c.label, padL + 25, padT + 11 + i * 14);
  });
  ctx.fillStyle = T.faint;
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
    const v = yMin + ((yMax - yMin) * i) / 4;
    ctx.fillText(`${Math.round(v)}`, padL - 6, yOf(v));
  }
  ctx.save();
  ctx.translate(14, padT + plotH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.fillStyle = T.sub;
  ctx.fillText('Γ (nm)', 0, 0);
  ctx.restore();

  // colour strips (exact spectral, same as 2-D view along the diagonals)
  const strips: { label: string; u: 1 | -1; plate: number }[] =
    p.plateNm > 0
      ? [
          { label: 'no plate', u: 1, plate: 0 },
          { label: 'radial ∥ γ′', u: 1, plate: p.plateNm },
          { label: 'radial ⊥ γ′', u: -1, plate: p.plateNm }
        ]
      : [{ label: 'no plate', u: 1, plate: 0 }];
  strips.forEach((s, idx) => {
    const top = padT + plotH + 6 + idx * (stripH + stripGap);
    rasterize(ctx, padL, top, plotW, stripH, scale, (data, pw, ph) => {
      const row = new Uint8ClampedArray(pw * 4);
      for (let x = 0; x < pw; x++) {
        const g = spheruliteRadialState(((x + 0.5) / pw) * p.sph.R, p.sph).gamma;
        const c = compensatedLinRGB(p.basis, g, s.plate, s.u);
        row[x * 4] = p.enc.enc8(c[0]);
        row[x * 4 + 1] = p.enc.enc8(c[1]);
        row[x * 4 + 2] = p.enc.enc8(c[2]);
        row[x * 4 + 3] = 255;
      }
      for (let y = 0; y < ph; y++) data.set(row, y * pw * 4);
    });
    ctx.fillStyle = T.sub;
    ctx.font = font(600, 10);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.label, padL - 6, top + stripH / 2);
  });
  if (ov) endOverlay(ctx);
  if (p.layer !== 'base') {
    const px = xOf(Math.min(p.probeR, p.sph.R));
    ctx.strokeStyle = T.text;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px, padT);
    ctx.lineTo(px, padT + plotH + stripsH);
    ctx.stroke();
  }
  if (ov) return;
  ctx.fillStyle = T.sub;
  ctx.font = font(500, 10);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const step = niceStep(p.sph.R / 6);
  for (let r = 0; r <= p.sph.R + 1e-9; r += step) ctx.fillText(`${r}`, xOf(r), padT + plotH + stripsH + 2);
  ctx.textAlign = 'right';
  ctx.fillText('r (µm)', padL - 6, padT + plotH + stripsH + 2);
  drawFooter(ctx, W, H + fH, p.footer, T);
}
