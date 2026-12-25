import { compLin, CompLUT, conoIndex, extinctionInfo, figureKind, grainPolygon, melatopes, opticInfo, OrthoState, orthoState, plateU, principalIndices, XtalParams, xtalRotation } from '../crystal/optics';
import { Vec3 } from '../engine/colorspace';
import { colourName } from '../engine/colourName';
import { Encoder } from '../engine/encode';
import { SpectralBasis } from '../engine/spectral';
import { drawFooter, FigFooter, FigTheme, font, footerHeight, niceStep, rasterize, rasterizeAlpha, titleFont } from './canvas';
import { drawPolarIcons } from './spherulite';

// ============================================================================
// 15c. SINGLE-CRYSTAL VIEWS: orthoscopic grain on a rotating stage, conoscopic figure, rotation diagram
// ============================================================================
export interface XtalDrawParams {
  xtal: XtalParams;
  stage: number;
  NA: number;
  clut: CompLUT;
  enc: Encoder;
  plateNm: number;
  plateSign: 1 | -1;
  theme: FigTheme;
  footer: FigFooter | null;
  showVib: boolean;
  showMela: boolean;
}

/** Two round fields side by side, stacked on narrow screens. */
export function xtalLayout(W: number, H: number, footerH: number) {
  const usable = H - footerH;
  const stacked = W < 700;
  if (!stacked) {
    const rad = Math.floor(Math.min(W * 0.2, (usable - 100) / 2));
    const cy = 46 + rad;
    return { stacked, ortho: { cx: W * 0.25, cy, rad }, cono: { cx: W * 0.75, cy, rad } };
  }
  // narrow screens: the polar icons get their own row above the first title
  const rad = Math.floor(Math.min(W * 0.4, ((usable - 40) / 2 - 100) / 2));
  const block = 100 + 2 * rad;
  return { stacked, ortho: { cx: W / 2, cy: 40 + 46 + rad, rad }, cono: { cx: W / 2, cy: 40 + block + 46 + rad, rad } };
}
export const xtalFigureHeight = (W: number, footerH: number) => (W < 700 ? 40 + 2 * (100 + 2 * Math.floor(W * 0.4)) + footerH : 480);

export const GRAIN_UNIT = 0.74; // grain half-length as a fraction of the field radius

/** Orthoscopic field: an isotropic mount (dark, or the plate colour) with the grain, rotating with the stage. */
export function renderOrthoField(ctx: CanvasRenderingContext2D, scale: number, cx: number, cy: number, rad: number, p: XtalDrawParams, o: OrthoState) {
  const { xtal, clut, enc } = p;
  const poly = grainPolygon(xtal.shape);
  const L = ((o.lengthAz + p.stage) * Math.PI) / 180;
  const cL = Math.cos(L);
  const sL = Math.sin(L);
  const unitP = GRAIN_UNIT * rad * scale;
  const u = plateU(o.slowAz + p.stage, p.plateSign);
  const bg = [enc.enc8(clut.c0[0]), enc.enc8(clut.c0[1]), enc.enc8(clut.c0[2])];
  const rimW = xtal.rim > 0 ? xtal.rim * poly.inR : 0;
  const col = [0, 0, 0];
  const flat = [0, 0, 0];
  compLin(clut, o.gamma, u, flat);
  const flat8 = flat.map((v) => enc.enc8(v));
  const cxP = cx * scale;
  const cyP = cy * scale;
  const radP = rad * scale;
  rasterizeAlpha(ctx, cx - rad, cy - rad, rad * 2, rad * 2, scale, (data, pw, ph) => {
    const ox = Math.round((cx - rad) * scale);
    const oy = Math.round((cy - rad) * scale);
    for (let y = 0; y < ph; y++) {
      const dy = cyP - (oy + y + 0.5);
      for (let x = 0; x < pw; x++) {
        const dx = ox + x + 0.5 - cxP;
        const k = (y * pw + x) * 4;
        const r2 = dx * dx + dy * dy;
        if (r2 > radP * radP) {
          data[k + 3] = 0;
          continue;
        }
        data[k + 3] = 255;
        const gx = (dx * cL + dy * sL) / unitP;
        const gy = (-dx * sL + dy * cL) / unitP;
        let dist = Infinity;
        for (let i = 0; i < poly.planes.length; i++) {
          const q = poly.planes[i];
          const v = q[2] - (q[0] * gx + q[1] * gy);
          if (v < dist) dist = v;
        }
        const a = Math.max(0, Math.min(1, dist * unitP + 0.5)); // anti-aliased edge
        if (a <= 0) {
          data[k] = bg[0];
          data[k + 1] = bg[1];
          data[k + 2] = bg[2];
          continue;
        }
        let c8 = flat8;
        if (rimW > 0 && dist < rimW) {
          compLin(clut, o.gamma * Math.max(0, dist / rimW), u, col);
          c8 = [enc.enc8(col[0]), enc.enc8(col[1]), enc.enc8(col[2])];
        }
        data[k] = bg[0] + (c8[0] - bg[0]) * a;
        data[k + 1] = bg[1] + (c8[1] - bg[1]) * a;
        data[k + 2] = bg[2] + (c8[2] - bg[2]) * a;
      }
    }
  });
}

