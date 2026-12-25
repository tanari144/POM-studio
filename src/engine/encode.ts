import { Vec3 } from './colorspace';
import { singleRetarderT, SpectralBasis, spectralToLinRGB } from './spectral';

// ============================================================================
// 5. ENCODING (clip + transfer) AND LOOK-UP TABLES
// ============================================================================
export interface Encoder {
  table: Uint8Array; // 4096-entry table for v in [0,1]
  enc8: (v: number) => number;
  enc01: (v: number) => number;
  key: string;
}

export function buildEncoder(transfer: 'power' | 'srgb', gamma: number): Encoder {
  const N = 4096;
  const table = new Uint8Array(N + 1);
  const f = (v: number) =>
    transfer === 'srgb' ? (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055) : Math.pow(v, gamma);
  for (let i = 0; i <= N; i++) table[i] = Math.round(f(i / N) * 255);
  // Clipping to [0,1] before the transfer curve follows Sørensen (2013) Sect. 2(2):
  // it keeps first-order white white instead of grey.
  const enc8 = (v: number) => (v <= 0 ? 0 : v >= 1 ? 255 : table[(v * N + 0.5) | 0]);
  const enc01 = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : f(v));
  return { table, enc8, enc01, key: `${transfer}|${gamma}` };
}

export const toHex = (r: number, g: number, b: number) =>
  '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();

export interface ColorLUT {
  size: number;
  r: Float32Array; // linear, unclipped
  g: Float32Array;
  b: Float32Array;
  phiDeg: number;
  tauDeg: number;
  lin: (gammaNm: number) => Vec3;
}

/** Interference colour vs nominal Γ (1 nm steps), single retarder at (φ, τ). */
export function buildLUT(basis: SpectralBasis, phiDeg: number, tauDeg: number, maxNm: number): ColorLUT {
  const size = Math.ceil(maxNm) + 2;
  const r = new Float32Array(size);
  const g = new Float32Array(size);
  const b = new Float32Array(size);
  for (let G = 0; G < size; G++) {
    const c = spectralToLinRGB(basis, (i, lam) => singleRetarderT(G, lam, basis.disp[i], phiDeg, tauDeg));
    r[G] = c[0];
    g[G] = c[1];
    b[G] = c[2];
  }
  const lin = (gammaNm: number): Vec3 => {
    const x = Math.min(size - 1.001, Math.abs(gammaNm));
    const i = Math.floor(x);
    const t = x - i;
    return [r[i] + (r[i + 1] - r[i]) * t, g[i] + (g[i + 1] - g[i]) * t, b[i] + (b[i + 1] - b[i]) * t];
  };
  return { size, r, g, b, phiDeg, tauDeg, lin };
}

export interface DisplayColor {
  lin: Vec3;
  rgb: Vec3; // 0–255
  hex: string;
}

export function encodeColor(lin: Vec3, enc: Encoder): DisplayColor {
  const rgb: Vec3 = [enc.enc8(lin[0]), enc.enc8(lin[1]), enc.enc8(lin[2])];
  return { lin, rgb, hex: toHex(rgb[0], rgb[1], rgb[2]) };
}
