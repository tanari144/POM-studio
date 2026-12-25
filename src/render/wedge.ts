import { ColorLUT, Encoder } from '../engine/encode';
import { SpectralBasis } from '../engine/spectral';
import { SpheruliteParams } from '../spherulite/model';
import { FigTheme, rasterize } from './canvas';
import { renderSpheruliteDisk } from './spherulite';

// ============================================================================
// 15b. WEDGE STRIP AND SPHERULITE THUMBNAILS (interface elements drawn by the same engine)
// ============================================================================
/** A crystal wedge between crossed polars: interference colour from Γ = 0 to maxG, left to right. */
export function drawWedge(ctx: CanvasRenderingContext2D, W: number, H: number, scale: number, p: { lut: ColorLUT; enc: Encoder; maxG: number }) {
  rasterize(ctx, 0, 0, W, H, scale, (data, pw, ph) => {
    const row = new Uint8ClampedArray(pw * 4);
    for (let x = 0; x < pw; x++) {
      const c = p.lut.lin(((x + 0.5) / pw) * p.maxG);
      row[x * 4] = p.enc.enc8(c[0]);
      row[x * 4 + 1] = p.enc.enc8(c[1]);
      row[x * 4 + 2] = p.enc.enc8(c[2]);
      row[x * 4 + 3] = 255;
    }
    for (let y = 0; y < ph; y++) data.set(row, y * pw * 4);
  });
}

/** Small preview of a spherulite preset (same exact optics as the main view). */
export function drawSphThumb(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  scale: number,
  p: { basis: SpectralBasis; enc: Encoder; sph: SpheruliteParams; plateNm: number; plateSign: 1 | -1; theme: FigTheme }
) {
  ctx.clearRect(0, 0, W, H);
  const rad = Math.min(W, H) / 2 / 1.12 - 1;
  renderSpheruliteDisk(ctx, scale, W / 2, H / 2, rad, p.plateNm, p.plateSign, {
    basis: p.basis,
    enc: p.enc,
    sph: p.sph,
    plateNm: p.plateNm,
    plateSign: p.plateSign,
    triplet: false,
    probeR: 0,
    probeAz: 0,
    theme: p.theme,
    footer: null,
    annotate: false
  });
}