/** Conoscopic interference figure: every pixel is one propagation direction through the crystal. */
export function renderConoDisk(ctx: CanvasRenderingContext2D, scale: number, cx: number, cy: number, rad: number, p: XtalDrawParams) {
  const { xtal, clut, enc, NA } = p;
  const R = xtalRotation(xtal, p.stage);
  const n = principalIndices(xtal);
  const e0 = 1 / (n[0] * n[0]);
  const e1 = 1 / (n[1] * n[1]);
  const e2 = 1 / (n[2] * n[2]);
  const nMap = conoIndex(xtal);
  const d1000 = 1000 * xtal.d;
  const sgn = p.plateSign;
  const cxP = cx * scale;
  const cyP = cy * scale;
  const radP = rad * scale;
  const out = [0, 0, 0];
  rasterizeAlpha(ctx, cx - rad, cy - rad, rad * 2, rad * 2, scale, (data, pw, ph) => {
    const ox = Math.round((cx - rad) * scale);
    const oy = Math.round((cy - rad) * scale);
    for (let y = 0; y < ph; y++) {
      const dy = cyP - (oy + y + 0.5);
      for (let x = 0; x < pw; x++) {
        const dx = ox + x + 0.5 - cxP;
        const k = (y * pw + x) * 4;
        const r = Math.sqrt(dx * dx + dy * dy);
        if (r > radP) {
          data[k + 3] = 0;
          continue;
        }
        data[k + 3] = 255;
        const cp = r > 0 ? dx / r : 1;
        const sp = r > 0 ? dy / r : 0;
        const sa = (NA * r) / radP;
        const sth = sa / nMap;
        const cth = Math.sqrt(1 - sth * sth);
        // radial and tangential unit vectors normal to the wave normal (lab), then into crystal axes
        const ax = cth * cp;
        const ay = cth * sp;
        const az = -sth;
        const bx = -sp;
        const by = cp;
        const a0 = R[0][0] * ax + R[1][0] * ay + R[2][0] * az;
        const a1 = R[0][1] * ax + R[1][1] * ay + R[2][1] * az;
        const a2 = R[0][2] * ax + R[1][2] * ay + R[2][2] * az;
        const b0 = R[0][0] * bx + R[1][0] * by;
        const b1 = R[0][1] * bx + R[1][1] * by;
        const b2 = R[0][2] * bx + R[1][2] * by;
        const P = a0 * a0 * e0 + a1 * a1 * e1 + a2 * a2 * e2;
        const Q = a0 * b0 * e0 + a1 * b1 * e1 + a2 * b2 * e2;
        const S = b0 * b0 * e0 + b1 * b1 * e1 + b2 * b2 * e2;
        const mean = 0.5 * (P + S);
        const rd = Math.sqrt(0.25 * (P - S) * (P - S) + Q * Q);
        const lamS = mean - rd;
        const lamF = mean + rd;
        const gamma = d1000 * (Math.sqrt(Math.max(0, 1 / lamS - sa * sa)) - Math.sqrt(Math.max(0, 1 / lamF - sa * sa)));
        // slow eigenvector (λS) in the (radial, tangential) basis, then its east/north components
        let va = Q;
        let vb = lamS - P;
        const wa = lamS - S;
        const wb = Q;
        if (wa * wa + wb * wb > va * va + vb * vb) {
          va = wa;
          vb = wb;
        }
        const vx = va * ax + vb * bx;
        const vy = va * ay + vb * by;
        const nn = vx * vx + vy * vy;
        const u = nn > 1e-30 ? (sgn * 2 * vx * vy) / nn : 0;
        compLin(clut, gamma, u, out);
        data[k] = enc.enc8(out[0]);
        data[k + 1] = enc.enc8(out[1]);
        data[k + 2] = enc.enc8(out[2]);
      }
    }
  });
}

