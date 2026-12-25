import { Vec3 } from '../engine/colorspace';
import { MatchCandidate } from '../engine/matcher';
import { FigTheme, font, rasterize } from './canvas';

// ============================================================================
// 15. MATCHER ΔE CURVE
// ============================================================================
export function drawMatchCurve(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  scale: number,
  p: { curve: Float32Array | null; candidates: MatchCandidate[]; colorAt: (g: number) => Vec3; maxG: number; theme: FigTheme }
) {
  const T = p.theme;
  ctx.fillStyle = T.bg;
  ctx.fillRect(0, 0, W, H);
  const padL = 44;
  const padR = 12;
  const padT = 12;
  const stripH = 14;
  const plotH = H - padT - stripH - 30;
  const plotW = W - padL - padR;
  const yMax = 40;
  const xOf = (g: number) => padL + (g / p.maxG) * plotW;
  const yOf = (v: number) => padT + plotH - (Math.min(yMax, v) / yMax) * plotH;
  ctx.fillStyle = T.panel;
  ctx.fillRect(padL, padT, plotW, plotH);
  ctx.font = font(500, 10);
  ctx.fillStyle = T.faint;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  [0, 10, 20, 30, 40].forEach((v) => {
    ctx.fillText(`${v}`, padL - 6, yOf(v));
    ctx.strokeStyle = T.grid;
    ctx.beginPath();
    ctx.moveTo(padL, yOf(v));
    ctx.lineTo(padL + plotW, yOf(v));
    ctx.stroke();
  });
  ctx.save();
  ctx.translate(12, padT + plotH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.fillText('ΔE₀₀', 0, 0);
  ctx.restore();
  if (p.curve) {
    const c = p.curve;
    ctx.strokeStyle = T.text;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let x = 0; x <= plotW; x++) {
      const g = Math.min(c.length - 1, Math.round((x / plotW) * p.maxG));
      if (x === 0) ctx.moveTo(padL + x, yOf(c[g]));
      else ctx.lineTo(padL + x, yOf(c[g]));
    }
    ctx.stroke();
    p.candidates.forEach((cd, i) => {
      const x = xOf(cd.gamma);
      ctx.beginPath();
      ctx.arc(x, yOf(cd.dE), 4.5, 0, Math.PI * 2);
      ctx.fillStyle = i === 0 ? T.addCol : T.faint;
      ctx.fill();
      ctx.fillStyle = T.text;
      ctx.font = font(700, 10);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`${i + 1}`, x, yOf(cd.dE) - 6);
    });
  }
  ctx.strokeStyle = T.faint;
  ctx.strokeRect(padL, padT, plotW, plotH);
  rasterize(ctx, padL, padT + plotH + 3, plotW, stripH, scale, (data, pw, ph) => {
    const row = new Uint8ClampedArray(pw * 4);
    for (let x = 0; x < pw; x++) {
      const c = p.colorAt(((x + 0.5) / pw) * p.maxG);
      row.set([c[0], c[1], c[2], 255], x * 4);
    }
    for (let y = 0; y < ph; y++) data.set(row, y * pw * 4);
  });
  ctx.fillStyle = T.sub;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const st = p.maxG <= 1500 ? 250 : 500;
  for (let g = 0; g <= p.maxG; g += st) ctx.fillText(`${g}`, xOf(g), padT + plotH + stripH + 6);
}
