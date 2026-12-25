import { D65_WHITE, MATRIX_SRGB_TO_XYZ, mulMV, Vec3 } from './colorspace';

// ============================================================================
// 7. CIELAB + CIEDE2000 (for the colour → retardation matcher)
// ============================================================================
export const srgbDecode = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
export function srgb8ToLab(rgb: Vec3): Vec3 {
  const lin: Vec3 = [srgbDecode(rgb[0] / 255), srgbDecode(rgb[1] / 255), srgbDecode(rgb[2] / 255)];
  const [X, Y, Z] = mulMV(MATRIX_SRGB_TO_XYZ, lin);
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const fx = f(X / D65_WHITE[0]);
  const fy = f(Y / D65_WHITE[1]);
  const fz = f(Z / D65_WHITE[2]);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function deltaE2000(a: Vec3, b: Vec3, kL = 1): number {
  const [L1, a1, b1] = a;
  const [L2, a2, b2] = b;
  const rad = Math.PI / 180;
  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const Cm = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)));
  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);
  const hp = (x: number, y: number) => {
    if (x === 0 && y === 0) return 0;
    const h = Math.atan2(y, x) / rad;
    return h < 0 ? h + 360 : h;
  };
  const h1p = hp(a1p, b1);
  const h2p = hp(a2p, b2);
  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    dhp = h2p - h1p;
    if (dhp > 180) dhp -= 360;
    else if (dhp < -180) dhp += 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * rad);
  const Lpm = (L1 + L2) / 2;
  const Cpm = (C1p + C2p) / 2;
  let hpm = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) > 180) hpm = h1p + h2p < 360 ? (h1p + h2p + 360) / 2 : (h1p + h2p - 360) / 2;
    else hpm = (h1p + h2p) / 2;
  }
  const T =
    1 -
    0.17 * Math.cos((hpm - 30) * rad) +
    0.24 * Math.cos(2 * hpm * rad) +
    0.32 * Math.cos((3 * hpm + 6) * rad) -
    0.2 * Math.cos((4 * hpm - 63) * rad);
  const dTheta = 30 * Math.exp(-(((hpm - 275) / 25) ** 2));
  const Rc = 2 * Math.sqrt(Cpm ** 7 / (Cpm ** 7 + 25 ** 7));
  const Sl = 1 + (0.015 * (Lpm - 50) ** 2) / Math.sqrt(20 + (Lpm - 50) ** 2);
  const Sc = 1 + 0.045 * Cpm;
  const Sh = 1 + 0.015 * Cpm * T;
  const Rt = -Math.sin(2 * dTheta * rad) * Rc;
  const l = dLp / (kL * Sl);
  const c = dCp / Sc;
  const h = dHp / Sh;
  return Math.sqrt(l * l + c * c + h * h + Rt * c * h);
}

export interface MatchCandidate {
  gamma: number;
  dE: number;
  dEA: number;
  dEB: number | null;
}

/**
 * Ranks retardations whose displayed colour best matches one observation (A, no plate)
 * and optionally a second observation (B, same spot with a plate in addition position).
 * Colours are compared in CIELAB (ΔE2000) assuming sRGB-encoded inputs.
 */
export function matchRetardation(
  dispColorAt: (g: number) => Vec3,
  obsA: Vec3,
  obsB: Vec3 | null,
  plateNm: number,
  maxNm: number,
  kL: number
): { candidates: MatchCandidate[]; curve: Float32Array } {
  const labA = srgb8ToLab(obsA);
  const labB = obsB ? srgb8ToLab(obsB) : null;
  const n = Math.floor(maxNm) + 1;
  const curve = new Float32Array(n);
  const dA = new Float32Array(n);
  const dB = new Float32Array(n);
  for (let g = 0; g < n; g++) {
    const ea = deltaE2000(labA, srgb8ToLab(dispColorAt(g)), kL);
    dA[g] = ea;
    if (labB) {
      const eb = deltaE2000(labB, srgb8ToLab(dispColorAt(g + plateNm)), kL);
      dB[g] = eb;
      curve[g] = Math.sqrt((ea * ea + eb * eb) / 2);
    } else curve[g] = ea;
  }
  const W = 40; // local-minimum half window (nm)
  const cands: MatchCandidate[] = [];
  for (let g = 0; g < n; g++) {
    let isMin = true;
    for (let k = Math.max(0, g - W); k <= Math.min(n - 1, g + W); k++) {
      if (curve[k] < curve[g] || (curve[k] === curve[g] && k < g)) {
        isMin = false;
        break;
      }
    }
    if (isMin) cands.push({ gamma: g, dE: curve[g], dEA: dA[g], dEB: labB ? dB[g] : null });
  }
  cands.sort((p, q) => p.dE - q.dE);
  // keep plausible matches only (ΔE00 < 25), but always report the best one
  const good = cands.filter((c, i) => i === 0 || c.dE < 25);
  return { candidates: good.slice(0, 6), curve };
}