export function doubleArrow(ctx: CanvasRenderingContext2D, cx: number, cy: number, azDeg: number, len: number, label: string, w: number) {
  const a = (azDeg * Math.PI) / 180;
  const ex = Math.cos(a) * len;
  const ey = -Math.sin(a) * len;
  const head = (x: number, y: number, dirx: number, diry: number) => {
    const hl = 7;
    ctx.moveTo(x, y);
    ctx.lineTo(x - dirx * hl - diry * hl * 0.55, y - diry * hl + dirx * hl * 0.55);
    ctx.moveTo(x, y);
    ctx.lineTo(x - dirx * hl + diry * hl * 0.55, y - diry * hl - dirx * hl * 0.55);
  };
  const ux = ex / len;
  const uy = ey / len;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(cx - ex, cy - ey);
    ctx.lineTo(cx + ex, cy + ey);
    head(cx + ex, cy + ey, ux, uy);
    head(cx - ex, cy - ey, -ux, -uy);
  };
  ctx.lineCap = 'round';
  path();
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.lineWidth = w + 2.5;
  ctx.stroke();
  path();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = w;
  ctx.stroke();
  ctx.font = font(700, 12);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lx = cx + ex + ux * 13;
  const ly = cy + ey + uy * 13;
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.lineJoin = 'round'; // a miter join draws spikes at the sharp corners of X and ′
  ctx.strokeText(label, lx, ly);
  ctx.lineJoin = 'miter';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, lx, ly);
}

export function fieldFrame(ctx: CanvasRenderingContext2D, cx: number, cy: number, rad: number, T: FigTheme, dashed: boolean) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.30)';
  ctx.lineWidth = 1;
  if (dashed) ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(cx - rad, cy);
  ctx.lineTo(cx + rad, cy);
  ctx.moveTo(cx, cy - rad);
  ctx.lineTo(cx, cy + rad);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = T.faint;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.stroke();
}

