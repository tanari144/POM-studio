import { ISO_BIREFRINGENCE_LINES, LABELLED_DN } from '../data/minerals';
import { ColorLUT, encodeColor, Encoder } from '../engine/encode';
import { getInterferenceOrder, ORDER_STEP_NM } from '../engine/order';
import { beginOverlay, drawFooter, endOverlay, FigFooter, FigTheme, font, footerHeight, Layer, niceStep, pill, rasterize, titleFont } from './canvas';

// ============================================================================
// 11. MICHEL-LÉVY / RAITH–SØRENSEN CHART
// ============================================================================
export interface AidSwatch {
  delta: number;
  label: string;
  hex: string;
}
export interface ChartParams {
  chartType: 'michel-levy' | 'raith-sorensen';
  lut: ColorLUT;
  enc: Encoder;
  maxG: number;
  maxD: number;
  maxDn: number;
  showIso: boolean;
  showOrders: boolean;
  show30: boolean;
  minerals: { name: string; lo: number; hi: number }[];
  selG: number;
  selD: number;
  aid: AidSwatch[] | null;
  theme: FigTheme;
  footer: FigFooter | null;
  showCursor: boolean;
  layer?: Layer;
}

export function chartLayout(W: number, H: number, hasAid: boolean, footerH: number, isML = true) {
  const padL = 74;
  const padR = 70;
  const padT = 62;
  const padB = (!isML ? 52 : hasAid ? 128 : 88) + footerH;
  return { padL, padR, padT, padB, plotW: W - padL - padR, plotH: H - padT - padB };
}

