import { CIE_XBAR, CIE_YBAR, CIE_ZBAR, D65_SPD, WL_START, WL_STEP } from './cie';
import { bradfordAdaptation, D65_WHITE, Mat3, MATRIX_ADOBE_RGB, MATRIX_SRGB, mulMM, mulMV, Vec3 } from './colorspace';

// ============================================================================
// 3. ENGINE SETTINGS & SPECTRAL BASIS
// ============================================================================
export type IlluminantId = 'E' | 'D65' | 'A' | 'HAL3200' | 'BB';

export const ILLUMINANTS: { id: IlluminantId; label: string; note: string }[] = [
  { id: 'E', label: 'Equal-energy (E)', note: 'Sørensen (2013): no lamp spectrum' },
  { id: 'HAL3200', label: 'Halogen lamp, 3200 K', note: 'Typical microscope lamp, no filter' },
  { id: 'D65', label: 'Daylight D65', note: 'Halogen + daylight (blue) filter / LED' },
  { id: 'A', label: 'CIE Illuminant A (2856 K)', note: 'Tungsten reference' },
  { id: 'BB', label: 'Blackbody, custom CCT', note: 'Set colour temperature' }
];

export interface EngineSettings {
  illuminant: IlluminantId;
  cct: number; // K, only for 'BB'
  adapt: boolean; // Bradford adaptation of the illuminant white to D65 (eye / camera white balance)
  colorSpace: 'adobe' | 'srgb';
  transfer: 'power' | 'srgb';
  gamma: number; // exponent for 'power' transfer (Sørensen: 0.5 via imadjust)
  exposure: number; // k: Y of the empty field under parallel polars
  phiDeg: number; // angle polariser–analyser (90 = crossed)
  tauDeg: number; // angle polariser – sample privileged direction (45 = diagonal)
  dispersion: number; // D: Δn(λ) = Δn(589.3 nm)·[1 + D((589.3/λ)² − 1)]
}

export const SORENSEN_DEFAULTS: EngineSettings = {
  illuminant: 'E',
  cct: 3200,
  adapt: false,
  colorSpace: 'adobe',
  transfer: 'power',
  gamma: 0.5,
  exposure: 1.0,
  phiDeg: 90,
  tauDeg: 45,
  dispersion: 0
};

export const LAMBDA_REF = 589.3; // Na-D line: reference wavelength for quoted Δn and Γ

export function planck(lambdaNm: number, T: number): number {
  const c2 = 1.4388e7; // nm·K
  return Math.pow(lambdaNm, -5) / (Math.exp(c2 / (lambdaNm * T)) - 1);
}

export interface SpectralBasis {
  n: number;
  lambda: Float64Array;
  wx: Float64Array; // illuminant × x̄, normalised so that Σ wy = 1
  wy: Float64Array;
  wz: Float64Array;
  disp: Float64Array; // relative dispersion factor f(λ) of sample Δn
  M: Mat3; // XYZ → linear RGB including optional adaptation and exposure
  white: Vec3; // XYZ of the illuminant (Y = 1)
  key: string;
}

export function buildSpectralBasis(s: EngineSettings): SpectralBasis {
  const n = CIE_XBAR.length;
  const lambda = new Float64Array(n);
  const wx = new Float64Array(n);
  const wy = new Float64Array(n);
  const wz = new Float64Array(n);
  const disp = new Float64Array(n);
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    const lam = WL_START + i * WL_STEP;
    lambda[i] = lam;
    let S = 1;
    if (s.illuminant === 'D65') S = D65_SPD[i];
    else if (s.illuminant === 'A') S = planck(lam, 2856);
    else if (s.illuminant === 'HAL3200') S = planck(lam, 3200);
    else if (s.illuminant === 'BB') S = planck(lam, Math.max(1500, s.cct));
    wx[i] = S * CIE_XBAR[i];
    wy[i] = S * CIE_YBAR[i];
    wz[i] = S * CIE_ZBAR[i];
    sumY += wy[i];
    disp[i] = 1 + s.dispersion * ((LAMBDA_REF / lam) ** 2 - 1);
  }
  let Xw = 0;
  let Zw = 0;
  for (let i = 0; i < n; i++) {
    wx[i] /= sumY;
    wy[i] /= sumY;
    wz[i] /= sumY;
    Xw += wx[i];
    Zw += wz[i];
  }
  const white: Vec3 = [Xw, 1, Zw];
  const rgbM = s.colorSpace === 'adobe' ? MATRIX_ADOBE_RGB : MATRIX_SRGB;
  let M = s.adapt ? mulMM(rgbM, bradfordAdaptation(white, D65_WHITE)) : rgbM;
  M = M.map((row) => row.map((v) => v * s.exposure)) as Mat3;
  const key = [s.illuminant, s.cct, s.adapt, s.colorSpace, s.exposure, s.dispersion].join('|');
  return { n, lambda, wx, wy, wz, disp, M, white, key };
}

/** Integrates a spectral transmission T(λ_i) into linear RGB (unclipped). */
export function spectralToLinRGB(basis: SpectralBasis, T: (i: number, lam: number) => number): Vec3 {
  let X = 0;
  let Y = 0;
  let Z = 0;
  for (let i = 0; i < basis.n; i++) {
    const t = T(i, basis.lambda[i]);
    X += t * basis.wx[i];
    Y += t * basis.wy[i];
    Z += t * basis.wz[i];
  }
  return mulMV(basis.M, [X, Y, Z]);
}

// ============================================================================
// 4. TRANSMISSION EQUATIONS
// ============================================================================

/**
 * Bloss (1999) / Sørensen (2013) Eq. (1), single retarder between polars:
 *   L = cos²φ − sin 2(τ − φ) · sin 2τ · sin²(π Γ / λ)
 * φ = 90°, τ = 45° gives Eq. (2): L = sin²(π Γ / λ).
 * Γ(λ) = Γ_ref · f(λ) includes optional dispersion of birefringence.
 */
export function singleRetarderT(gammaRef: number, lam: number, f: number, phiDeg: number, tauDeg: number): number {
  const phi = (phiDeg * Math.PI) / 180;
  const tau = (tauDeg * Math.PI) / 180;
  const c = Math.cos(phi);
  const s = Math.sin((Math.PI * gammaRef * f) / lam);
  const L = c * c - Math.sin(2 * (tau - phi)) * Math.sin(2 * tau) * s * s;
  return L < 0 ? 0 : L > 1 ? 1 : L;
}

/**
 * Crossed polars, sample (signed Γs, slow axis at α) followed by a plate (Γp, slow axis at 45°).
 * Exact Jones result, with θ1 = πΓs/λ, θ2 = πΓp/λ, u = sin 2α:
 *   T(u) = (cosθ1 sinθ2 + u sinθ1 cosθ2)² + sin²θ1 sin²θ2 (1 − u²)
 * T is quadratic in u, so T(u) = (1−u²)T(0) + ½u(u+1)T(+1) + ½u(u−1)T(−1) exactly, with
 *   T(0) = sin²θ2,  T(+1) = sin²(θ1+θ2) (addition),  T(−1) = sin²(θ2−θ1) (subtraction).
 */
export function compensatedLinRGB(basis: SpectralBasis, gammaSampleSigned: number, gammaPlate: number, u: -1 | 0 | 1): Vec3 {
  return spectralToLinRGB(basis, (i, lam) => {
    const g = u === 0 ? gammaPlate : gammaPlate + u * gammaSampleSigned * basis.disp[i];
    const s = Math.sin((Math.PI * g) / lam);
    return s * s;
  });
}