export function drawXtalViews(ctx: CanvasRenderingContext2D, W: number, H: number, scale: number, p: XtalDrawParams) {
  const T = p.theme;
  const fh = footerHeight(p.footer);
  const lay = xtalLayout(W, H, fh);
  const o = orthoState(p.xtal);
  ctx.fillStyle = T.bg;
  ctx.fillRect(0, 0, W, H);
  const titles = [
    { at: lay.ortho, text: p.plateNm > 0 ? `Orthoscopic, crossed polars + ${p.plateNm} nm` : 'Orthoscopic, crossed polars' },
    { at: lay.cono, text: `Conoscopic figure, NA ${p.NA.toFixed(2)}` }
  ];
  // On wide layouts the polar icons share the title row; their right edge is measured so a long
  // title (or a wide display font) is moved right just enough to keep a gap, never over them.
  ctx.font = font(600, 10);
  const iconsRight = 12 + (p.plateNm > 0 ? 89 + ctx.measureText('γ′').width : 33 + ctx.measureText('P').width);
  titles.forEach((t, i) => {
    ctx.fillStyle = T.text;
    ctx.font = titleFont(15);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const half = ctx.measureText(t.text).width / 2;
    const x = !lay.stacked && i === 0 ? Math.max(t.at.cx, iconsRight + 14 + half) : t.at.cx;
    ctx.fillText(t.text, x, t.at.cy - t.at.rad - 15);
  });

  // ---- orthoscopic grain
  {
    const { cx, cy, rad } = lay.ortho;
    renderOrthoField(ctx, scale, cx, cy, rad, p, o);
    fieldFrame(ctx, cx, cy, rad, T, false);
    // rotating stage graduations (every 10°) and the fixed index at north
    ctx.strokeStyle = T.faint;
    for (let g = 0; g < 360; g += 10) {
      const az = ((90 - g + p.stage) * Math.PI) / 180;
      const long = g % 90 === 0;
      ctx.lineWidth = long ? 1.6 : 1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(az) * (rad + 3), cy - Math.sin(az) * (rad + 3));
      ctx.lineTo(cx + Math.cos(az) * (rad + (long ? 11 : 7)), cy - Math.sin(az) * (rad + (long ? 11 : 7)));
      ctx.stroke();
    }
    ctx.fillStyle = T.text;
    ctx.beginPath();
    ctx.moveTo(cx, cy - rad - 2);
    ctx.lineTo(cx - 5, cy - rad - 12);
    ctx.lineTo(cx + 5, cy - rad - 12);
    ctx.closePath();
    ctx.fill();
    if (p.showVib && o.gamma >= 0.5) {
      doubleArrow(ctx, cx, cy, o.slowAz + p.stage, rad * 0.5, 'Z′', 2.2);
      doubleArrow(ctx, cx, cy, o.slowAz + p.stage + 90, rad * 0.3, 'X′', 1.6);
    }
    ctx.fillStyle = T.sub;
    ctx.font = font(500, 12);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const flat = [0, 0, 0];
    compLin(p.clut, o.gamma, plateU(o.slowAz + p.stage, p.plateSign), flat);
    const rgb: Vec3 = [p.enc.enc8(flat[0]), p.enc.enc8(flat[1]), p.enc.enc8(flat[2])];
    const uNow = plateU(o.slowAz + p.stage, p.plateSign);
    const name =
      o.gamma < 0.5
        ? 'dark at every stage angle'
        : p.plateNm > 0
          ? Math.abs(uNow) < 0.05
            ? 'extinct: plate colour'
            : uNow > 0
              ? `plate adds (+${p.plateNm} nm)`
              : `plate subtracts (−${p.plateNm} nm)`
          : colourName(rgb, o.gamma).toLowerCase();
    ctx.fillText(`Stage ${Math.round(((p.stage % 360) + 360) % 360)}°  ·  Γ ${Math.round(o.gamma)} nm  ·  ${name}`, cx, cy + rad + 16, lay.stacked ? W - 24 : W / 2 - 16);
  }

  // ---- conoscopic figure
  {
    const { cx, cy, rad } = lay.cono;
    renderConoDisk(ctx, scale, cx, cy, rad, p);
    fieldFrame(ctx, cx, cy, rad, T, true);
    if (p.showMela) {
      melatopes(p.xtal, p.stage, p.NA).forEach((m) => {
        const x = cx + m.x * rad;
        const y = cy - m.y * rad;
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.8)';
        ctx.beginPath();
        ctx.arc(x, y, 5.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      });
    }
    ctx.fillStyle = T.sub;
    ctx.font = font(500, 12);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const fk = figureKind(p.xtal, p.NA);
    const info = opticInfo(p.xtal);
    ctx.fillText(`${fk.label}${info.sign !== 0 && p.xtal.cls !== 'isotropic' ? '  ·  ' + info.label.toLowerCase() : ''}`, cx, cy + rad + 16, lay.stacked ? W - 24 : W / 2 - 16);
  }
  drawPolarIcons(ctx, 12, 6, p.plateNm, p.plateSign, T, true);
  drawFooter(ctx, W, H, p.footer, T);
}