export function drawChart(ctx: CanvasRenderingContext2D, W: number, H: number, scale: number, p: ChartParams) {
  const T = p.theme;
  const isML = p.chartType === 'michel-levy';
  const hasAid = isML && !!p.aid && p.showCursor;
  const { padL, padT, plotW, plotH } = chartLayout(W, H, hasAid, footerHeight(p.footer), isML);
  const ov = p.layer === 'overlay';
  if (ov) beginOverlay(ctx, W, H);
  ctx.fillStyle = T.bg;
  ctx.fillRect(0, 0, W, H);

  // --- 1. colour field
  const { lut, enc } = p;
  rasterize(ctx, padL, padT, plotW, plotH, scale, (data, pw, ph) => {
    if (isML) {
      const row = new Uint8ClampedArray(pw * 4);
      for (let x = 0; x < pw; x++) {
        const c = lut.lin(((x + 0.5) / pw) * p.maxG);
        row[x * 4] = enc.enc8(c[0]);
        row[x * 4 + 1] = enc.enc8(c[1]);
        row[x * 4 + 2] = enc.enc8(c[2]);
        row[x * 4 + 3] = 255;
      }
      for (let y = 0; y < ph; y++) data.set(row, y * pw * 4);
    } else {
      for (let y = 0; y < ph; y++) {
        const d = (1 - (y + 0.5) / ph) * p.maxD;
        for (let x = 0; x < pw; x++) {
          const dn = ((x + 0.5) / pw) * p.maxDn;
          const c = lut.lin(1000 * d * dn);
          const k = (y * pw + x) * 4;
          data[k] = enc.enc8(c[0]);
          data[k + 1] = enc.enc8(c[1]);
          data[k + 2] = enc.enc8(c[2]);
          data[k + 3] = 255;
        }
      }
    }
  });

  const xOfG = (g: number) => padL + (g / p.maxG) * plotW;
  const xOfDn = (dn: number) => padL + (dn / p.maxDn) * plotW;
  const yOfD = (d: number) => padT + plotH - (d / p.maxD) * plotH;

  // --- 2. thickness axis
  ctx.lineWidth = 1;
  ctx.font = font(500, 11);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const dStep = niceStep(p.maxD / 10);
  for (let d = 0; d <= p.maxD + 1e-9; d += dStep) {
    const y = yOfD(d);
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + plotW, y);
    ctx.stroke();
    ctx.strokeStyle = T.faint;
    ctx.beginPath();
    ctx.moveTo(padL - 5, y);
    ctx.lineTo(padL, y);
    ctx.stroke();
    ctx.fillStyle = T.sub;
    ctx.fillText(`${d}`, padL - 8, y);
  }
  ctx.save();
  ctx.translate(20, padT + plotH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.font = font(600, 12);
  ctx.fillStyle = T.text;
  ctx.fillText('Sample thickness d (µm)', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.rect(padL, padT, plotW, plotH);
  ctx.clip();

  // --- 3. mineral overlays (drawn under the Δn lines)
  p.minerals.forEach((m) => {
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 3]);
    if (isML) {
      const far = p.maxD * 4;
      ctx.beginPath();
      ctx.moveTo(xOfG(0), yOfD(0));
      ctx.lineTo(xOfG(1000 * far * m.lo), yOfD(far));
      ctx.lineTo(xOfG(1000 * far * m.hi), yOfD(far));
      ctx.closePath();
      ctx.fill();
      [m.lo, m.hi].forEach((dn) => {
        ctx.beginPath();
        ctx.moveTo(xOfG(0), yOfD(0));
        ctx.lineTo(xOfG(1000 * far * dn), yOfD(far));
        ctx.stroke();
      });
    } else {
      const x0 = xOfDn(m.lo);
      const x1 = Math.max(xOfDn(m.hi), x0 + 2);
      ctx.fillRect(x0, padT, x1 - x0, plotH);
      ctx.strokeRect(x0, padT, x1 - x0, plotH);
    }
    ctx.setLineDash([]);
  });

  // --- 4. Δn lines (M-L) or order-boundary iso-retardation curves (R-S)
  if (isML && p.showIso) {
    ISO_BIREFRINGENCE_LINES.forEach((dn) => {
      const major = LABELLED_DN.has(dn);
      ctx.strokeStyle = major ? 'rgba(0,0,0,0.78)' : 'rgba(0,0,0,0.36)';
      ctx.lineWidth = major ? 1.1 : 0.6;
      ctx.beginPath();
      ctx.moveTo(xOfG(0), yOfD(0));
      ctx.lineTo(xOfG(1000 * p.maxD * dn), yOfD(p.maxD));
      ctx.stroke();
    });
  }
  if (!isML) {
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1;
    for (let k = 1; k <= 12; k++) {
      const G = k * ORDER_STEP_NM;
      const dnStart = G / (1000 * p.maxD);
      if (dnStart > p.maxDn) break;
      ctx.beginPath();
      for (let i = 0; i <= 200; i++) {
        const dn = dnStart + ((p.maxDn - dnStart) * i) / 200;
        const x = xOfDn(dn);
        const y = yOfD(G / (1000 * dn));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  // --- 5. 30 µm standard thin-section line
  if (p.show30 && p.maxD >= 30) {
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(padL, yOfD(30));
    ctx.lineTo(padL + plotW, yOfD(30));
    ctx.stroke();
    ctx.setLineDash([]);
    pill(ctx, '30 µm thin section', padL + 6, yOfD(30) - 11, 'left');
  }

  // mineral labels
  p.minerals.forEach((m, i) => {
    const mid = (m.lo + m.hi) / 2;
    if (isML) {
      let dLab = p.maxD * (0.9 - 0.07 * (i % 6));
      let x = xOfG(1000 * dLab * mid);
      if (x > padL + plotW - 40) {
        dLab = (p.maxG * 0.93) / (1000 * mid);
        x = xOfG(p.maxG * 0.93);
      }
      pill(ctx, m.name, x, yOfD(dLab), x > padL + plotW - 80 ? 'right' : 'center');
    } else {
      pill(ctx, m.name, xOfDn(mid), padT + 14 + 18 * (i % 6), 'center');
    }
  });
  ctx.restore();

  // --- 6. x axis
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  if (isML) {
    const major = p.maxG <= 1500 ? 250 : 500;
    for (let g = 0; g <= p.maxG; g += 100) {
      const x = xOfG(g);
      ctx.strokeStyle = g % major === 0 ? 'rgba(0,0,0,0.45)' : 'rgba(0,0,0,0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
      if (g % major === 0) {
        ctx.fillStyle = T.text;
        ctx.font = font(600, 11);
        ctx.fillText(`${g}`, x, padT + plotH + 6);
      }
    }
    // Δn labels along the top / right edge (Sørensen Fig. 3)
    if (p.showIso) {
      ctx.font = font(500, 10);
      let lastX = -1e9; // skip labels that would collide on narrow figures (the tick is still drawn)
      let lastY = -1e9;
      ISO_BIREFRINGENCE_LINES.forEach((dn) => {
        if (!LABELLED_DN.has(dn)) return;
        const gTop = 1000 * p.maxD * dn;
        ctx.fillStyle = T.sub;
        ctx.strokeStyle = T.faint;
        if (gTop <= p.maxG) {
          const x = xOfG(gTop);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          if (x - lastX >= ctx.measureText(String(dn)).width + 8) {
            ctx.fillText(String(dn), x, padT - 6);
            lastX = x;
          }
          ctx.beginPath();
          ctx.moveTo(x, padT - 4);
          ctx.lineTo(x, padT);
          ctx.stroke();
        } else {
          const y = yOfD(p.maxG / (1000 * dn));
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          if (y - lastY >= 11) {
            ctx.fillText(String(dn), padL + plotW + 7, y);
            lastY = y;
          }
          ctx.beginPath();
          ctx.moveTo(padL + plotW, y);
          ctx.lineTo(padL + plotW + 4, y);
          ctx.stroke();
        }
      });
    }
    ctx.fillStyle = T.text;
    ctx.font = titleFont(16);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('Calculated Michel-Lévy interference colour chart', padL + plotW / 2, 7, W - 16);
    ctx.font = font(500, 11);
    ctx.fillStyle = T.sub;
    ctx.fillText('Birefringence Δn = nγ − nα (diagonal lines)', padL + plotW / 2, 28);

    if (p.showOrders) {
      const oy = padT + plotH + 34;
      const maxOrder = Math.ceil(p.maxG / ORDER_STEP_NM);
      for (let ord = 1; ord <= maxOrder; ord++) {
        const g0 = (ord - 1) * ORDER_STEP_NM;
        const g1 = Math.min(p.maxG, ord * ORDER_STEP_NM);
        if (g1 > g0 + 60) {
          ctx.fillStyle = T.text;
          ctx.font = font(700, 13);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(getInterferenceOrder(g0 + 1).roman, xOfG((g0 + g1) / 2), oy);
        }
        const gb = ord * ORDER_STEP_NM;
        if (gb <= p.maxG) {
          const c = encodeColor(lut.lin(gb), enc);
          ctx.beginPath();
          ctx.arc(xOfG(gb), oy, 6, 0, Math.PI * 2);
          ctx.fillStyle = c.hex;
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = T.frame;
          ctx.stroke();
        }
      }
      ctx.fillStyle = T.sub;
      ctx.font = font(500, 11);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `Path difference Γ (nm); orders separated at multiples of ${ORDER_STEP_NM} nm (dots)`,
        Math.max(padL + plotW / 2, W / 2),
        oy + 19,
        W - 16
      );
    }
  } else {
    const step = niceStep(p.maxDn / 8 / 0.001) * 0.001;
    for (let dn = 0; dn <= p.maxDn + 1e-9; dn += step) {
      const x = xOfDn(dn);
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
      ctx.fillStyle = T.text;
      ctx.font = font(600, 11);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(dn.toFixed(3), x, padT + plotH + 6);
    }
    // order-boundary curve labels at the right edge
    ctx.font = font(500, 10);
    ctx.fillStyle = T.sub;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let k = 1; k <= 12; k++) {
      const d = (k * ORDER_STEP_NM) / (1000 * p.maxDn);
      if (d > p.maxD) break;
      ctx.fillText(`${k * ORDER_STEP_NM} nm`, padL + plotW + 6, yOfD(d));
    }
    ctx.fillStyle = T.text;
    ctx.font = titleFont(16);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('Raith–Sørensen chart: interference colour vs. birefringence and thickness', Math.max(padL + plotW / 2, W / 2), 7, W - 16);
    ctx.font = font(500, 11);
    ctx.fillStyle = T.sub;
    ctx.fillText(`Dashed curves: order boundaries Γ = k × ${ORDER_STEP_NM} nm`, padL + plotW / 2, 28);
    ctx.font = font(600, 12);
    ctx.fillStyle = T.text;
    ctx.fillText('Birefringence Δn = nγ − nα', padL + plotW / 2, padT + plotH + 26);
  }

  ctx.strokeStyle = T.frame;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(padL, padT, plotW, plotH);
  if (ov) endOverlay(ctx);

  // --- 7. cursor
  if (p.showCursor && p.layer !== 'base') {
    const g = Math.min(p.maxG, Math.max(0, p.selG));
    const d = Math.min(p.maxD, Math.max(0.1, p.selD));
    const dnSel = p.selG / (1000 * Math.max(0.1, p.selD));
    const sx = isML ? xOfG(g) : xOfDn(Math.min(p.maxDn, dnSel));
    const sy = yOfD(d);
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sx, padT);
    ctx.lineTo(sx, padT + plotH);
    ctx.moveTo(padL, sy);
    ctx.lineTo(padL + plotW, sy);
    ctx.stroke();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(sx, sy, 6, 0, Math.PI * 2);
    ctx.fillStyle = encodeColor(lut.lin(p.selG), enc).hex;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#000000';
    ctx.stroke();
  }

  // --- 8. compensator aid (Sørensen Fig. 3, bottom)
  if (hasAid && p.aid && p.layer !== 'base') {
    const ay = H - 30 - footerHeight(p.footer);
    const g = Math.min(p.maxG, Math.max(0, p.selG));
    const xs = p.aid.map((s) => g + s.delta).filter((v) => v >= 0 && v <= p.maxG);
    if (xs.length) {
      ctx.strokeStyle = T.faint;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(xOfG(Math.min(...xs)), ay);
      ctx.lineTo(xOfG(Math.max(...xs)), ay);
      ctx.stroke();
    }
    const crowded = (147 / p.maxG) * plotW < 38; // quarter-wave markers would overlap the observed one
    p.aid.forEach((s) => {
      const gt = g + s.delta;
      if (gt < 0 || gt > p.maxG) return;
      if (crowded && Math.abs(s.delta) === 147 && p.aid!.length > 3) return;
      const x = xOfG(gt);
      const isObs = s.delta === 0;
      ctx.fillStyle = isObs ? T.text : T.addCol;
      ctx.beginPath();
      ctx.moveTo(x, padT + plotH + 1);
      ctx.lineTo(x - 4, padT + plotH + 7);
      ctx.lineTo(x + 4, padT + plotH + 7);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.setLineDash([2, 3]);
      ctx.strokeStyle = isObs ? T.text : T.addCol;
      ctx.beginPath();
      ctx.moveTo(x, padT + plotH + (p.showOrders ? 64 : 22));
      ctx.lineTo(x, ay - 8);
      ctx.stroke();
      ctx.restore();
      ctx.beginPath();
      ctx.arc(x, ay, isObs ? 7.5 : 6, 0, Math.PI * 2);
      ctx.fillStyle = s.hex;
      ctx.fill();
      ctx.lineWidth = isObs ? 2.2 : 1.4;
      ctx.strokeStyle = T.frame;
      ctx.stroke();
      ctx.fillStyle = isObs ? T.text : T.sub;
      ctx.font = font(isObs ? 700 : 500, 10);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(s.label, x, ay + 10);
    });
  }
  if (!ov) drawFooter(ctx, W, H, p.footer, T);
}

