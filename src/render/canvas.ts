import { Vec3 } from '../engine/colorspace';

// ============================================================================
// 10. FIGURE THEMES & CANVAS HELPERS
//     Neutral (unhued) greys are used around colour fields: a tinted surround shifts
//     perceived interference colours by simultaneous contrast.
// ============================================================================
export interface FigTheme {
  name: 'dark' | 'light';
  bg: string;
  bgRGB: Vec3;
  panel: string;
  text: string;
  sub: string;
  faint: string;
  frame: string;
  grid: string;
  addCol: string;
  subCol: string;
}
export const THEMES: Record<'dark' | 'light', FigTheme> = {
  dark: {
    name: 'dark',
    bg: '#141414',
    bgRGB: [20, 20, 20],
    panel: '#1e1e1e',
    text: '#f2f2f2',
    sub: '#cfcfcf',
    faint: '#9b9b9b',
    frame: '#d6d6d6',
    grid: 'rgba(255,255,255,0.10)',
    addCol: '#5cc8ff',
    subCol: '#ffc35c'
  },
  light: {
    name: 'light',
    bg: '#ffffff',
    bgRGB: [255, 255, 255],
    panel: '#f4f4f4',
    text: '#111111',
    sub: '#333333',
    faint: '#666666',
    frame: '#222222',
    grid: 'rgba(0,0,0,0.10)',
    addCol: '#0b6fae',
    subCol: '#a86400'
  }
};
export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
export const font = (w: number, s: number) => `${w} ${s}px ${FONT}`;
// Figure titles use the display face: a "modern" serif of the kind used for 19th-century scientific plates
export const SERIF = '"Old Standard TT", "Century Schoolbook", Georgia, "Times New Roman", serif';
export const titleFont = (s: number) => `700 ${s}px ${SERIF}`;

// Figures can be drawn in two layers so that dragging a cursor or probe repaints only a light overlay:
// 'base' = everything except the cursor/probe; 'overlay' = only the cursor/probe on a transparent canvas.
export type Layer = 'base' | 'overlay';
let SKIP_RASTER = false; // set while an overlay pass reuses a figure's geometry code without painting it
export function beginOverlay(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 0, 0);
  ctx.clip(); // empty clip: the base drawing code below runs for its geometry only
  SKIP_RASTER = true;
}
export function endOverlay(ctx: CanvasRenderingContext2D) {
  ctx.restore();
  SKIP_RASTER = false;
}

/** Writes a pixel raster into the logical rectangle (x, y, w, h) at the canvas' physical resolution. */
export function rasterize(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  scale: number,
  fill: (data: Uint8ClampedArray, pw: number, ph: number) => void
) {
  if (SKIP_RASTER) return;
  const px = Math.round(x * scale);
  const py = Math.round(y * scale);
  const pw = Math.max(1, Math.round((x + w) * scale) - px);
  const ph = Math.max(1, Math.round((y + h) * scale) - py);
  const img = ctx.createImageData(pw, ph);
  fill(img.data, pw, ph);
  ctx.putImageData(img, px, py);
}

/** Like rasterize, but composites through an offscreen canvas so transparent pixels keep what is underneath. */
export function rasterizeAlpha(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  scale: number,
  fill: (data: Uint8ClampedArray, pw: number, ph: number) => void
) {
  const px = Math.round(x * scale);
  const py = Math.round(y * scale);
  const pw = Math.max(1, Math.round((x + w) * scale) - px);
  const ph = Math.max(1, Math.round((y + h) * scale) - py);
  const off = document.createElement('canvas');
  off.width = pw;
  off.height = ph;
  const octx = off.getContext('2d') as CanvasRenderingContext2D;
  const img = octx.createImageData(pw, ph);
  fill(img.data, pw, ph);
  octx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(off, px, py);
  ctx.restore();
}

export function pill(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, align: 'left' | 'center' | 'right' = 'center') {
  ctx.font = font(600, 10);
  const w = ctx.measureText(text).width + 10;
  const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  ctx.fillStyle = 'rgba(20,20,20,0.82)';
  ctx.beginPath();
  if ((ctx as any).roundRect) (ctx as any).roundRect(x0, y - 8, w, 16, 4);
  else ctx.rect(x0, y - 8, w, 16);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x0 + 5, y + 0.5);
}

/** Figure footer: engine settings (reproducibility) and author credit / licence. */
export interface FigFooter {
  settings: string | null;
  credit: string | null;
}
export const footerHeight = (f: FigFooter | null) => (!f ? 0 : f.settings && f.credit ? 26 : f.settings || f.credit ? 14 : 0);

export function drawFooter(ctx: CanvasRenderingContext2D, W: number, H: number, f: FigFooter | null, theme: FigTheme) {
  if (!f) return;
  ctx.font = font(400, 9.5);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  let y = H - 5;
  if (f.credit) {
    ctx.fillStyle = theme.sub;
    ctx.fillText(f.credit, 10, y, W - 20);
    y -= 12;
  }
  if (f.settings) {
    ctx.fillStyle = theme.faint;
    ctx.fillText(f.settings, 10, y, W - 20);
  }
}

export function niceStep(target: number) {
  const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
  return steps.find((s) => s >= target) || 1000;
}