/** Round conoscopic preview for the preset cards. */
export function drawXtalThumb(ctx: CanvasRenderingContext2D, W: number, H: number, scale: number, p: XtalDrawParams) {
  ctx.clearRect(0, 0, W, H);
  const rad = Math.min(W, H) / 2 - 1;
  renderConoDisk(ctx, scale, W / 2, H / 2, rad, p);
}

/** Spectral luminance Y (white field under parallel polars = 1) for sample + plate, u = −1, 0, +1. */
export function compensatedY(basis: SpectralBasis, g: number, gp: number, u: -1 | 0 | 1) {
  let Y = 0;
  for (let i = 0; i < basis.n; i++) {
    const gg = u === 0 ? gp : gp + u * g * basis.disp[i];
    const s = Math.sin((Math.PI * gg) / basis.lambda[i]);
    Y += s * s * basis.wy[i];
  }
  return Y;
}

export interface RotationParams {
  xtal: XtalParams;
  stage: number;
  basis: SpectralBasis;
  clut: CompLUT;
  enc: Encoder;
  plateNm: number;
  plateSign: 1 | -1;
  theme: FigTheme;
  footer: FigFooter | null;
}

export const rotationLayout = (W: number, H: number, footerH: number, twoLine = false) => {
  const padL = 58;
  const padR = 20;
  const top = twoLine ? 58 : 40; // two lines: title above, legend below it
  const stripH = 28;
  const plotT = top + stripH + 14;
  const plotB = H - footerH - 40;
  return { padL, padR, top, stripH, plotT, plotB, plotW: W - padL - padR };
};

/** Brightness and colour of the grain over a full turn of the stage. */
export function rotationCurve(q: RotationParams, o: OrthoState) {
  const YA = compensatedY(q.basis, 0, q.plateNm, 0);
  const YB = compensatedY(q.basis, o.gamma, q.plateNm, 1);
  const YC = compensatedY(q.basis, o.gamma, q.plateNm, -1);
  return (stageDeg: number) => {
    const u = plateU(o.slowAz + stageDeg, q.plateSign);
    return (1 - u * u) * YA + 0.5 * u * (u + 1) * YB + 0.5 * u * (u - 1) * YC;
  };
}