// ============================================================================
// 12. LINEAR vs ENCODED RGB CURVES (Sørensen 2013 Fig. 2)
// ============================================================================
export function drawRgbCurves(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  _scale: number,
  p: { lut: ColorLUT; enc: Encoder; maxG: number; selG: number; theme: FigTheme; encLabel: string }
) {
  const T = p.theme;
  ctx.fillStyle = T.bg;
  ctx.fillRect(0, 0, W, H);
  const padL = 52;
  const padR = 24;
  const padT = 26;
  const padB = 30;
  const gap = 34;
  const plotW = W - padL - padR;
  const panelH = (H - padT - padB - gap) / 2;
  const cols = ['#ef4444', '#22c55e', '#3b82f6'];

  const panel = (top: number, title: string, linear: boolean, yMin: number, yMax: number) => {
    ctx.fillStyle = T.panel;
    ctx.fillRect(padL, top, plotW, panelH);
    const yOf = (v: number) => top + panelH - ((v - yMin) / (yMax - yMin)) * panelH;
    ctx.strokeStyle = T.grid;
    ctx.lineWidth = 1;
    [0, 1].forEach((v) => {
      ctx.beginPath();
      ctx.moveTo(padL, yOf(v));
      ctx.lineTo(padL + plotW, yOf(v));
      ctx.stroke();
    });
    ctx.fillStyle = T.faint;
    ctx.font = font(500, 10);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    (linear ? [-0.5, 0, 0.5, 1, 1.5] : [0, 0.5, 1]).forEach((t) => {
      if (t >= yMin && t <= yMax) ctx.fillText(t.toFixed(1), padL - 6, yOf(t));
    });
    ctx.save();
    ctx.beginPath();
    ctx.rect(padL, top, plotW, panelH);
    ctx.clip();
    for (let ch = 0; ch < 3; ch++) {
      ctx.strokeStyle = cols[ch];
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let x = 0; x <= plotW; x += 1) {
        const v0 = p.lut.lin((x / plotW) * p.maxG)[ch];
        const v = linear ? v0 : p.enc.enc01(v0);
        if (x === 0) ctx.moveTo(padL + x, yOf(v));
        else ctx.lineTo(padL + x, yOf(v));
      }
      ctx.stroke();
    }
    const sx = padL + (Math.min(p.maxG, p.selG) / p.maxG) * plotW;
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = T.text;
    ctx.beginPath();
    ctx.moveTo(sx, top);
    ctx.lineTo(sx, top + panelH);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = T.text;
    ctx.font = font(600, 11);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(title, padL + plotW / 2, top - 4);
    ctx.strokeStyle = T.faint;
    ctx.strokeRect(padL, top, plotW, panelH);
  };
  panel(padT, 'Linear RGB before clipping (cf. Sørensen 2013, Fig. 2 top)', true, -0.6, 1.8);
  panel(padT + panelH + gap, `Display RGB after clipping to [0, 1] and ${p.encLabel}`, false, 0, 1.05);
  ctx.fillStyle = T.sub;
  ctx.font = font(500, 10);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const st = p.maxG <= 1500 ? 250 : 500;
  for (let g = 0; g <= p.maxG; g += st) ctx.fillText(`${g} nm`, padL + (g / p.maxG) * plotW, padT + 2 * panelH + gap + 5);
}