export function drawRotation(ctx: CanvasRenderingContext2D, W: number, H: number, scale: number, q: RotationParams) {
  const T = q.theme;
  const fh = footerHeight(q.footer);
  const o = orthoState(q.xtal);
  const ext = extinctionInfo(q.xtal, o);
  const Yof = rotationCurve(q, o);
  const title = 'One turn of the stage: grain colour and brightness';
  const legExt = ext.extinct ? 'dark at every stage angle' : 'dashed: extinction';
  const legLen = !ext.extinct && q.xtal.shape !== 'hexagon' && q.xtal.shape !== 'square' ? 'dotted: length E–W   ' : '';
  ctx.font = titleFont(15);
  const titleW = ctx.measureText(title).width;
  ctx.font = font(500, 11);
  const legendW = ctx.measureText(legLen + legExt).width;
  const L0 = rotationLayout(W, H, fh);
  const L = rotationLayout(W, H, fh, L0.padL + titleW + 24 > L0.padL + L0.plotW - legendW);
  ctx.fillStyle = T.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = T.text;
  ctx.font = titleFont(15);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText(title, L.padL, L.top === L0.top ? L.top - 10 : L.top - 28);
  const xOf = (deg: number) => L.padL + (deg / 360) * L.plotW;
  // colour strip
  const tmp = [0, 0, 0];
  rasterize(ctx, L.padL, L.top, L.plotW, L.stripH, scale, (data, pw, ph) => {
    for (let x = 0; x < pw; x++) {
      const deg = ((x + 0.5) / pw) * 360;
      compLin(q.clut, o.gamma, plateU(o.slowAz + deg, q.plateSign), tmp);
      const r = q.enc.enc8(tmp[0]);
      const g = q.enc.enc8(tmp[1]);
      const b = q.enc.enc8(tmp[2]);
      for (let y = 0; y < ph; y++) {
        const k = (y * pw + x) * 4;
        data[k] = r;
        data[k + 1] = g;
        data[k + 2] = b;
        data[k + 3] = 255;
      }
    }
  });
  ctx.strokeStyle = T.frame;
  ctx.lineWidth = 1;
  ctx.strokeRect(L.padL, L.top, L.plotW, L.stripH);
  // brightness axes
  const N = 360;
  const ys: number[] = [];
  for (let i = 0; i <= N; i++) ys.push(Yof(i));
  const yMax = Math.max(0.02, ...ys) * 1.15;
  const yOf = (v: number) => L.plotB - (v / yMax) * (L.plotB - L.plotT);
  ctx.strokeStyle = T.grid;
  ctx.fillStyle = T.faint;
  ctx.font = font(400, 10.5);
  for (let d = 0; d <= 360; d += 45) {
    ctx.beginPath();
    ctx.moveTo(xOf(d), L.plotT);
    ctx.lineTo(xOf(d), L.plotB);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`${d}°`, xOf(d), L.plotB + 5);
  }
  const step = niceStep((yMax / 4) * 100) / 100;
  for (let v = 0; v <= yMax + 1e-9; v += step) {
    ctx.beginPath();
    ctx.moveTo(L.padL, yOf(v));
    ctx.lineTo(L.padL + L.plotW, yOf(v));
    ctx.stroke();
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(v.toFixed(Math.abs(step * 10 - Math.round(step * 10)) > 1e-9 ? 2 : 1), L.padL - 6, yOf(v));
  }
  ctx.save();
  ctx.translate(14, (L.plotT + L.plotB) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = T.sub;
  ctx.font = font(500, 11);
  ctx.fillText('Brightness Y', 0, 0);
  ctx.restore();
  ctx.fillStyle = T.sub;
  ctx.font = font(500, 11);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('Stage angle (anticlockwise)', L.padL + L.plotW / 2, L.plotB + 20);
  // markers: extinction and length E–W
  ctx.font = font(600, 10);
  ctx.textBaseline = 'bottom';
  if (!ext.extinct) {
    ext.extStages.forEach((s) => {
      ctx.strokeStyle = T.faint;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(xOf(s), L.plotT);
      ctx.lineTo(xOf(s), L.plotB);
      ctx.stroke();
      ctx.setLineDash([]);
    });
    if (q.xtal.shape !== 'hexagon' && q.xtal.shape !== 'square') {
      const first = (((-o.lengthAz % 180) + 180) % 180);
      [first, first + 180].forEach((s) => {
        ctx.strokeStyle = T.addCol;
        ctx.setLineDash([1.5, 3]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(xOf(s), L.plotT);
        ctx.lineTo(xOf(s), L.plotB);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineWidth = 1;
      });
    }
  }
  // legend
  ctx.font = font(500, 11);
  ctx.textBaseline = 'bottom';
  ctx.textAlign = 'right';
  const lx = L.padL + L.plotW;
  ctx.fillStyle = T.faint;
  ctx.fillText(legExt, lx, L.top - 10);
  if (legLen) {
    const w = ctx.measureText(legExt).width;
    ctx.fillStyle = T.addCol;
    ctx.fillText(legLen, lx - w, L.top - 10);
  }
  // curve
  ctx.strokeStyle = T.text;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ys.forEach((v, i) => (i ? ctx.lineTo(xOf(i), yOf(v)) : ctx.moveTo(xOf(i), yOf(v))));
  ctx.stroke();
  // current stage
  const st = ((q.stage % 360) + 360) % 360;
  ctx.strokeStyle = T.text;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(xOf(st), L.top - 4);
  ctx.lineTo(xOf(st), L.plotB);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(xOf(st), yOf(Yof(st)), 4.5, 0, Math.PI * 2);
  ctx.fillStyle = T.bg;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = T.frame;
  ctx.lineWidth = 1;
  ctx.strokeRect(L.padL, L.plotT, L.plotW, L.plotB - L.plotT);
  drawFooter(ctx, W, H, q.footer, T);
}
