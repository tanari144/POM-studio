/**
 * First-Principles Michel-Lévy & Banded Spherulite POM Studio — v2.2.0
 * Designed, developed and maintained by Shyam Sundar Pratap Tanari.
 *
 * SPDX-License-Identifier: CC0-1.0
 * To the extent possible under law, Shyam Sundar Pratap Tanari has waived all copyright and related or
 * neighbouring rights to this tool: its source code, documentation, and every chart, image,
 * table and script it generates. https://creativecommons.org/publicdomain/zero/1.0/
 * Anyone may use, copy, modify and publish it for any purpose without asking permission.
 * Citation is not legally required but is appreciated (see citationText() below).
 *
 * Interference colours are computed, not painted:
 *   spectral transmission (Bloss 1999; Sørensen 2013 Eq. 1–2)
 *   × illuminant SPD × CIE 1931 2° colour-matching functions  →  CIE XYZ
 *   → (optional Bradford white balance) → RGB matrix (Eq. 5–6) → clip [0,1] → transfer curve.
 * The colour method follows Sørensen (2013); no text or figures from that paper are reproduced.
 *
 * The banded-spherulite module uses the exact crossed-polar transmission of two
 * linear retarders (sample + compensator at 45°), which is quadratic in u = ±sin 2θ
 * at every wavelength, so three spectral evaluations per radius give the full 2-D image.
 *
 * The single-crystal module (v2.2) solves the indicatrix section exactly for every direction of light:
 * orthoscopic extinction and sign of elongation on a rotating stage, and conoscopic interference
 * figures (uniaxial and biaxial; optic-axis, bisectrix and flash figures) with compensator plates.
 *
 * Third-party libraries used at run time keep their own (permissive) licences and are not
 * covered by the CC0 dedication: React or Preact (MIT) and lucide-react icons (ISC).
 * The interface needs no CSS framework: its stylesheet is part of this file.
 */
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { ChevronDown, Sun, Moon, Download, Table, Crosshair, Upload, X, Copy, Check, RotateCcw, AlertTriangle, Play, Pause } from 'lucide-react';

export const APP_META = {
  title: 'First-Principles Michel-Lévy & Banded Spherulite POM Studio',
  shortTitle: 'Michel-Lévy & Spherulite POM Studio',
  version: '2.2.0',
  year: 2026,
  author: 'Shyam Sundar Pratap Tanari',
  authorCitation: 'Tanari, S. S. P.',
  role: 'Designed, developed and maintained by Shyam Sundar Pratap Tanari',
  affiliation: '', // optional, e.g. 'Department of …, University of …'
  contact: '', // optional e-mail or ORCID iD
  url: 'https://tanari144.github.io/POM-studio/', // public URL of the hosted tool
  doi: '', // e.g. a Zenodo DOI for this version
  license: 'CC0 1.0 (public domain dedication)',
  licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
  licenseNote:
    'No rights reserved. You may use, copy, modify and publish this tool and everything it generates — charts, images, tables and scripts — for any purpose, including commercial use, without asking permission. Citation is appreciated but not required.'
};

export const citationText = () =>
  `${APP_META.authorCitation} (${APP_META.year}). ${APP_META.title} (Version ${APP_META.version}) [Software]` +
  (APP_META.url ? `. ${APP_META.url}` : '') +
  (APP_META.doi ? `. https://doi.org/${APP_META.doi}` : '') +
  '.';

/** One-line credit used on exported figures, data files and scripts. */
export const creditLine = () =>
  `${APP_META.shortTitle} v${APP_META.version}, by ${APP_META.author}; ${APP_META.license}`;

// ============================================================================
// 1. COLORIMETRIC DATA (public CIE standard data, 360–830 nm, 5 nm steps)
//    CIE 1931 2° standard observer colour-matching functions (CVRL / CIE 015:2018)
//    and CIE standard illuminant D65 relative spectral power distribution.
//    Range 360–830 nm matches Sørensen (2013) Eq. (3).
// ============================================================================
export const WL_START = 360;
export const WL_STEP = 5;
export const CIE_XBAR: number[] = [
  0.0001299, 0.0002321, 0.0004149, 0.0007416, 0.001368, 0.002236, 0.004243, 0.00765, 0.01431, 0.02319,
  0.04351, 0.07763, 0.13438, 0.21477, 0.2839, 0.3285, 0.34828, 0.34806, 0.3362, 0.3187,
  0.2908, 0.2511, 0.19536, 0.1421, 0.09564, 0.05795001, 0.03201, 0.0147, 0.0049, 0.0024,
  0.0093, 0.0291, 0.06327, 0.1096, 0.1655, 0.2257499, 0.2904, 0.3597, 0.4334499, 0.5120501,
  0.5945, 0.6784, 0.7621, 0.8425, 0.9163, 0.9786, 1.0263, 1.0567, 1.0622, 1.0456,
  1.0026, 0.9384, 0.8544499, 0.7514, 0.6424, 0.5419, 0.4479, 0.3608, 0.2835, 0.2187,
  0.1649, 0.1212, 0.0874, 0.0636, 0.04677, 0.0329, 0.0227, 0.01584, 0.01135916, 0.008110916,
  0.005790346, 0.004109457, 0.002899327, 0.00204919, 0.001439971, 0.0009999493, 0.0006900786, 0.0004760213, 0.0003323011, 0.0002348261,
  0.0001661505, 0.000117413, 8.307527e-05, 5.870652e-05, 4.150994e-05, 2.935326e-05, 2.067383e-05, 1.455977e-05, 1.025398e-05, 7.221456e-06,
  5.085868e-06, 3.581652e-06, 2.522525e-06, 1.776509e-06, 1.251141e-06
];
export const CIE_YBAR: number[] = [
  3.917e-06, 6.965e-06, 1.239e-05, 2.202e-05, 3.9e-05, 6.4e-05, 0.00012, 0.000217, 0.000396, 0.00064,
  0.00121, 0.00218, 0.004, 0.0073, 0.0116, 0.01684, 0.023, 0.0298, 0.038, 0.048,
  0.06, 0.0739, 0.09098, 0.1126, 0.13902, 0.1693, 0.20802, 0.2586, 0.323, 0.4073,
  0.503, 0.6082, 0.71, 0.7932, 0.862, 0.9148501, 0.954, 0.9803, 0.9949501, 1,
  0.995, 0.9786, 0.952, 0.9154, 0.87, 0.8163, 0.757, 0.6949, 0.631, 0.5668,
  0.503, 0.4412, 0.381, 0.321, 0.265, 0.217, 0.175, 0.1382, 0.107, 0.0816,
  0.061, 0.04458, 0.032, 0.0232, 0.017, 0.01192, 0.00821, 0.005723, 0.004102, 0.002929,
  0.002091, 0.001484, 0.001047, 0.00074, 0.00052, 0.0003611, 0.0002492, 0.0001719, 0.00012, 8.48e-05,
  6e-05, 4.24e-05, 3e-05, 2.12e-05, 1.499e-05, 1.06e-05, 7.4657e-06, 5.2578e-06, 3.7029e-06, 2.6078e-06,
  1.8366e-06, 1.2934e-06, 9.1093e-07, 6.4153e-07, 4.5181e-07
];
export const CIE_ZBAR: number[] = [
  0.0006061, 0.001086, 0.001946, 0.003486, 0.006450001, 0.01054999, 0.02005001, 0.03621, 0.06785001, 0.1102,
  0.2074, 0.3713, 0.6456, 1.03905, 1.3856, 1.62296, 1.74706, 1.7826, 1.77211, 1.7441,
  1.6692, 1.5281, 1.28764, 1.0419, 0.8129501, 0.6162, 0.46518, 0.3533, 0.272, 0.2123,
  0.1582, 0.1117, 0.07824999, 0.05725001, 0.04216, 0.02984, 0.0203, 0.0134, 0.008749999, 0.005749999,
  0.0039, 0.002749999, 0.0021, 0.0018, 0.001650001, 0.0014, 0.0011, 0.001, 0.0008, 0.0006,
  0.00034, 0.00024, 0.00019, 0.0001, 4.999999e-05, 3e-05, 2e-05, 1e-05, 2.117582e-22, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0
];
export const D65_SPD: number[] = [
  46.6383, 49.3637, 52.0891, 51.0323, 49.9755, 52.3118, 54.6482, 68.7015, 82.7549, 87.1204,
  91.486, 92.4589, 93.4318, 90.057, 86.6823, 95.7736, 104.865, 110.936, 117.008, 117.41,
  117.812, 116.336, 114.861, 115.392, 115.923, 112.367, 108.811, 109.082, 109.354, 108.578,
  107.802, 106.296, 104.79, 106.239, 107.689, 106.047, 104.405, 104.225, 104.046, 102.023,
  100, 98.1671, 96.3342, 96.0611, 95.788, 92.2368, 88.6856, 89.3459, 90.0062, 89.8026,
  89.5991, 88.6489, 87.6987, 85.4936, 83.2886, 83.4939, 83.6992, 81.863, 80.0268, 80.1207,
  80.2146, 81.2462, 82.2778, 80.281, 78.2842, 74.0027, 69.7213, 70.6652, 71.6091, 72.979,
  74.349, 67.9765, 61.604, 65.7448, 69.8856, 72.4863, 75.087, 69.3398, 63.5927, 55.0054,
  46.4182, 56.6118, 66.8054, 65.0941, 63.3828, 63.3828, 63.3828, 63.3828, 63.3828, 63.3828,
  63.3828, 63.3828, 63.3828, 63.3828, 63.3828
];
export const N_WL = CIE_XBAR.length; // 95 samples

// ============================================================================
// 2. COLOUR-SPACE CONSTANTS
// ============================================================================
export type Vec3 = [number, number, number];
export type Mat3 = [Vec3, Vec3, Vec3];

// Adobe RGB (1998), D65. Exact inverse of the Adobe RGB primaries (Pascale 2003).
// Note: Sørensen (2013) Eq. (6) prints M11 = 2.04414; the published Adobe/Pascale value is 2.04159.
export const MATRIX_ADOBE_RGB: Mat3 = [
  [2.04159, -0.56501, -0.34473],
  [-0.96924, 1.87597, 0.04156],
  [0.01344, -0.11836, 1.01517]
];

// sRGB (IEC 61966-2-1), D65
export const MATRIX_SRGB: Mat3 = [
  [3.2406, -1.5372, -0.4986],
  [-0.9689, 1.8758, 0.0415],
  [0.0557, -0.204, 1.057]
];

// sRGB → XYZ (D65), used to read photographs and display colours into CIELAB
const MATRIX_SRGB_TO_XYZ: Mat3 = [
  [0.4124, 0.3576, 0.1805],
  [0.2126, 0.7152, 0.0722],
  [0.0193, 0.1192, 0.9505]
];

const D65_WHITE: Vec3 = [0.95047, 1.0, 1.08883];

// Bradford cone-response matrices (chromatic adaptation / "white balance")
const BRADFORD: Mat3 = [
  [0.8951, 0.2664, -0.1614],
  [-0.7502, 1.7135, 0.0367],
  [0.0389, -0.0685, 1.0296]
];
const BRADFORD_INV: Mat3 = [
  [0.9869929, -0.1470543, 0.1599627],
  [0.4323053, 0.5183603, 0.0492912],
  [-0.0085287, 0.0400428, 0.9684867]
];

const mulMV = (m: Mat3, v: Vec3): Vec3 => [
  m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
  m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
  m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2]
];
const mulMM = (a: Mat3, b: Mat3): Mat3 =>
  [0, 1, 2].map((i) => [0, 1, 2].map((j) => a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j])) as Mat3;

function bradfordAdaptation(srcWhite: Vec3, dstWhite: Vec3): Mat3 {
  const s = mulMV(BRADFORD, srcWhite);
  const d = mulMV(BRADFORD, dstWhite);
  const D: Mat3 = [
    [d[0] / s[0], 0, 0],
    [0, d[1] / s[1], 0],
    [0, 0, d[2] / s[2]]
  ];
  return mulMM(BRADFORD_INV, mulMM(D, BRADFORD));
}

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

const LAMBDA_REF = 589.3; // Na-D line: reference wavelength for quoted Δn and Γ

function planck(lambdaNm: number, T: number): number {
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

// ============================================================================
// 6. INTERFERENCE ORDER
// ============================================================================
export const ORDER_STEP_NM = 551; // Order boundaries at the sensitive tints (Sørensen 2013)
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'];
export function getInterferenceOrder(gammaNm: number) {
  // A boundary value belongs to the lower order: 551 nm is the end of the first order (the "first-order red" plate)
  const n = Math.max(1, Math.ceil(Math.abs(gammaNm) / ORDER_STEP_NM - 1e-9));
  return { number: n, roman: ROMAN[n - 1] || `${n}` };
}

// ============================================================================
// 7. CIELAB + CIEDE2000 (for the colour → retardation matcher)
// ============================================================================
const srgbDecode = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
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

// ============================================================================
// 8. REFERENCE BIREFRINGENCE DATA (typical ranges; verify against your own reference)
//    Ranges as commonly tabulated in optical-mineralogy texts (e.g. Nesse; Deer, Howie & Zussman).
// ============================================================================
export const MINERAL_DN: { name: string; lo: number; hi: number; note?: string }[] = [
  { name: 'Apatite', lo: 0.002, hi: 0.006 },
  { name: 'Nepheline', lo: 0.003, hi: 0.005 },
  { name: 'K-feldspar', lo: 0.005, hi: 0.008 },
  { name: 'Quartz', lo: 0.009, hi: 0.009, note: 'thin-section thickness standard' },
  { name: 'Plagioclase', lo: 0.007, hi: 0.013 },
  { name: 'Kyanite', lo: 0.012, hi: 0.016 },
  { name: 'Orthopyroxene', lo: 0.007, hi: 0.020 },
  { name: 'Sillimanite', lo: 0.018, hi: 0.022 },
  { name: 'Hornblende', lo: 0.014, hi: 0.034 },
  { name: 'Augite', lo: 0.018, hi: 0.033 },
  { name: 'Tourmaline', lo: 0.017, hi: 0.035 },
  { name: 'Olivine (Fo→Fa)', lo: 0.033, hi: 0.052 },
  { name: 'Muscovite', lo: 0.036, hi: 0.049 },
  { name: 'Talc', lo: 0.037, hi: 0.05, note: 'Sørensen (2013) Fig. 5' },
  { name: 'Zircon', lo: 0.042, hi: 0.065 },
  { name: 'Biotite', lo: 0.03, hi: 0.07, note: 'colours masked by absorption' },
  { name: 'Calcite', lo: 0.172, hi: 0.172, note: 'high-order white' }
];

// Polymer / mineral spherulite starting points (illustrative values — adjust to your system)
export const SPHERULITE_PRESETS = [
  { name: 'Polyethylene (sign-reversing bands)', sign: -1 as const, dnMax: 0.05, dnMin: -0.005, d: 8, pitch: 6, R: 60 },
  { name: 'PLLA, banded', sign: -1 as const, dnMax: 0.028, dnMin: 0.0, d: 10, pitch: 12, R: 100 },
  { name: 'PHB, banded', sign: 1 as const, dnMax: 0.04, dnMin: 0.004, d: 10, pitch: 10, R: 100 },
  { name: 'PEO, non-banded', sign: 1 as const, dnMax: 0.032, dnMin: 0.032, d: 15, pitch: 40, R: 120 },
  { name: 'Chalcedony fibres', sign: -1 as const, dnMax: 0.009, dnMin: 0.0, d: 30, pitch: 25, R: 100 }
];

// Standard Michel-Lévy diagonal birefringence lines (Sørensen Fig. 3)
export const ISO_BIREFRINGENCE_LINES = [
  0.002, 0.004, 0.005, 0.006, 0.008, 0.01, 0.012, 0.014, 0.015, 0.016, 0.018, 0.02, 0.022, 0.024, 0.025, 0.026,
  0.028, 0.03, 0.032, 0.034, 0.035, 0.036, 0.038, 0.04, 0.042, 0.044, 0.045, 0.046, 0.048, 0.05, 0.06, 0.07,
  0.08, 0.09, 0.1, 0.12, 0.14, 0.16, 0.18, 0.2
];
const LABELLED_DN = new Set([
  0.005, 0.01, 0.015, 0.02, 0.025, 0.03, 0.035, 0.04, 0.045, 0.05, 0.06, 0.07, 0.08, 0.09, 0.1, 0.12, 0.14, 0.16, 0.2
]);

// ============================================================================
// 9. BANDED SPHERULITE MODEL
// ============================================================================
export type ThicknessProfile = 'flat' | 'wedge' | 'dome' | 'stepped';

export interface SpheruliteParams {
  sign: 1 | -1; // sign of the dominant birefringence: +1 → n_r > n_t (slow axis radial)
  dnMax: number; // |Δn| when lamellae are edge-on (ψ = 90°)
  dnMin: number; // Δn at ψ = 0°, in the same sign convention (negative → local sign reversal)
  d: number; // nominal thickness, µm
  profile: ThicknessProfile;
  pitch: number; // band spacing P (µm) = half of the full 360° lamellar twist period
  phaseDeg: number; // ψ at r = 0
  R: number; // spherulite radius, µm
}

/**
 * Twisted-lamella model: the indicatrix rotates about the radial growth direction by ψ(r) = πr/P + ψ0,
 * so the tangential index varies as n_t(ψ) ≈ n_b cos²ψ + n_c sin²ψ while n_r is constant. To first order
 *   Δn(r) = n_r − n_t = s · [Δn_max sin²ψ + Δn_min cos²ψ]
 * which can change sign within one period (e.g. polyethylene), producing extinction rings where Δn = 0.
 */
export function spheruliteRadialState(rUm: number, p: SpheruliteParams) {
  const normR = Math.min(1, Math.max(0, rUm / p.R));
  let d = p.d;
  if (p.profile === 'wedge') d = p.d * (1 - 0.85 * Math.pow(normR, 1.4));
  else if (p.profile === 'dome') d = p.d * Math.sqrt(Math.max(0, 1 - 0.75 * normR * normR));
  else if (p.profile === 'stepped') d = p.d * (1 - Math.min(3, Math.floor(normR * 4)) * 0.2);
  const psi = (Math.PI * rUm) / Math.max(1, p.pitch) + (p.phaseDeg * Math.PI) / 180;
  const s2 = Math.sin(psi) ** 2;
  const dn = p.sign * (p.dnMax * s2 + p.dnMin * (1 - s2));
  const psiDeg = (((psi * 180) / Math.PI) % 180 + 180) % 180;
  return { rUm, d, psiDeg, dn, gamma: 1000 * d * dn };
}

/** Largest |Γ| the spherulite can reach (for axis/LUT sizing). */
export function spheruliteMaxGamma(p: SpheruliteParams) {
  return 1000 * p.d * Math.max(Math.abs(p.dnMax), Math.abs(p.dnMin));
}

// ============================================================================
// 9b. SPECIMEN LIBRARY — reference crystals and minerals with well-established constants.
//     Nominal handbook values near 589 nm (Na-D). Natural minerals vary with composition:
//     verify against your own reference for quantitative work.
// ============================================================================
export interface Specimen {
  id: string;
  name: string;
  formula: string;
  group: 'Reference crystals' | 'Minerals in thin section' | 'Compensator plates';
  system: string; // crystal system
  optic: string; // optical character
  indices: string; // principal refractive indices
  dn: number; // representative |Δn|
  lo: number; // Δn range for the chart overlay
  hi: number;
  d: number; // typical preparation thickness, µm
  prep: string; // what that thickness represents
  note: string;
}

export const SPECIMENS: Specimen[] = [
  { id: 'quartz', name: 'Quartz', formula: 'α-SiO₂', group: 'Reference crystals', system: 'trigonal', optic: 'uniaxial positive', indices: 'nω 1.544, nε 1.553', dn: 0.0091, lo: 0.0091, hi: 0.0091, d: 30, prep: 'standard 30 µm thin section', note: 'The thickness standard of petrography, and the material of the quartz wedge.' },
  { id: 'calcite', name: 'Calcite', formula: 'CaCO₃', group: 'Reference crystals', system: 'trigonal', optic: 'uniaxial negative', indices: 'nω 1.658, nε 1.486', dn: 0.172, lo: 0.172, hi: 0.172, d: 30, prep: 'standard 30 µm thin section', note: 'Very high birefringence: pale, washed-out high-order colours even in a thin section.' },
  { id: 'sapphire', name: 'Sapphire', formula: 'α-Al₂O₃ (corundum)', group: 'Reference crystals', system: 'trigonal', optic: 'uniaxial negative', indices: 'nω 1.768, nε 1.760', dn: 0.008, lo: 0.008, hi: 0.008, d: 30, prep: '30 µm plate', note: 'Hard optical-window crystal with low birefringence: first-order greys and white.' },
  { id: 'mgf2', name: 'Magnesium fluoride', formula: 'MgF₂', group: 'Reference crystals', system: 'tetragonal', optic: 'uniaxial positive', indices: 'nω 1.378, nε 1.390', dn: 0.0118, lo: 0.0118, hi: 0.0118, d: 30, prep: '30 µm plate', note: 'A standard wave-plate crystal, transparent far into the ultraviolet.' },
  { id: 'rutile', name: 'Rutile', formula: 'TiO₂', group: 'Reference crystals', system: 'tetragonal', optic: 'uniaxial positive', indices: 'nω 2.616, nε 2.903', dn: 0.287, lo: 0.287, hi: 0.287, d: 5, prep: '5 µm plate', note: 'Among the most birefringent common crystals: a few micrometres already reach the third order.' },
  { id: 'ice', name: 'Ice Ih', formula: 'H₂O', group: 'Reference crystals', system: 'hexagonal', optic: 'uniaxial positive', indices: 'nω 1.309, nε 1.311', dn: 0.0014, lo: 0.0014, hi: 0.0014, d: 500, prep: '0.5 mm glacier-ice section', note: 'Very weak birefringence, so glaciologists cut thick sections to map crystal fabric.' },
  { id: 'fluorite', name: 'Fluorite', formula: 'CaF₂', group: 'Reference crystals', system: 'cubic', optic: 'isotropic', indices: 'n 1.434', dn: 0, lo: 0, hi: 0, d: 30, prep: '30 µm plate', note: 'Cubic crystals have one refractive index: they stay dark at every thickness and stage angle.' },
  { id: 'gypsum', name: 'Gypsum', formula: 'CaSO₄·2H₂O (selenite)', group: 'Minerals in thin section', system: 'monoclinic', optic: 'biaxial positive', indices: 'nα 1.520, nγ 1.530', dn: 0.01, lo: 0.009, hi: 0.01, d: 30, prep: 'standard 30 µm thin section', note: 'A cleavage plate about 55 µm thick is the classic first-order red (λ) plate.' },
  { id: 'olivine', name: 'Olivine', formula: '(Mg,Fe)₂SiO₄, forsterite-rich', group: 'Minerals in thin section', system: 'orthorhombic', optic: 'biaxial positive', indices: 'nα ≈ 1.65, nγ ≈ 1.69', dn: 0.036, lo: 0.033, hi: 0.052, d: 30, prep: 'standard 30 µm thin section', note: 'Sørensen’s test mineral: upper second-order colours at 30 µm.' },
  { id: 'muscovite', name: 'Muscovite', formula: 'KAl₂(AlSi₃O₁₀)(OH)₂', group: 'Minerals in thin section', system: 'monoclinic', optic: 'biaxial negative', indices: 'nα 1.55–1.57, nγ 1.59–1.61', dn: 0.04, lo: 0.036, hi: 0.049, d: 30, prep: 'standard 30 µm thin section', note: 'Vivid second- to third-order colours in sections across the cleavage.' },
  { id: 'zircon', name: 'Zircon', formula: 'ZrSiO₄', group: 'Minerals in thin section', system: 'tetragonal', optic: 'uniaxial positive', indices: 'nω 1.92–1.96, nε 1.96–2.02', dn: 0.055, lo: 0.042, hi: 0.065, d: 30, prep: 'standard 30 µm thin section', note: 'Small, high-relief grains with third-order colours.' },
  { id: 'lambda', name: 'First-order red plate', formula: 'gypsum or quartz, 1λ', group: 'Compensator plates', system: '', optic: 'retarder, 551 nm', indices: '', dn: 0.01, lo: 0.01, hi: 0.01, d: 55.1, prep: 'gypsum plate about 55 µm thick', note: 'The sensitive-tint plate: a small change in retardation turns its violet to blue or yellow.' },
  { id: 'quarter', name: 'Quarter-wave plate', formula: 'muscovite cleavage flake, ¼λ', group: 'Compensator plates', system: '', optic: 'retarder, 147 nm', indices: '', dn: 0.005, lo: 0.005, hi: 0.005, d: 29.4, prep: 'mica flake about 30 µm thick', note: 'Used for low retardations, where a full-wave plate changes the colour too little to judge.' }
];

/** Path difference of a specimen at thickness d (µm). */
export const specimenGamma = (s: Specimen, d = s.d) => Math.round(1000 * d * s.dn);

const ORDER_WORDS = ['First', 'Second', 'Third', 'Fourth', 'Fifth'];
/**
 * Plain-language name for an interference colour, derived from the colour actually computed
 * (so it always agrees with the chart on screen) plus the interference order.
 */
export function colourName(rgb: Vec3, gammaNm: number): string {
  const [r, g, b] = rgb.map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const L = (max + min) / 2;
  const chroma = max - min;
  const n = getInterferenceOrder(gammaNm).number;
  const order = n > 5 ? 'High-order' : `${ORDER_WORDS[n - 1]}-order`;
  if (max < 0.1) return 'Black (extinction)';
  let hue: string;
  if (chroma < 0.1) hue = L > 0.85 ? 'white' : L > 0.6 ? 'pale grey' : 'grey';
  else {
    let h = 0;
    if (max === r) h = ((g - b) / chroma) % 6;
    else if (max === g) h = (b - r) / chroma + 2;
    else h = (r - g) / chroma + 4;
    h = (h * 60 + 360) % 360;
    if (h < 12 || h >= 345) hue = L > 0.62 ? 'pink' : 'red';
    else if (h < 40) hue = 'orange';
    else if (h < 66) hue = 'yellow';
    else if (h < 95) hue = 'yellow-green';
    else if (h < 160) hue = 'green';
    else if (h < 195) hue = 'turquoise';
    else if (h < 250) hue = 'blue';
    else if (h < 285) hue = 'violet';
    else if (h < 320) hue = 'purple';
    else hue = 'pink';
    if (L > 0.82) hue = 'pale ' + hue;
    else if (chroma < 0.22) hue = 'greyish ' + hue;
  }
  return `${order} ${hue}`;
}

// ============================================================================
// 9c. SINGLE-CRYSTAL OPTICS — indicatrix sections, extinction, sign of elongation, conoscopic figures
//
//     Frames: lab x = east (polariser E–W), y = north (analyser N–S), z = up, towards the observer.
//     Crystal frame: principal axes X, Y, Z of the indicatrix with indices nα ≤ nβ ≤ nγ (biaxial),
//     nω, nω, nε (uniaxial, Z = c = optic axis), or n, n, n (isotropic).
//     For any wave normal s, the two allowed vibration directions and indices are the axes of the
//     central section of the indicatrix normal to s: the eigen-solution of the 2 × 2 impermeability
//     matrix η = diag(1/nX², 1/nY², 1/nZ²) restricted to that plane (exact; Fresnel's equations).
// ============================================================================
export type XtalClass = 'isotropic' | 'uniaxial' | 'biaxial';
/** Section orientation: oa = optic axis normal to the section; prism = optic axis in the section (uniaxial);
 *  bxa / bxo = acute / obtuse bisectrix normal to the section; on = optic normal (Y) normal to the section. */
export type XtalView = 'oa' | 'prism' | 'bxa' | 'bxo' | 'on';
export type GrainShape = 'prism' | 'lath' | 'rhomb' | 'hexagon' | 'square';

export interface XtalParams {
  cls: XtalClass;
  n1: number; // isotropic n; uniaxial nω; biaxial nα
  n2: number; // biaxial nβ (unused otherwise)
  n3: number; // uniaxial nε; biaxial nγ
  d: number; // thickness, µm
  view: XtalView;
  tilt: number; // deg: tilt of the chosen axis away from the microscope axis
  tiltAz: number; // deg anticlockwise from east: direction towards which that axis tilts
  shape: GrainShape;
  lengthDeg: number; // grain length, deg anticlockwise from the c-axis trace (uniaxial) or from Z′ (biaxial)
  rim: number; // wedge-shaped edge, as a fraction of the grain half-width (0 = parallel-sided plate)
}

export const XTAL_N_MIN = 1.3;
export const XTAL_N_MAX = 3.0;

/** Principal indices along crystal X, Y, Z. */
export function principalIndices(p: XtalParams): Vec3 {
  if (p.cls === 'isotropic') return [p.n1, p.n1, p.n1];
  if (p.cls === 'uniaxial') return [p.n1, p.n1, p.n3];
  const s = [p.n1, p.n2, p.n3].sort((a, b) => a - b);
  return [s[0], s[1], s[2]];
}

/** Angle Vz (deg) between Z and either optic axis: tan²Vz = (1/nα² − 1/nβ²) / (1/nβ² − 1/nγ²). */
export function biaxialVz(nA: number, nB: number, nG: number): number {
  const a = 1 / (nA * nA);
  const b = 1 / (nB * nB);
  const g = 1 / (nG * nG);
  const num = Math.max(0, a - b);
  const den = Math.max(0, b - g);
  if (num === 0 && den === 0) return NaN;
  return (Math.atan2(Math.sqrt(num), Math.sqrt(den)) * 180) / Math.PI;
}

/** nβ that gives a chosen Vz for fixed nα and nγ (inverse of biaxialVz; exact). */
export function nBetaForVz(nA: number, nG: number, VzDeg: number): number {
  const t2 = Math.tan((Math.min(89.999, Math.max(0.001, VzDeg)) * Math.PI) / 180) ** 2;
  const a = 1 / (nA * nA);
  const g = 1 / (nG * nG);
  return 1 / Math.sqrt((a + g * t2) / (1 + t2));
}

export interface OpticInfo {
  sign: 1 | -1 | 0;
  twoV: number; // acute 2V, deg (0 for uniaxial)
  twoVz: number; // 2Vz, deg
  dnMax: number; // nγ − nα (or |nε − nω|)
  nRef: number; // index of waves travelling along an optic axis (nβ or nω)
  label: string;
}

export function opticInfo(p: XtalParams): OpticInfo {
  const [nX, nY, nZ] = principalIndices(p);
  if (p.cls === 'isotropic') return { sign: 0, twoV: 0, twoVz: 0, dnMax: 0, nRef: nX, label: 'Isotropic' };
  if (p.cls === 'uniaxial') {
    const sign = nZ > nX ? 1 : nZ < nX ? -1 : 0;
    return { sign, twoV: 0, twoVz: sign > 0 ? 0 : 180, dnMax: Math.abs(nZ - nX), nRef: nX, label: sign === 0 ? 'Isotropic (nε = nω)' : `Uniaxial ${sign > 0 ? 'positive' : 'negative'}` };
  }
  const Vz = biaxialVz(nX, nY, nZ);
  if (!Number.isFinite(Vz)) return { sign: 0, twoV: 0, twoVz: 0, dnMax: 0, nRef: nY, label: 'Isotropic (nα = nβ = nγ)' };
  const sign = Vz < 45 - 1e-9 ? 1 : Vz > 45 + 1e-9 ? -1 : 0;
  const twoV = 2 * Math.min(Vz, 90 - Vz);
  const label =
    sign === 0
      ? 'Biaxial, 2V = 90° (sign indeterminate)'
      : `Biaxial ${sign > 0 ? 'positive' : 'negative'}, 2V${sign > 0 ? 'z' : 'x'} = ${twoV.toFixed(1)}°`;
  return { sign, twoV, twoVz: 2 * Vz, dnMax: nZ - nX, nRef: nY, label };
}

/** The section orientations offered for each optical class. */
export function validView(cls: XtalClass, v: XtalView): XtalView {
  if (cls === 'uniaxial') return v === 'oa' || v === 'prism' ? v : v === 'on' || v === 'bxo' ? 'prism' : 'oa';
  if (cls === 'biaxial') return v === 'prism' ? 'on' : v;
  return 'oa';
}

const M_ID: Mat3 = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1]
];
// Columns are the lab images of crystal X, Y, Z.
const M_X_UP_Z_EAST: Mat3 = [
  [0, 0, 1],
  [0, -1, 0],
  [1, 0, 0]
];
const M_Z_EAST_X_DOWN: Mat3 = [
  [0, 0, 1],
  [0, 1, 0],
  [-1, 0, 0]
];
const M_Y_UP_Z_EAST: Mat3 = [
  [0, 0, 1],
  [1, 0, 0],
  [0, 1, 0]
];

/** Orientation of the crystal before tilt and stage rotation (columns = lab images of X, Y, Z). */
export function viewBasis(p: XtalParams): Mat3 {
  const v = validView(p.cls, p.view);
  if (p.cls !== 'biaxial') return p.cls === 'uniaxial' && v === 'prism' ? M_Z_EAST_X_DOWN : M_ID;
  const info = opticInfo(p);
  const positive = info.sign >= 0;
  if (v === 'bxa') return positive ? M_ID : M_X_UP_Z_EAST;
  if (v === 'bxo') return positive ? M_X_UP_Z_EAST : M_ID;
  if (v === 'on') return M_Y_UP_Z_EAST;
  // optic axis (sin Vz, 0, cos Vz) vertical; the optic-axial plane (XZ) traces E–W
  const [nX, nY, nZ] = principalIndices(p);
  const V = ((Number.isFinite(biaxialVz(nX, nY, nZ)) ? biaxialVz(nX, nY, nZ) : 0) * Math.PI) / 180;
  const c = Math.cos(V);
  const s = Math.sin(V);
  return [
    [c, 0, -s],
    [0, 1, 0],
    [s, 0, c]
  ];
}

/** Crystal → lab rotation: stage rotation (anticlockwise as seen) × tilt × section orientation. */
export function xtalRotation(p: XtalParams, stageDeg: number): Mat3 {
  const a = (p.tiltAz * Math.PI) / 180;
  const t = (p.tilt * Math.PI) / 180;
  const kx = -Math.sin(a);
  const ky = Math.cos(a);
  const ct = Math.cos(t);
  const st = Math.sin(t);
  const v = 1 - ct;
  // Rodrigues rotation about the horizontal axis k = (−sin a, cos a, 0): tips +z towards azimuth a
  const Rt: Mat3 = [
    [ct + kx * kx * v, kx * ky * v, ky * st],
    [kx * ky * v, ct + ky * ky * v, -kx * st],
    [-ky * st, kx * st, ct]
  ];
  const r = (stageDeg * Math.PI) / 180;
  const Rz: Mat3 = [
    [Math.cos(r), -Math.sin(r), 0],
    [Math.sin(r), Math.cos(r), 0],
    [0, 0, 1]
  ];
  return mulMM(Rz, mulMM(Rt, viewBasis(p)));
}

/** Indicatrix section spanned by orthonormal e1, e2 (crystal frame): indices and slow-direction angle from e1 towards e2. */
function sectionEigen(e1: Vec3, e2: Vec3, eta: Vec3) {
  const p = e1[0] * e1[0] * eta[0] + e1[1] * e1[1] * eta[1] + e1[2] * e1[2] * eta[2];
  const r = e2[0] * e2[0] * eta[0] + e2[1] * e2[1] * eta[1] + e2[2] * e2[2] * eta[2];
  const q = e1[0] * e2[0] * eta[0] + e1[1] * e2[1] * eta[1] + e1[2] * e2[2] * eta[2];
  const mean = 0.5 * (p + r);
  const rad = Math.sqrt(0.25 * (p - r) * (p - r) + q * q);
  // smaller eigenvalue of η = larger index = slow wave; the larger eigenvalue's vector lies at ½·atan2(2q, p − r)
  return { nS: 1 / Math.sqrt(mean - rad), nF: 1 / Math.sqrt(mean + rad), chiS: 0.5 * Math.atan2(2 * q, p - r) + Math.PI / 2 };
}

const etaOf = (p: XtalParams): Vec3 => principalIndices(p).map((n) => 1 / (n * n)) as Vec3;
const wrap180 = (deg: number) => ((deg % 180) + 180) % 180;

export interface OrthoState {
  nS: number; // n′ of the slow wave (Z′)
  nF: number; // n′ of the fast wave (X′)
  dn: number; // section birefringence n′γ − n′α
  gamma: number; // nm, at normal incidence
  slowAz: number; // deg, azimuth of Z′ at stage 0 (0–180, anticlockwise from E)
  cTraceAz: number | null; // deg, azimuth of the c-axis trace at stage 0 (uniaxial, if c is not vertical)
  lengthAz: number; // deg, azimuth of the grain length at stage 0
}

/** The section seen in parallel (orthoscopic) light, stage at 0°. */
export function orthoState(p: XtalParams): OrthoState {
  const R = xtalRotation(p, 0);
  const e1: Vec3 = [R[0][0], R[0][1], R[0][2]]; // lab x expressed in crystal axes
  const e2: Vec3 = [R[1][0], R[1][1], R[1][2]]; // lab y
  const { nS, nF, chiS } = sectionEigen(e1, e2, etaOf(p));
  const dn = Math.max(0, nS - nF);
  const slowAz = wrap180((chiS * 180) / Math.PI);
  let cTraceAz: number | null = null;
  if (p.cls === 'uniaxial' && Math.hypot(R[0][2], R[1][2]) > 1e-6) cTraceAz = wrap180((Math.atan2(R[1][2], R[0][2]) * 180) / Math.PI);
  let ref = 0;
  if (p.cls === 'uniaxial') ref = cTraceAz ?? 0;
  else if (p.cls === 'biaxial') ref = dn > 1e-7 ? slowAz : 0;
  return { nS, nF, dn, gamma: 1000 * p.d * dn, slowAz, cTraceAz, lengthAz: wrap180(ref + p.lengthDeg) };
}

export interface ExtinctionInfo {
  extinct: boolean; // section stays dark at every stage angle
  extStages: number[]; // stage angles (0–360) at which the grain is extinct
  lengthToSlow: number; // 0–90°: angle between length and Z′
  angle: number; // extinction angle to the nearer vibration direction, 0–45°
  kind: 'none' | 'parallel' | 'symmetrical' | 'inclined';
  elongation: 'slow' | 'fast' | 'indeterminate' | 'none';
}

export function extinctionInfo(p: XtalParams, o: OrthoState): ExtinctionInfo {
  if (o.gamma < 0.5) return { extinct: true, extStages: [], lengthToSlow: 0, angle: 0, kind: 'none', elongation: 'none' };
  const first = (((-o.slowAz % 90) + 90) % 90);
  const extStages = [0, 1, 2, 3].map((k) => first + 90 * k);
  const dl = wrap180(o.lengthAz - o.slowAz);
  const lengthToSlow = Math.min(dl, 180 - dl);
  const angle = Math.min(lengthToSlow, 90 - lengthToSlow);
  const elongated = p.shape === 'prism' || p.shape === 'lath' || p.shape === 'rhomb';
  const kind = angle < 0.5 ? (p.shape === 'rhomb' ? 'symmetrical' : 'parallel') : 'inclined';
  const elongation = !elongated ? 'none' : Math.abs(lengthToSlow - 45) < 0.5 ? 'indeterminate' : lengthToSlow < 45 ? 'slow' : 'fast';
  return { extinct: false, extStages, lengthToSlow, angle, kind, elongation };
}

/**
 * Compensator look-up table for the single-crystal views: linear RGB of sample (Γ ≥ 0, dispersion included)
 * plus plate, for addition (slow ∥ γ′) and subtraction (slow ⊥ γ′), at 1 nm steps.
 * Γ above 20 000 nm is shown as the spectral average (high-order white): beyond that the 5 nm spectral
 * sampling can no longer resolve the fringes in the spectrum.
 */
export interface CompLUT {
  size: number;
  add: Float32Array;
  sub: Float32Array;
  c0: Vec3;
  hi: Vec3;
  plateNm: number;
}
export const COMP_LUT_CAP = 20000;
export function buildCompLUT(basis: SpectralBasis, plateNm: number, maxNm: number): CompLUT {
  const size = Math.min(COMP_LUT_CAP, Math.ceil(Math.max(10, maxNm))) + 2;
  const add = new Float32Array(size * 3);
  const sub = new Float32Array(size * 3);
  for (let G = 0; G < size; G++) {
    add.set(compensatedLinRGB(basis, G, plateNm, 1), G * 3);
    sub.set(compensatedLinRGB(basis, G, plateNm, -1), G * 3);
  }
  const c0 = compensatedLinRGB(basis, 0, plateNm, 0);
  const hi = spectralToLinRGB(basis, () => 0.5);
  return { size, add, sub, c0, hi, plateNm };
}

/** Linear RGB for sample retardation Γ (nm) whose slow direction gives u = sin 2(β − 45°·sign) relative terms. */
export function compLin(L: CompLUT, gamma: number, u: number, out: Float32Array | number[], o = 0) {
  const w0 = 1 - u * u;
  const wa = 0.5 * u * (u + 1);
  const ws = 0.5 * u * (u - 1);
  if (gamma >= L.size - 2) {
    // high-order white: both terms average to ½ of the white field
    for (let ch = 0; ch < 3; ch++) out[o + ch] = w0 * L.c0[ch] + (wa + ws) * L.hi[ch];
    return;
  }
  const g = gamma < 0 ? 0 : gamma;
  const i = g | 0;
  const t = g - i;
  const i3 = i * 3;
  for (let ch = 0; ch < 3; ch++) {
    const a = L.add[i3 + ch] + (L.add[i3 + 3 + ch] - L.add[i3 + ch]) * t;
    const s = L.sub[i3 + ch] + (L.sub[i3 + 3 + ch] - L.sub[i3 + ch]) * t;
    out[o + ch] = w0 * L.c0[ch] + wa * a + ws * s;
  }
}

/** u = sin 2β for a slow direction at azimuth β, measured relative to a plate whose slow axis is NE–SW (sign +1) or NW–SE (−1). */
export const plateU = (slowAzDeg: number, plateSign: 1 | -1) => plateSign * Math.sin((2 * slowAzDeg * Math.PI) / 180);

/** Index used to map conoscope radius to the direction inside the crystal (exact for the optic-axis waves). */
export const conoIndex = (p: XtalParams) => (p.cls === 'biaxial' ? principalIndices(p)[1] : principalIndices(p)[0]);

/**
 * State of the wave travelling in the direction that the conoscope images at normalised radius ρ and azimuth φ:
 * sin θ_air = NA·ρ (Abbe sine condition), sin θ_in = sin θ_air / n. Path difference for a plane-parallel plate
 * Γ = 1000·d·[√(n′s² − sin²θ_air) − √(n′f² − sin²θ_air)] (nm, d in µm).
 */
export function conoPoint(p: XtalParams, R: Mat3, NA: number, rho: number, phi: number) {
  const eta = etaOf(p);
  const nMap = conoIndex(p);
  const sa = NA * Math.min(1, rho);
  const sth = sa / nMap;
  const cth = Math.sqrt(1 - sth * sth);
  const cp = Math.cos(phi);
  const sp = Math.sin(phi);
  const erL: Vec3 = [cth * cp, cth * sp, -sth];
  const epL: Vec3 = [-sp, cp, 0];
  const toCr = (v: Vec3): Vec3 => [
    R[0][0] * v[0] + R[1][0] * v[1] + R[2][0] * v[2],
    R[0][1] * v[0] + R[1][1] * v[1] + R[2][1] * v[2],
    R[0][2] * v[0] + R[1][2] * v[1] + R[2][2] * v[2]
  ];
  const { nS, nF, chiS } = sectionEigen(toCr(erL), toCr(epL), eta);
  const c = Math.cos(chiS);
  const s = Math.sin(chiS);
  const vx = c * erL[0] + s * epL[0];
  const vy = c * erL[1] + s * epL[1];
  const gamma = 1000 * p.d * (Math.sqrt(Math.max(0, nS * nS - sa * sa)) - Math.sqrt(Math.max(0, nF * nF - sa * sa)));
  return { gamma: Math.max(0, gamma), slowAz: (Math.atan2(vy, vx) * 180) / Math.PI, thetaAirDeg: (Math.asin(sa) * 180) / Math.PI };
}

/** Largest path difference that can appear in the conoscope (for sizing the look-up table). */
export function conoMaxGamma(p: XtalParams, NA: number) {
  const n = principalIndices(p);
  const nMin = Math.min(n[0], n[1], n[2]);
  const nMax = Math.max(n[0], n[1], n[2]);
  return (1000 * p.d * (nMax - nMin)) / Math.sqrt(Math.max(0.05, 1 - (NA / nMin) ** 2)) + 5;
}

/** Optic axes (melatopes) inside the conoscope field: normalised positions (x east, y north). */
export function melatopes(p: XtalParams, stageDeg: number, NA: number): { x: number; y: number }[] {
  if (p.cls === 'isotropic') return [];
  const R = xtalRotation(p, stageDeg);
  const n = principalIndices(p);
  let axes: Vec3[];
  if (p.cls === 'uniaxial') {
    if (n[2] === n[0]) return [];
    axes = [[0, 0, 1]];
  } else {
    const Vz = biaxialVz(n[0], n[1], n[2]);
    if (!Number.isFinite(Vz)) return [];
    const v = (Vz * Math.PI) / 180;
    axes = [
      [Math.sin(v), 0, Math.cos(v)],
      [-Math.sin(v), 0, Math.cos(v)]
    ];
  }
  const nRef = conoIndex(p);
  const out: { x: number; y: number }[] = [];
  axes.forEach((A) => {
    let l = mulMV(R, A);
    if (l[2] < 0) l = [-l[0], -l[1], -l[2]];
    const sinIn = Math.hypot(l[0], l[1]);
    const sAir = nRef * sinIn;
    if (sAir > NA) return;
    const phi = Math.atan2(l[1], l[0]);
    out.push({ x: (sAir / NA) * Math.cos(phi), y: (sAir / NA) * Math.sin(phi) });
  });
  return out;
}

export type FigureKind = 'none' | 'u-oa' | 'u-oa-off' | 'u-flash' | 'u-off-out' | 'b-bxa' | 'b-bxo' | 'b-on' | 'b-oa' | 'b-off2' | 'b-off1' | 'b-general';

/** Classifies the interference figure from the angle between the microscope axis and the crystal's optic directions. */
export function figureKind(p: XtalParams, NA: number): { kind: FigureKind; label: string } {
  const info = opticInfo(p);
  if (p.cls === 'isotropic' || info.dnMax < 1e-7) return { kind: 'none', label: 'No interference figure (isotropic)' };
  const R = xtalRotation(p, 0);
  const s0: Vec3 = [R[2][0], R[2][1], R[2][2]]; // microscope axis in crystal axes
  const ang = (A: Vec3) => (Math.acos(Math.min(1, Math.abs(s0[0] * A[0] + s0[1] * A[1] + s0[2] * A[2]))) * 180) / Math.PI;
  const nMela = melatopes(p, 0, NA).length;
  if (p.cls === 'uniaxial') {
    const a = ang([0, 0, 1]);
    if (a < 3) return { kind: 'u-oa', label: 'Centred optic-axis figure' };
    if (a > 87) return { kind: 'u-flash', label: 'Flash figure (optic axis in the section)' };
    if (nMela) return { kind: 'u-oa-off', label: 'Off-centred optic-axis figure' };
    return { kind: 'u-off-out', label: 'Off-centred figure, optic axis outside the field' };
  }
  const n = principalIndices(p);
  const v = (biaxialVz(n[0], n[1], n[2]) * Math.PI) / 180;
  const Z: Vec3 = [0, 0, 1];
  const X: Vec3 = [1, 0, 0];
  const bxa = info.sign >= 0 ? Z : X;
  const bxo = info.sign >= 0 ? X : Z;
  const cand: [FigureKind, number, string][] = [
    ['b-oa', Math.min(ang([Math.sin(v), 0, Math.cos(v)]), ang([-Math.sin(v), 0, Math.cos(v)])), 'Optic-axis figure'],
    ['b-bxa', ang(bxa), 'Acute-bisectrix (Bxa) figure'],
    ['b-bxo', ang(bxo), 'Obtuse-bisectrix (Bxo) figure'],
    ['b-on', ang([0, 1, 0]), 'Optic-normal (flash) figure']
  ];
  cand.sort((a, b) => a[1] - b[1]);
  if (cand[0][1] < 3) return { kind: cand[0][0], label: cand[0][2] };
  if (nMela >= 2) return { kind: 'b-off2', label: 'Off-centred figure, both melatopes in the field' };
  if (nMela === 1) return { kind: 'b-off1', label: 'Off-centred optic-axis figure' };
  return { kind: 'b-general', label: 'General section, no melatope in the field' };
}

/** Convex grain outline (unit half-length along +x) as half-planes n·p ≤ c, and its vertices. */
export function grainPolygon(shape: GrainShape): { verts: [number, number][]; planes: [number, number, number][]; inR: number } {
  let verts: [number, number][];
  if (shape === 'prism') verts = [[-1, 0], [-0.74, -0.3], [0.74, -0.3], [1, 0], [0.74, 0.3], [-0.74, 0.3]];
  else if (shape === 'lath') verts = [[-1, -0.3], [1, -0.3], [1, 0.3], [-1, 0.3]];
  else if (shape === 'rhomb') verts = [[-1, 0], [0, -0.81], [1, 0], [0, 0.81]]; // 78°/102°, as a calcite cleavage rhomb
  else if (shape === 'square') verts = [[-0.62, -0.62], [0.62, -0.62], [0.62, 0.62], [-0.62, 0.62]];
  else verts = Array.from({ length: 6 }, (_, k) => [0.78 * Math.cos((k * Math.PI) / 3), 0.78 * Math.sin((k * Math.PI) / 3)] as [number, number]);
  const planes: [number, number, number][] = verts.map((a, i) => {
    const b = verts[(i + 1) % verts.length];
    let nx = b[1] - a[1];
    let ny = -(b[0] - a[0]);
    const l = Math.hypot(nx, ny);
    nx /= l;
    ny /= l;
    let c = nx * a[0] + ny * a[1];
    if (c < 0) {
      nx = -nx;
      ny = -ny;
      c = -c;
    }
    return [nx, ny, c];
  });
  return { verts, planes, inR: Math.min(...planes.map((q) => q[2])) };
}

/** Azimuth (deg, stage 0) of the optic-axial plane's trace, or null when that plane lies in the section. */
export function oapTraceAz(p: XtalParams): number | null {
  if (p.cls !== 'biaxial') return null;
  const R = xtalRotation(p, 0);
  if (Math.hypot(R[0][1], R[1][1]) < 0.2) return null; // Y nearly vertical: optic-axial plane in the section
  return wrap180((Math.atan2(R[1][1], R[0][1]) * 180) / Math.PI + 90);
}

// ----------------------------------------------------------------------------
// Gold-standard single crystals. Nominal indices near 589 nm from standard optical-mineralogy tables;
// natural crystals vary with composition, so verify against your own reference for quantitative work.
// ----------------------------------------------------------------------------
export interface XtalPreset extends XtalParams {
  id: string;
  name: string;
  section: string;
  formula: string;
  system: string;
  group: 'Uniaxial' | 'Biaxial' | 'Isotropic';
  stage: number;
  note: string;
}

const U = (n1: number, n3: number) => ({ cls: 'uniaxial' as const, n1, n2: n1, n3 });
const B = (n1: number, n2: number, n3: number) => ({ cls: 'biaxial' as const, n1, n2, n3 });

export const XTAL_PRESETS: XtalPreset[] = [
  {
    id: 'calcite-rhomb', name: 'Calcite', section: 'cleavage rhomb, 10 µm', formula: 'CaCO₃', system: 'trigonal', group: 'Uniaxial',
    ...U(1.6584, 1.4864), d: 10, view: 'oa', tilt: 44.6, tiltAz: 90, shape: 'rhomb', lengthDeg: 90, rim: 0.15, stage: 30,
    note: 'A thin flake lying on a rhombohedral cleavage face. The optic axis is 44.6° from the face normal, so the melatope is outside the field and colour rings sweep across it as the stage turns. The vibration directions bisect the rhomb angles (symmetrical extinction); the slow ray vibrates along the long diagonal.'
  },
  {
    id: 'calcite-basal', name: 'Calcite', section: 'basal section, 30 µm', formula: 'CaCO₃', system: 'trigonal', group: 'Uniaxial',
    ...U(1.6584, 1.4864), d: 30, view: 'oa', tilt: 0, tiltAz: 0, shape: 'hexagon', lengthDeg: 0, rim: 0, stage: 0,
    note: 'Cut normal to c: dark at every stage angle, but the conoscope shows the classic centred figure, a black cross with many colour rings. With the plate inserted the rings move outward in the quadrants along γ′: negative.'
  },
  {
    id: 'quartz-prism', name: 'Quartz', section: 'prism section, 30 µm', formula: 'SiO₂', system: 'trigonal', group: 'Uniaxial',
    ...U(1.5442, 1.5533), d: 30, view: 'prism', tilt: 0, tiltAz: 0, shape: 'prism', lengthDeg: 0, rim: 0.12, stage: 30,
    note: 'c-axis in the section: first-order white to pale yellow at 30 µm (the thin-section standard), parallel extinction and length-slow, as for every positive crystal elongated along c. The conoscope shows a flash figure.'
  },
  {
    id: 'quartz-basal', name: 'Quartz', section: 'basal section, 30 µm', formula: 'SiO₂', system: 'trigonal', group: 'Uniaxial',
    ...U(1.5442, 1.5533), d: 30, view: 'oa', tilt: 0, tiltAz: 0, shape: 'hexagon', lengthDeg: 0, rim: 0, stage: 0,
    note: 'c-axis normal to the section: the grain stays dark on rotation. The conoscope shows a centred optic-axis figure, a broad black cross on first-order grey. Insert the λ plate to read the positive sign.'
  },
  {
    id: 'sapphire-c', name: 'Sapphire', section: 'c-plane window, 0.5 mm', formula: 'α-Al₂O₃', system: 'trigonal', group: 'Uniaxial',
    ...U(1.768, 1.76), d: 500, view: 'oa', tilt: 0, tiltAz: 0, shape: 'hexagon', lengthDeg: 0, rim: 0, stage: 0,
    note: 'Optical windows are cut normal to c to avoid birefringence. Conoscopy checks the cut: a centred negative cross means a good c-plane window; a tilted cut moves the melatope off centre.'
  },
  {
    id: 'rutile-prism', name: 'Rutile', section: 'prism section, 5 µm', formula: 'TiO₂', system: 'tetragonal', group: 'Uniaxial',
    ...U(2.616, 2.903), d: 5, view: 'prism', tilt: 0, tiltAz: 0, shape: 'prism', lengthDeg: 0, rim: 0.12, stage: 30,
    note: 'Extreme birefringence: 5 µm already reaches the third order. Elongated along c, so parallel extinction and length-slow.'
  },
  {
    id: 'zircon-prism', name: 'Zircon', section: 'prism section, 30 µm', formula: 'ZrSiO₄', system: 'tetragonal', group: 'Uniaxial',
    ...U(1.925, 1.98), d: 30, view: 'prism', tilt: 0, tiltAz: 0, shape: 'prism', lengthDeg: 0, rim: 0.12, stage: 30,
    note: 'Third-order colours, parallel extinction and length-slow: small, high-relief prisms in thin section.'
  },
  {
    id: 'apatite-prism', name: 'Apatite', section: 'prism section, 30 µm', formula: 'Ca₅(PO₄)₃F', system: 'hexagonal', group: 'Uniaxial',
    ...U(1.633, 1.629), d: 30, view: 'prism', tilt: 0, tiltAz: 0, shape: 'prism', lengthDeg: 0, rim: 0.12, stage: 30,
    note: 'Uniaxial negative and elongated along c: first-order grey, parallel extinction, length-fast. Compare it with quartz to practise the sign of elongation.'
  },
  {
    id: 'ice-basal', name: 'Ice Ih', section: 'basal section, 0.5 mm', formula: 'H₂O', system: 'hexagonal', group: 'Uniaxial',
    ...U(1.309, 1.3104), d: 500, view: 'oa', tilt: 0, tiltAz: 0, shape: 'hexagon', lengthDeg: 0, rim: 0, stage: 0,
    note: 'Glacier-ice sections are cut thick because Δn is tiny. A grain cut normal to c stays dark; its figure is a positive cross with first-order colours.'
  },
  {
    id: 'muscovite-flake', name: 'Muscovite', section: 'cleavage flake, 30 µm', formula: 'KAl₂(AlSi₃O₁₀)(OH)₂', system: 'monoclinic', group: 'Biaxial',
    ...B(1.56, 1.594, 1.6), d: 30, view: 'bxa', tilt: 0, tiltAz: 0, shape: 'hexagon', lengthDeg: 0, rim: 0, stage: 45,
    note: 'Flakes lie on the perfect {001} cleavage, nearly normal to the acute bisectrix X, so they give a negative Bxa figure with 2V ≈ 45°. The flake itself shows only first-order grey, which is why a thin muscovite flake makes a quarter-wave plate.'
  },
  {
    id: 'aragonite-basal', name: 'Aragonite', section: 'basal section, 30 µm', formula: 'CaCO₃', system: 'orthorhombic', group: 'Biaxial',
    ...B(1.53, 1.68, 1.685), d: 30, view: 'bxa', tilt: 0, tiltAz: 0, shape: 'hexagon', lengthDeg: 0, rim: 0, stage: 45,
    note: 'X is parallel to c, so a basal section shows a negative Bxa figure with a small 2V (about 18°): the two melatopes stay close to the centre.'
  },
  {
    id: 'barite-bxa', name: 'Barite', section: 'section ⊥ Bxa, 30 µm', formula: 'BaSO₄', system: 'orthorhombic', group: 'Biaxial',
    ...B(1.636, 1.637, 1.648), d: 30, view: 'bxa', tilt: 0, tiltAz: 0, shape: 'square', lengthDeg: 0, rim: 0, stage: 45,
    note: 'Positive with a small 2V (about 34°). Compare its Bxa figure with aragonite’s: with the plate inserted, the colours between the melatopes swap with the optic sign.'
  },
  {
    id: 'gypsum-010', name: 'Gypsum', section: '(010) cleavage flake, 58 µm', formula: 'CaSO₄·2H₂O', system: 'monoclinic', group: 'Biaxial',
    ...B(1.5205, 1.5226, 1.5296), d: 58, view: 'on', tilt: 0, tiltAz: 0, shape: 'lath', lengthDeg: 52, rim: 0, stage: 308,
    note: 'A selenite flake on the perfect (010) cleavage contains X and Z, so it shows the full birefringence: at about 58 µm it is the first-order red (sensitive-tint) plate itself. Extinction is inclined, Z′∧c ≈ 52° (38° to X′); the conoscope shows an optic-normal flash figure. The stage starts with the length E–W.'
  },
  {
    id: 'olivine-oa', name: 'Olivine', section: 'section ⊥ optic axis, 30 µm', formula: '(Mg,Fe)₂SiO₄, Fo≈90', system: 'orthorhombic', group: 'Biaxial',
    ...B(1.651, 1.669, 1.689), d: 30, view: 'oa', tilt: 0, tiltAz: 0, shape: 'hexagon', lengthDeg: 0, rim: 0, stage: 45,
    note: '2V is close to 90°, so the optic-axis figure is a single, nearly straight isogyre that swings through the field as the stage turns. The grain itself stays almost dark.'
  },
  {
    id: 'olivine-001', name: 'Olivine', section: 'section ∥ X and Z, 30 µm', formula: '(Mg,Fe)₂SiO₄, Fo≈90', system: 'orthorhombic', group: 'Biaxial',
    ...B(1.651, 1.669, 1.689), d: 30, view: 'on', tilt: 0, tiltAz: 0, shape: 'hexagon', lengthDeg: 0, rim: 0, stage: 30,
    note: 'The section of maximum birefringence (it contains X and Z): upper second-order colours, as on Sørensen’s test chart, and an optic-normal flash figure. Measure Δn = nγ − nα on grains like this one.'
  },
  {
    id: 'fluorite', name: 'Fluorite', section: 'any section, 30 µm', formula: 'CaF₂', system: 'cubic', group: 'Isotropic',
    cls: 'isotropic', n1: 1.434, n2: 1.434, n3: 1.434, d: 30, view: 'oa', tilt: 0, tiltAz: 0, shape: 'square', lengthDeg: 0, rim: 0, stage: 30,
    note: 'Cubic: one refractive index, so the grain is dark at every stage angle and gives no interference figure. Use it to check that the polars are truly crossed.'
  }
];

export const presetParams = (s: XtalPreset): XtalParams => ({
  cls: s.cls, n1: s.n1, n2: s.n2, n3: s.n3, d: s.d, view: s.view, tilt: s.tilt, tiltAz: s.tiltAz, shape: s.shape, lengthDeg: s.lengthDeg, rim: s.rim
});

/** Apparent optic angle in air (Mallard): sin E = nβ sin V. Returns degrees, or null if the axes cannot leave the crystal. */
export function apparent2E(p: XtalParams): number | null {
  const info = opticInfo(p);
  if (p.cls !== 'biaxial' || info.sign === 0) return null;
  const s = info.nRef * Math.sin((info.twoV / 2) * (Math.PI / 180));
  return s >= 1 ? null : (2 * Math.asin(s) * 180) / Math.PI;
}

/** Plain-language conclusions for the current crystal, section, stage and plate. */
export function interpretXtal(p: XtalParams, stage: number, NA: number, plateNm: number, plateSign: 1 | -1, nameAt: (g: number) => string) {
  const o = orthoState(p);
  const ext = extinctionInfo(p, o);
  const info = opticInfo(p);
  const fk = figureKind(p, NA);
  const pos = info.sign > 0;
  const dir = plateSign > 0 ? 'NE–SW' : 'NW–SE';
  const items: { k: string; v: string }[] = [];
  const diag = p.shape === 'rhomb' ? 'long diagonal' : 'length';
  if (ext.extinct) {
    items.push({
      k: 'Section',
      v:
        p.cls === 'isotropic' || info.dnMax < 1e-7
          ? 'Isotropic: one refractive index, so the grain stays dark at every stage angle (cubic crystal or glass).'
          : 'Δn′ = 0: this section is normal to an optic axis, so it stays dark at every stage angle. Use the conoscopic figure to read the optic sign.'
    });
  } else {
    items.push({
      k: 'Section',
      v: `Δn′ = ${o.dn.toFixed(4)}, so Γ = ${Math.round(o.gamma)} nm at ${p.d} µm: ${nameAt(o.gamma).toLowerCase()} (order ${getInterferenceOrder(o.gamma).roman}) at the 45° position. No section of this crystal can exceed Δn = ${info.dnMax.toFixed(4)}.`
    });
    const st = ext.extStages.map((s) => `${Math.round(s)}°`).join(', ');
    const kindText =
      ext.kind === 'symmetrical'
        ? 'Symmetrical extinction: the vibration directions bisect the angles between the rhomb edges.'
        : ext.kind === 'parallel'
          ? `Parallel extinction: the grain is dark when its ${diag} is parallel to a crosshair.`
          : `Inclined extinction: ${ext.angle.toFixed(1)}° between the ${diag} and the nearer vibration direction (Z′∧${diag} = ${ext.lengthToSlow.toFixed(1)}°).`;
    items.push({
      k: 'Extinction',
      v: `${p.shape === 'hexagon' || p.shape === 'square' ? 'Equant outline, so no extinction angle to measure.' : kindText} Dark at stage ${st}. Inclined extinction to a crystal edge or cleavage is typical of monoclinic and triclinic crystals; uniaxial crystals extinguish parallel or symmetrically to edges parallel to c.`
    });
    if (ext.elongation !== 'none') {
      const e = p.shape === 'rhomb'
        ? ext.elongation === 'indeterminate'
          ? 'Z′ and X′ are both 45° from the long diagonal.'
          : `${ext.elongation === 'slow' ? 'Z′ (slow)' : 'X′ (fast)'} lies ${(ext.elongation === 'slow' ? ext.lengthToSlow : 90 - ext.lengthToSlow).toFixed(0)}° from the long diagonal.`
        : ext.elongation === 'slow'
          ? `Length-slow (positive elongation): Z′ ${ext.lengthToSlow < 0.5 ? 'is parallel to' : `lies ${ext.lengthToSlow.toFixed(0)}° from`} the ${diag}.`
          : ext.elongation === 'fast'
            ? `Length-fast (negative elongation): X′ ${90 - ext.lengthToSlow < 0.5 ? 'is parallel to' : `lies ${(90 - ext.lengthToSlow).toFixed(0)}° from`} the ${diag}.`
            : 'Not defined: Z′ and X′ are both 45° from the length.';
      const c = p.cls === 'uniaxial' && p.lengthDeg % 180 === 0 && o.cTraceAz !== null ? ' For a crystal elongated along c, length-slow means optically positive.' : '';
      items.push({ k: p.shape === 'rhomb' ? 'Slow direction' : 'Sign of elongation', v: `${e}${c} Test: turn the ${diag} to ${dir}, parallel to γ′ of the plate. The colour rises if the ${diag} is the slow direction and falls if it is the fast one.` });
    }
    if (plateNm > 0) {
      const u = plateU(o.slowAz + stage, plateSign);
      items.push({
        k: 'Plate now',
        v:
          Math.abs(u) < 0.05
            ? 'The grain is at extinction, so you see the plate colour alone.'
            : u > 0
              ? `Adding: Z′ of the grain is within 45° of γ′, so the colour moves up the chart (Γ + ${plateNm} = ${Math.round(o.gamma + plateNm)} nm at the 45° position).`
              : `Subtracting: Z′ of the grain is within 45° of X′ of the plate, so the colour moves down the chart (|Γ − ${plateNm}| = ${Math.round(Math.abs(o.gamma - plateNm))} nm at the 45° position).`
      });
    }
  }
  if (fk.kind !== 'none') {
    const e2 = apparent2E(p);
    const extra =
      p.cls === 'biaxial' && info.sign !== 0
        ? ` 2V = ${info.twoV.toFixed(1)}°; apparent 2E = ${e2 === null ? 'beyond the critical angle (the optic axes cannot be seen together)' : e2.toFixed(1) + '° in air'}.`
        : '';
    items.push({ k: 'Interference figure', v: `${fk.label}. ${info.label}.${extra}` });
    const plate = plateNm > 0 ? '' : 'Insert a full-wave (530 nm) plate first. ';
    let rule = '';
    if (fk.kind === 'u-oa' || fk.kind === 'u-oa-off')
      rule = `${plate}With γ′ ${dir}, the two quadrants beside the melatope that lie along γ′ turn ${pos ? 'blue (addition)' : 'yellow (subtraction)'} and the other two turn ${pos ? 'yellow' : 'blue'}: ${pos ? 'positive' : 'negative'}. In thick crystals, the colour rings move inward where the plate adds and outward where it subtracts.`;
    else if (fk.kind === 'u-flash')
      rule = 'The broad, fuzzy cross fills the field at extinction and splits and leaves within a few degrees of rotation. The optic axis lies in the section; read the sign from the sign of elongation instead (for crystals elongated along c, length-slow means positive).';
    else if (fk.kind === 'u-off-out')
      rule = 'The melatope is outside the field, so colour rings sweep across it as the stage turns. Choose a grain with lower interference colours to find an optic-axis figure.';
    else if (fk.kind === 'b-bxa' || fk.kind === 'b-off2')
      rule = `${plate}Turn the stage until the melatopes lie along γ′ (${dir}), the 45° position. The area between the melatopes (the convex side of the isogyres) turns ${pos ? 'yellow (subtraction)' : 'blue (addition)'} and the area outside them turns ${pos ? 'blue' : 'yellow'}: ${pos ? 'positive' : 'negative'}.`;
    else if (fk.kind === 'b-oa' || fk.kind === 'b-off1')
      rule =
        info.twoV > 84
          ? 'At the 45° position the isogyre is almost straight because 2V is close to 90°, so this figure cannot give the sign.'
          : `${plate}At the 45° position the isogyre curves, with its convex side towards the acute bisectrix; the curvature estimates 2V. With the optic-axial plane along γ′ (${dir}), the convex side turns ${pos ? 'yellow' : 'blue'}: ${pos ? 'positive' : 'negative'}.`;
    else if (fk.kind === 'b-bxo')
      rule = 'The isogyres leave the field within a few degrees of rotation. Read with the Bxa rule, this figure gives the wrong sign: use a Bxa or optic-axis section instead.';
    else if (fk.kind === 'b-on')
      rule = 'Flash figure. The section contains X and Z, so it shows the full birefringence nγ − nα: the best grain for measuring Δn, but not for the sign.';
    else rule = 'No melatope in the field. Choose a grain with lower interference colours, nearer an optic-axis section.';
    items.push({ k: 'Reading the sign', v: rule });
  }
  return items;
}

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
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const font = (w: number, s: number) => `${w} ${s}px ${FONT}`;
// Figure titles use the display face: a "modern" serif of the kind used for 19th-century scientific plates
const SERIF = '"Old Standard TT", "Century Schoolbook", Georgia, "Times New Roman", serif';
const titleFont = (s: number) => `700 ${s}px ${SERIF}`;

// Figures can be drawn in two layers so that dragging a cursor or probe repaints only a light overlay:
// 'base' = everything except the cursor/probe; 'overlay' = only the cursor/probe on a transparent canvas.
export type Layer = 'base' | 'overlay';
let SKIP_RASTER = false; // set while an overlay pass reuses a figure's geometry code without painting it
function beginOverlay(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 0, 0);
  ctx.clip(); // empty clip: the base drawing code below runs for its geometry only
  SKIP_RASTER = true;
}
function endOverlay(ctx: CanvasRenderingContext2D) {
  ctx.restore();
  SKIP_RASTER = false;
}

/** Writes a pixel raster into the logical rectangle (x, y, w, h) at the canvas' physical resolution. */
function rasterize(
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
function rasterizeAlpha(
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

function pill(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, align: 'left' | 'center' | 'right' = 'center') {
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

function drawFooter(ctx: CanvasRenderingContext2D, W: number, H: number, f: FigFooter | null, theme: FigTheme) {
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

function renderSpheruliteDisk(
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

function drawPolarIcons(ctx: CanvasRenderingContext2D, x: number, y: number, plateNm: number, plateSign: 1 | -1, T: FigTheme, compact = false) {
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

function drawProbe(ctx: CanvasRenderingContext2D, cx: number, cy: number, rad: number, p: SphDrawParams) {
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

const GRAIN_UNIT = 0.74; // grain half-length as a fraction of the field radius

/** Orthoscopic field: an isotropic mount (dark, or the plate colour) with the grain, rotating with the stage. */
function renderOrthoField(ctx: CanvasRenderingContext2D, scale: number, cx: number, cy: number, rad: number, p: XtalDrawParams, o: OrthoState) {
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
function renderConoDisk(ctx: CanvasRenderingContext2D, scale: number, cx: number, cy: number, rad: number, p: XtalDrawParams) {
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

function doubleArrow(ctx: CanvasRenderingContext2D, cx: number, cy: number, azDeg: number, len: number, label: string, w: number) {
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
  ctx.strokeText(label, lx, ly);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, lx, ly);
}

function fieldFrame(ctx: CanvasRenderingContext2D, cx: number, cy: number, rad: number, T: FigTheme, dashed: boolean) {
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
  titles.forEach((t) => {
    ctx.fillStyle = T.text;
    ctx.font = titleFont(15);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(t.text, t.at.cx, t.at.cy - t.at.rad - 15);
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
function compensatedY(basis: SpectralBasis, g: number, gp: number, u: -1 | 0 | 1) {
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

export const rotationLayout = (W: number, H: number, footerH: number) => {
  const padL = 58;
  const padR = 20;
  const top = 40;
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
  const L = rotationLayout(W, H, fh);
  const o = orthoState(q.xtal);
  const ext = extinctionInfo(q.xtal, o);
  const Yof = rotationCurve(q, o);
  ctx.fillStyle = T.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = T.text;
  ctx.font = titleFont(15);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText('One turn of the stage: grain colour and brightness', L.padL, L.top - 10);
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
  const legExt = ext.extinct ? 'dark at every stage angle' : 'dashed: extinction';
  ctx.fillText(legExt, lx, L.top - 10);
  if (!ext.extinct && q.xtal.shape !== 'hexagon' && q.xtal.shape !== 'square') {
    const w = ctx.measureText(legExt).width;
    ctx.fillStyle = T.addCol;
    ctx.fillText('dotted: length E–W   ', lx - w, L.top - 10);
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

// ============================================================================
// 16. EXPORT HELPERS (work inside sandboxed iframes such as Google Sites embeds:
//     if the browser blocks the download, the export dialog shows the file for manual saving)
// ============================================================================
type DrawFn = (ctx: CanvasRenderingContext2D, W: number, H: number, scale: number) => void;

function triggerDownload(url: string, filename: string) {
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
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngWithMetadata(dataUrl: string, meta: Record<string, string>): string {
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

function renderOffscreen(draw: DrawFn, W: number, H: number, scale: number, meta?: Record<string, string>): string {
  const c = document.createElement('canvas');
  c.width = Math.round(W * scale);
  c.height = Math.round(H * scale);
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  draw(ctx, W, H, scale);
  const url = c.toDataURL('image/png');
  return meta ? pngWithMetadata(url, meta) : url;
}

async function copyText(text: string): Promise<boolean> {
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

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Vector SVG of the current chart. The Michel-Lévy colour field is a gradient with stops every 2 nm;
 *  the Raith–Sørensen field is embedded as a high-resolution raster. */
function buildChartSVG(p: ChartParams, rsFieldPNG: string | null): string {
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

// ============================================================================
// 17. STANDALONE PYTHON / MATLAB GENERATORS (synchronised with the current settings)
// ============================================================================
interface CodeParams {
  eng: EngineSettings;
  maxG: number;
  maxD: number;
  maxDn: number;
  sph: SpheruliteParams;
  plateNm: number;
  plateSign: 1 | -1;
  xtal?: { p: XtalParams; stage: number; NA: number; plateNm: number; plateSign: 1 | -1 };
}

/** Python section that redraws the single-crystal conoscopic figure with the same equations as the web tool. */
function xtalPython(x: NonNullable<CodeParams['xtal']>): string {
  const R = xtalRotation(x.p, x.stage);
  const n = principalIndices(x.p);
  const info = opticInfo(x.p);
  const o = orthoState(x.p);
  return `
# --- 6. Single crystal: conoscopic interference figure (exact indicatrix sections)
# ${info.label}; thickness ${x.p.d} um; section path difference ${o.gamma.toFixed(1)} nm at normal incidence; stage ${Math.round(x.stage)} deg
XT_N = np.array([${n.map((v) => v.toFixed(6)).join(', ')}])   # principal indices along crystal X, Y, Z
XT_R = np.array([${R.map((r) => '[' + r.map((v) => v.toFixed(9)).join(', ') + ']').join(',\n                 ')}])   # crystal -> lab (x east, y north, z up)
XT_D, XT_NA, XT_NMAP = ${x.p.d}, ${x.NA}, ${conoIndex(x.p)}   # thickness (um), numerical aperture, index for refraction into the crystal
XT_GP, XT_SIGN = ${x.plateNm}, ${x.plateSign}   # plate retardation (nm); +1 = plate slow axis NE-SW
N2 = 601
ax2 = np.linspace(-1, 1, N2)
X2, Y2 = np.meshgrid(ax2, ax2[::-1])
rho, phi = np.hypot(X2, Y2), np.arctan2(Y2, X2)
sa = XT_NA * np.minimum(rho, 1.0)                  # sin(theta) in air (Abbe sine condition)
sth = sa / XT_NMAP
cth = np.sqrt(1 - sth ** 2)
er = np.stack([cth * np.cos(phi), cth * np.sin(phi), -sth], axis=-1)    # radial unit vector normal to the wave normal
ep = np.stack([-np.sin(phi), np.cos(phi), np.zeros_like(phi)], axis=-1)  # tangential unit vector
a, b = er @ XT_R, ep @ XT_R                        # the same vectors in crystal axes (R^T v)
eta = 1 / XT_N ** 2                                # impermeability tensor diag(1/n^2)
P, Q, S = (a * a * eta).sum(-1), (a * b * eta).sum(-1), (b * b * eta).sum(-1)
mean, rd = (P + S) / 2, np.sqrt(((P - S) / 2) ** 2 + Q ** 2)
nS2, nF2 = 1 / (mean - rd), 1 / (mean + rd)        # squared indices of the slow and fast waves
G = 1000 * XT_D * (np.sqrt(np.maximum(0, nS2 - sa ** 2)) - np.sqrt(np.maximum(0, nF2 - sa ** 2)))
chi = 0.5 * np.arctan2(2 * Q, P - S) + np.pi / 2   # slow vibration direction in the (er, ep) basis
vx = np.cos(chi) * er[..., 0] + np.sin(chi) * ep[..., 0]
vy = np.cos(chi) * er[..., 1] + np.sin(chi) * ep[..., 1]
u = XT_SIGN * 2 * vx * vy / np.maximum(vx ** 2 + vy ** 2, 1e-30)   # u = sin 2(beta) relative to the plate
G = np.minimum(G, 20000)                           # beyond 20 000 nm the colour is a steady high-order white
g_tab = np.arange(0, int(np.ceil(G.max())) + 2, 1.0)
Ca, Cs = lin_comp(g_tab, XT_GP, 1), lin_comp(g_tab, XT_GP, -1)
C0x = lin_comp(np.zeros(1), XT_GP, 0)[0]
pick = lambda C: np.stack([np.interp(G, g_tab, C[:, k]) for k in range(3)], axis=-1)
lin = ((1 - u ** 2)[..., None] * C0x + (0.5 * u * (u + 1))[..., None] * pick(Ca)
       + (0.5 * u * (u - 1))[..., None] * pick(Cs))
cono = encode(lin)
cono[rho > 1] = 1.0
fig2, axc = plt.subplots(figsize=(6, 6.3), dpi=120)
axc.imshow(cono, extent=[-1, 1, -1, 1])
axc.set_title('Conoscopic figure, NA ${x.NA}${x.plateNm ? `, ${x.plateNm} nm plate` : ''}')
axc.set_axis_off()
fig2.text(0.01, 0.01, '${creditLine().replace(/'/g, "\\'")}', fontsize=7, color='0.4')
plt.savefig('conoscopic_figure.png', dpi=300)
`;
}

const fmtArr = (a: number[], perLine = 8, indent = '    ') => {
  const lines: string[] = [];
  for (let i = 0; i < a.length; i += perLine) lines.push(indent + a.slice(i, i + perLine).map((v) => String(v)).join(', '));
  return lines.join(',\n');
};
const matArr = (a: number[], perLine = 8, indent = '    ') => {
  const lines: string[] = [];
  for (let i = 0; i < a.length; i += perLine) lines.push(indent + a.slice(i, i + perLine).map((v) => String(v)).join(' '));
  return lines.join(' ...\n');
};

export function generatePython(c: CodeParams): string {
  const e = c.eng;
  const M = e.colorSpace === 'adobe' ? MATRIX_ADOBE_RGB : MATRIX_SRGB;
  const s = c.sph;
  return `"""
${APP_META.title} — standalone reproduction script (v${APP_META.version})
${APP_META.role}.

Interference colours from first principles after Sørensen (2013), Eur. J. Mineral. 25, 5–10.
Generated with the current settings of the web tool. Requires numpy and matplotlib.

Licence: ${APP_META.license} — ${APP_META.licenseUrl}
${APP_META.licenseNote}
Suggested citation: ${citationText()}
"""
import numpy as np
import matplotlib.pyplot as plt

# --- 1. CIE 1931 2-degree colour-matching functions and D65, 360-830 nm, 5 nm steps
wl = np.arange(360, 835, 5, dtype=float)
xbar = np.array([
${fmtArr(CIE_XBAR)}])
ybar = np.array([
${fmtArr(CIE_YBAR)}])
zbar = np.array([
${fmtArr(CIE_ZBAR)}])
d65 = np.array([
${fmtArr(D65_SPD)}])

# --- 2. Engine settings
ILLUMINANT = '${e.illuminant}'   # 'E' (Sørensen 2013), 'D65', 'A', 'HAL3200', 'BB'
CCT = ${e.cct}                 # K, used when ILLUMINANT == 'BB'
ADAPT = ${e.adapt ? 'True' : 'False'}             # Bradford adaptation of the lamp white to D65 (white balance)
EXPOSURE = ${e.exposure}           # Y of the empty field under parallel polars
TRANSFER = '${e.transfer}'      # 'power' (R' = R**GAMMA, Sørensen) or 'srgb'
GAMMA = ${e.gamma}
PHI, TAU = ${e.phiDeg}, ${e.tauDeg}         # polariser-analyser angle, sample angle (deg)
D_DISP = ${e.dispersion}            # dispersion: dn(l) = dn(589.3)*(1 + D*((589.3/l)**2 - 1))
M_RGB = np.array([${M.map((r) => `[${r.join(', ')}]`).join(',\n                  ')}])  # ${e.colorSpace === 'adobe' ? 'Adobe RGB (1998)' : 'sRGB'}

def planck(l, T):
    return l ** -5 / (np.exp(1.4388e7 / (l * T)) - 1)

S = {'E': np.ones_like(wl), 'D65': d65, 'A': planck(wl, 2856),
     'HAL3200': planck(wl, 3200), 'BB': planck(wl, CCT)}[ILLUMINANT]
Wt = np.vstack([S * xbar, S * ybar, S * zbar])
Wt /= Wt[1].sum()                     # Y of the illuminant = 1
white = Wt.sum(axis=1)
A = np.eye(3)
if ADAPT:
    B = np.array([[0.8951, 0.2664, -0.1614], [-0.7502, 1.7135, 0.0367], [0.0389, -0.0685, 1.0296]])
    d65w = np.array([0.95047, 1.0, 1.08883])
    A = np.linalg.inv(B) @ np.diag((B @ d65w) / (B @ white)) @ B
M = EXPOSURE * M_RGB @ A
f = 1 + D_DISP * ((589.3 / wl) ** 2 - 1)

def encode(lin):
    c = np.clip(lin, 0.0, 1.0)        # clipping keeps first-order white white (Sørensen 2013)
    if TRANSFER == 'power':
        return c ** GAMMA
    return np.where(c <= 0.0031308, 12.92 * c, 1.055 * c ** (1 / 2.4) - 0.055)

def lin_single(G):
    """Eq. (1): L = cos^2(phi) - sin2(tau-phi) sin2(tau) sin^2(pi G/l), integrated to linear RGB."""
    G = np.atleast_1d(np.asarray(G, float))[:, None]
    phi, tau = np.deg2rad(PHI), np.deg2rad(TAU)
    L = np.cos(phi) ** 2 - np.sin(2 * (tau - phi)) * np.sin(2 * tau) * np.sin(np.pi * G * f / wl) ** 2
    return (np.clip(L, 0, 1) @ Wt.T) @ M.T

def lin_comp(Gs, Gp, u):
    """Crossed polars, sample (signed Gs) + plate Gp at 45 deg; u = +1 addition, -1 subtraction, 0 plate only."""
    Gs = np.atleast_1d(np.asarray(Gs, float))[:, None]
    T = np.sin(np.pi * (Gp + u * Gs * f) / wl) ** 2
    return (T @ Wt.T) @ M.T

# --- 3. Michel-Lévy chart (Sørensen Fig. 3) and Raith-Sørensen chart (Fig. 4)
MAX_G, MAX_D, MAX_DN = ${c.maxG}, ${c.maxD}, ${c.maxDn}
G_tab = np.arange(0, int(max(MAX_G, 1000 * MAX_D * MAX_DN)) + 2, 1.0)
lin_tab = lin_single(G_tab)
ml = encode(lin_tab[: MAX_G + 1])
d_ax = np.linspace(0, MAX_D, 400)
dn_ax = np.linspace(0, MAX_DN, 600)
Grs = 1000 * d_ax[:, None] * dn_ax[None, :]
rs = encode(np.stack([np.interp(Grs, G_tab, lin_tab[:, k]) for k in range(3)], axis=-1))

# --- 4. Banded spherulite (exact two-retarder solution, quadratic in u = sin 2theta)
SIGN, DN_MAX, DN_MIN = ${s.sign}, ${s.dnMax}, ${s.dnMin}
THICK, PROFILE, PITCH, PSI0, RADIUS = ${s.d}, '${s.profile}', ${s.pitch}, ${s.phaseDeg}, ${s.R}
GP, PLATE_SIGN = ${c.plateNm}, ${c.plateSign}       # plate retardation (nm); +1 = slow axis NE-SW

def radial_gamma(r):
    nr = np.clip(r / RADIUS, 0, 1)
    d = np.full_like(r, THICK, dtype=float)
    if PROFILE == 'wedge':
        d = THICK * (1 - 0.85 * nr ** 1.4)
    elif PROFILE == 'dome':
        d = THICK * np.sqrt(np.maximum(0, 1 - 0.75 * nr ** 2))
    elif PROFILE == 'stepped':
        d = THICK * (1 - np.minimum(3, np.floor(nr * 4)) * 0.2)
    psi = np.pi * r / PITCH + np.deg2rad(PSI0)
    dn = SIGN * (DN_MAX * np.sin(psi) ** 2 + DN_MIN * np.cos(psi) ** 2)
    return 1000 * d * dn                 # signed: > 0 means slow axis radial

r_tab = np.linspace(0, RADIUS, 2000)
g_tab = radial_gamma(r_tab)
C_add, C_sub = lin_comp(g_tab, GP, 1), lin_comp(g_tab, GP, -1)
C0 = lin_comp(np.zeros(1), GP, 0)[0]
N = 700
ax = np.linspace(-1.12 * RADIUS, 1.12 * RADIUS, N)
X, Y = np.meshgrid(ax, ax[::-1])
r = np.hypot(X, Y)
u = PLATE_SIGN * np.where(r > 0, 2 * X * Y / np.maximum(r ** 2, 1e-12), 0.0)
interp = lambda C: np.stack([np.interp(np.minimum(r, RADIUS), r_tab, C[:, k]) for k in range(3)], axis=-1)
lin = ((1 - u ** 2)[..., None] * C0 + (0.5 * u * (u + 1))[..., None] * interp(C_add)
       + (0.5 * u * (u - 1))[..., None] * interp(C_sub))
lin[r > RADIUS] = C0
sph = encode(lin)

# --- 5. Figures
fig, axs = plt.subplots(1, 3, figsize=(18, 5.5), dpi=120)
axs[0].imshow(np.tile(ml[None], (300, 1, 1)), extent=[0, MAX_G, 0, MAX_D], aspect='auto', origin='lower')
for dn in [0.005, 0.01, 0.015, 0.02, 0.025, 0.03, 0.035, 0.04, 0.045, 0.05, 0.06, 0.08, 0.1, 0.14, 0.2]:
    axs[0].plot([0, 1000 * MAX_D * dn], [0, MAX_D], 'k-', lw=0.7, alpha=0.7)
axs[0].set_xlim(0, MAX_G); axs[0].set_ylim(0, MAX_D)
axs[0].set_xlabel('Path difference Γ (nm)'); axs[0].set_ylabel('Thickness d (µm)')
axs[0].set_title('Michel-Lévy chart')
axs[1].imshow(rs, extent=[0, MAX_DN, 0, MAX_D], aspect='auto', origin='lower')
axs[1].set_xlabel('Birefringence Δn'); axs[1].set_ylabel('Thickness d (µm)')
axs[1].set_title('Raith-Sørensen chart')
axs[2].imshow(sph, extent=[ax[0], ax[-1], ax[0], ax[-1]])
axs[2].set_xlabel('x (µm)'); axs[2].set_ylabel('y (µm)')
axs[2].set_title(f'Banded spherulite, plate {GP} nm')
fig.text(0.005, 0.005, '${creditLine().replace(/'/g, "\\'")}', fontsize=7, color='0.4')
plt.tight_layout(rect=(0, 0.02, 1, 1))
plt.savefig('interference_colours.png', dpi=300)
${c.xtal ? xtalPython(c.xtal) : ''}plt.show()
`;
}

export function generateMatlab(c: CodeParams): string {
  const e = c.eng;
  const M = e.colorSpace === 'adobe' ? MATRIX_ADOBE_RGB : MATRIX_SRGB;
  const s = c.sph;
  const S =
    e.illuminant === 'E'
      ? 'ones(size(wl))'
      : e.illuminant === 'D65'
        ? 'd65'
        : `planck(wl, ${e.illuminant === 'A' ? 2856 : e.illuminant === 'HAL3200' ? 3200 : e.cct})`;
  const prof =
    s.profile === 'wedge'
      ? 'THICK * (1 - 0.85 * nr.^1.4)'
      : s.profile === 'dome'
        ? 'THICK * sqrt(max(0, 1 - 0.75 * nr.^2))'
        : s.profile === 'stepped'
          ? 'THICK * (1 - min(3, floor(nr * 4)) * 0.2)'
          : 'THICK * ones(size(nr))';
  const encLine =
    e.transfer === 'power'
      ? `enc = @(x) min(max(x, 0), 1) .^ ${e.gamma};`
      : `clip01 = @(x) min(max(x, 0), 1);\nenc = @(x) (clip01(x) <= 0.0031308) .* 12.92 .* clip01(x) + (clip01(x) > 0.0031308) .* (1.055 * clip01(x) .^ (1/2.4) - 0.055);`;
  return `% ${APP_META.title} — standalone reproduction script (v${APP_META.version})
% ${APP_META.role}.
% Interference colours from first principles after Sorensen (2013), Eur. J. Mineral. 25, 5-10.
% Licence: ${APP_META.license} - ${APP_META.licenseUrl}
% ${APP_META.licenseNote}
% Suggested citation: ${citationText()}
% Runs in MATLAB R2016b+ (implicit expansion) and GNU Octave.
clear; clc; close all;

%% 1. CIE 1931 2-degree CMFs and D65 (360:5:830 nm)
wl = (360:5:830)';
xbar = [ ...
${matArr(CIE_XBAR)}]';
ybar = [ ...
${matArr(CIE_YBAR)}]';
zbar = [ ...
${matArr(CIE_ZBAR)}]';
d65 = [ ...
${matArr(D65_SPD)}]';

%% 2. Engine settings
planck = @(l, T) l.^-5 ./ (exp(1.4388e7 ./ (l * T)) - 1);
S = ${S};                 % illuminant: ${e.illuminant}
Wt = [S .* xbar, S .* ybar, S .* zbar];   % 95 x 3
Wt = Wt / sum(Wt(:, 2));                  % Y of the illuminant = 1
white = sum(Wt, 1)';
M_RGB = [${M.map((r) => r.join(' ')).join('; ')}];  % ${e.colorSpace === 'adobe' ? 'Adobe RGB (1998)' : 'sRGB'}
A = eye(3);
${e.adapt ? `B = [0.8951 0.2664 -0.1614; -0.7502 1.7135 0.0367; 0.0389 -0.0685 1.0296];
A = B \\ diag((B * [0.95047; 1; 1.08883]) ./ (B * white)) * B;   % Bradford white balance` : '% (no chromatic adaptation)'}
M = ${e.exposure} * M_RGB * A;
f = 1 + ${e.dispersion} * ((589.3 ./ wl).^2 - 1);   % dispersion of birefringence
phi = deg2rad(${e.phiDeg}); tau = deg2rad(${e.tauDeg});
${encLine}

% Eq. (1) single retarder -> linear RGB (N x 3)
linSingle = @(G) (min(max(cos(phi)^2 - sin(2*(tau - phi)) * sin(2*tau) * sin(pi * (G(:) * f') ./ wl').^2, 0), 1) * Wt) * M.';
% crossed polars, sample (signed Gs) + plate Gp at 45 deg; u = +1 add, -1 subtract, 0 plate only
linComp = @(Gs, Gp, u) (sin(pi * (Gp + u * Gs(:) * f') ./ wl').^2 * Wt) * M.';

%% 3. Michel-Levy and Raith-Sorensen charts
MAX_G = ${c.maxG}; MAX_D = ${c.maxD}; MAX_DN = ${c.maxDn};
Gtab = (0:ceil(max(MAX_G, 1000 * MAX_D * MAX_DN)) + 1)';
LT = linSingle(Gtab);
ml = enc(LT(1:MAX_G + 1, :));
d_ax = linspace(0, MAX_D, 400)'; dn_ax = linspace(0, MAX_DN, 600);
Grs = 1000 * d_ax * dn_ax;
rs = zeros([size(Grs), 3]);
for k = 1:3, rs(:, :, k) = reshape(interp1(Gtab, LT(:, k), Grs(:)), size(Grs)); end
rs = enc(rs);

%% 4. Banded spherulite (exact, quadratic in u = sin 2theta)
SIGN = ${s.sign}; DN_MAX = ${s.dnMax}; DN_MIN = ${s.dnMin}; THICK = ${s.d};
PITCH = ${s.pitch}; PSI0 = deg2rad(${s.phaseDeg}); RADIUS = ${s.R};
GP = ${c.plateNm}; PLATE_SIGN = ${c.plateSign};
r_tab = linspace(0, RADIUS, 2000)'; nr = r_tab / RADIUS;
d_r = ${prof};
psi = pi * r_tab / PITCH + PSI0;
g_tab = 1000 * d_r .* SIGN .* (DN_MAX * sin(psi).^2 + DN_MIN * cos(psi).^2);
Cadd = linComp(g_tab, GP, 1); Csub = linComp(g_tab, GP, -1); C0 = linComp(0, GP, 0);
N = 700; ax = linspace(-1.12 * RADIUS, 1.12 * RADIUS, N);
[X, Y] = meshgrid(ax, fliplr(ax));
r = hypot(X, Y);
u = PLATE_SIGN * 2 * X .* Y ./ max(r.^2, 1e-12);
img = zeros(N, N, 3);
for k = 1:3
    a = interp1(r_tab, Cadd(:, k), min(r, RADIUS));
    s = interp1(r_tab, Csub(:, k), min(r, RADIUS));
    ch = (1 - u.^2) * C0(k) + 0.5 * u .* (u + 1) .* a + 0.5 * u .* (u - 1) .* s;
    ch(r > RADIUS) = C0(k);
    img(:, :, k) = ch;
end
img = enc(img);

%% 5. Figures
figure('Position', [50 50 1600 480]);
subplot(1, 3, 1);
image([0 MAX_G], [0 MAX_D], repmat(reshape(ml, 1, [], 3), 300, 1, 1)); axis xy; hold on;
for dn = [0.005 0.01 0.015 0.02 0.025 0.03 0.035 0.04 0.045 0.05 0.06 0.08 0.1 0.14 0.2]
    plot([0 1000 * MAX_D * dn], [0 MAX_D], 'k-', 'LineWidth', 0.6);
end
xlim([0 MAX_G]); ylim([0 MAX_D]);
xlabel('Path difference \\Gamma (nm)'); ylabel('Thickness d (\\mum)'); title('Michel-Levy chart');
subplot(1, 3, 2);
image([0 MAX_DN], [0 MAX_D], rs); axis xy;
xlabel('Birefringence \\Deltan'); ylabel('Thickness d (\\mum)'); title('Raith-Sorensen chart');
subplot(1, 3, 3);
image([ax(1) ax(end)], [ax(end) ax(1)], img); axis xy image;
xlabel('x (\\mum)'); ylabel('y (\\mum)'); title(sprintf('Banded spherulite, plate %g nm', GP));
annotation('textbox', [0 0 1 0.04], 'String', '${creditLine().replace(/'/g, "''")}', 'EdgeColor', 'none', 'FontSize', 7, 'Color', [0.4 0.4 0.4], 'Interpreter', 'none');
print('-dpng', '-r300', 'interference_colours.png');
% The single-crystal conoscopic figure is reproduced in the Python version of this script.
`;
}

// ============================================================================
// 18. INTERFACE STYLE — "crossed polars"
//     The chrome is strictly achromatic (neutral greys): between crossed polars the field is dark and
//     colour appears only where there is a crystal. Every colour on the page is computed interference
//     colour. Display face: Old Standard TT, modelled on 19th-century scientific printing (the
//     Michel-Lévy chart dates from 1888); everything else uses the device's system font.
// ============================================================================
const DISPLAY = '"Old Standard TT","Century Schoolbook","Bodoni 72",Georgia,"Times New Roman",serif';
const STYLE = `
@import url('https://fonts.googleapis.com/css2?family=Old+Standard+TT:ital,wght@0,400;0,700;1,400&display=swap');
.pom{--field:#141414;--bench:#1d1d1d;--bench2:#282828;--rule:#353535;--ink:#f2f2f2;--ash:#ababab;--dim:#7d7d7d;--inv:#141414;
  background:var(--field);color:var(--ink);font:14px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
  min-height:100vh;display:flex;flex-direction:column;-webkit-font-smoothing:antialiased;-webkit-text-size-adjust:100%}
.pom[data-theme=light]{--field:#ffffff;--bench:#f5f5f5;--bench2:#ebebeb;--rule:#d6d6d6;--ink:#161616;--ash:#565656;--dim:#8c8c8c;--inv:#ffffff}
.pom *,.pom *::before,.pom *::after{box-sizing:border-box}
.pom-serif{font-family:${DISPLAY}}
.pom-num{font-variant-numeric:tabular-nums}
.pom-ash{color:var(--ash)}
.pom button,.pom select,.pom input{font:inherit}
.pom :focus-visible{outline:2px solid var(--ink);outline-offset:2px;border-radius:4px}
.pom a{color:inherit;text-underline-offset:3px}

.pom-top{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:20px 20px 0}
.pom-title{font-family:${DISPLAY};font-size:clamp(20px,2.5vw,28px);line-height:1.15;font-weight:700;margin:0}
.pom-by{font-size:13px;color:var(--ash);margin:5px 0 0}
.pom-icon{appearance:none;display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;flex:none;border-radius:50%;border:1px solid var(--rule);background:none;color:var(--ink);cursor:pointer}
.pom-icon:hover{background:var(--bench2)}
.pom-tabs{position:sticky;top:0;z-index:20;display:flex;gap:24px;overflow-x:auto;padding:12px 20px 0;background:var(--field);border-bottom:1px solid var(--rule);scrollbar-width:none}
.pom-tabs::-webkit-scrollbar{display:none}
.pom-tab{appearance:none;background:none;border:0;border-bottom:2px solid transparent;margin-bottom:-1px;color:var(--ash);font-size:15px;padding:8px 0 11px;cursor:pointer;white-space:nowrap}
.pom-tab:hover{color:var(--ink)}
.pom-tab[aria-selected=true]{color:var(--ink);border-bottom-color:var(--ink);font-weight:600}

.pom-wedge{position:relative;margin:26px 20px 0;touch-action:none;cursor:ew-resize;user-select:none;-webkit-user-select:none;border-radius:3px}
.pom-wedge canvas{display:block;width:100%;height:60px;border-radius:3px}
.pom-wipe{animation:pom-wipe 1.2s cubic-bezier(.2,.7,.1,1) both}
@keyframes pom-wipe{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
.pom-lens{position:absolute;top:50%;width:76px;height:76px;margin:-38px 0 0 -38px;border-radius:50%;border:2px solid var(--ink);box-shadow:0 0 0 3px var(--field),0 10px 26px rgba(0,0,0,.5);pointer-events:none}
@media(max-width:560px){.pom-lens{width:58px;height:58px;margin:-29px 0 0 -29px}.pom-wedge canvas{height:48px}}
.pom-orders{position:relative;height:24px;margin:5px 20px 0;font-family:${DISPLAY};font-size:15px;color:var(--ash)}
.pom-orders span{position:absolute;top:3px;transform:translateX(-50%)}
.pom-orders i{position:absolute;top:0;width:1px;height:7px;background:var(--dim)}
.pom-read{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:6px 28px;padding:4px 20px 18px;border-bottom:1px solid var(--rule)}
.pom-read h2{font-family:${DISPLAY};font-size:clamp(26px,3.6vw,40px);line-height:1.1;margin:0;font-weight:400;font-style:italic}
.pom-stats{display:flex;flex-wrap:wrap;align-items:center;gap:4px 22px;font-size:14px;color:var(--ash)}
.pom-stats b{color:var(--ink);font-weight:600;font-variant-numeric:tabular-nums}

.pom-main{flex:1;display:grid;grid-template-columns:minmax(0,1fr)}
.pom-stage{order:1;padding:6px 20px 30px;min-width:0}
.pom-rail{order:2;border-top:1px solid var(--rule)}
.pom-main.one{grid-template-columns:minmax(0,1fr)}
@media(min-width:1024px){
  .pom-main{grid-template-columns:330px minmax(0,1fr)}
  .pom-rail{order:0;border-top:0;border-right:1px solid var(--rule)}
}
.pom-sec{border-bottom:1px solid var(--rule)}
.pom-sec-h{display:flex;align-items:center;gap:8px;padding:14px 20px}
.pom-sec-t{appearance:none;flex:1;display:flex;align-items:center;justify-content:space-between;gap:8px;background:none;border:0;padding:0;color:var(--ink);cursor:pointer;text-align:left}
.pom-sec-t span{font-family:${DISPLAY};font-size:19px;font-weight:700;line-height:1.2}
.pom-chev{transition:transform .18s;color:var(--ash)}
.pom-sec-t[aria-expanded=true] .pom-chev{transform:rotate(180deg)}
.pom-sec-sum{font-size:12.5px;color:var(--ash);padding:0 20px 14px;margin-top:-8px}
.pom-sec-b{padding:2px 20px 22px;display:grid;gap:17px}

.pom-lab{display:flex;align-items:center;gap:7px;font-size:13px;color:var(--ash)}
.pom-ftop{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:2px}
.pom-numbox{display:flex;align-items:baseline;gap:4px;font-size:13px;color:var(--ash)}
.pom-numbox input{width:70px;background:none;border:0;border-bottom:1px solid var(--rule);border-radius:0;color:var(--ink);font-size:14px;font-variant-numeric:tabular-nums;text-align:right;padding:1px 2px;-moz-appearance:textfield}
.pom-numbox input::-webkit-outer-spin-button,.pom-numbox input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
.pom-numbox input:focus{outline:none;border-bottom-color:var(--ink)}
.pom-range{-webkit-appearance:none;appearance:none;display:block;width:100%;height:24px;background:none;cursor:pointer;margin:0}
.pom-range::-webkit-slider-runnable-track{height:2px;background:var(--rule)}
.pom-range::-moz-range-track{height:2px;background:var(--rule)}
.pom-range::-webkit-slider-thumb{-webkit-appearance:none;width:18px;height:18px;border-radius:50%;background:var(--ink);margin-top:-8px;border:3px solid var(--field)}
.pom-range::-moz-range-thumb{width:12px;height:12px;border-radius:50%;background:var(--ink);border:3px solid var(--field)}
.pom-hint{font-size:12px;color:var(--dim);margin-top:1px}
.pom-choice{display:grid;border:1px solid var(--rule);border-radius:8px;overflow:hidden}
.pom-choice button{appearance:none;background:none;border:0;border-left:1px solid var(--rule);color:var(--ash);font-size:13px;line-height:1.25;padding:7px 8px;cursor:pointer;text-align:center}
.pom-choice button:first-child{border-left:0}
.pom-choice button:hover{color:var(--ink);background:var(--bench)}
.pom-choice button[aria-checked=true]{background:var(--ink);color:var(--inv);font-weight:600}
.pom-choice small{display:block;font-size:11.5px;font-weight:400;opacity:.78}
.pom-select{display:block;width:100%;background:var(--bench);border:1px solid var(--rule);border-radius:8px;color:var(--ink);font-size:13.5px;padding:8px 10px}
.pom-check{display:flex;align-items:center;gap:8px;font-size:13.5px;cursor:pointer}
.pom-check input{accent-color:var(--ink);width:15px;height:15px;flex:none;margin:0}
.pom-btn{appearance:none;display:inline-flex;align-items:center;gap:6px;border:1px solid var(--rule);background:none;color:var(--ink);border-radius:8px;font-size:13px;padding:7px 12px;cursor:pointer;white-space:nowrap}
.pom-btn:hover{background:var(--bench2)}
.pom-rail .pom-btn{white-space:normal;text-align:left}
.pom-btn[data-primary=true]{background:var(--ink);color:var(--inv);border-color:var(--ink);font-weight:600}
.pom-btn[data-primary=true]:hover{opacity:.88}
.pom-btn:disabled{opacity:.4;cursor:default}
.pom-chip{appearance:none;border:1px solid var(--rule);background:none;color:var(--ash);border-radius:999px;font-size:12.5px;padding:3px 10px;cursor:pointer}
.pom-chip:hover{color:var(--ink);border-color:var(--dim)}
.pom-chip[aria-pressed=true]{background:var(--ink);color:var(--inv);border-color:var(--ink)}

.pom-info{appearance:none;position:relative;display:inline-flex;align-items:center;justify-content:center;width:17px;height:17px;flex:none;padding:0;border-radius:50%;border:1px solid var(--dim);background:none;color:var(--ash);font-family:${DISPLAY};font-style:italic;font-weight:400;font-size:12.5px;line-height:1;cursor:pointer}
.pom-info::before{content:"";position:absolute;inset:-9px}
.pom-info:hover,.pom-info[aria-expanded=true]{background:var(--ink);border-color:var(--ink);color:var(--inv)}
.pom-pop{position:fixed;z-index:70;width:min(310px,calc(100vw - 20px));background:var(--bench);border:1px solid var(--rule);border-radius:10px;padding:13px 15px 9px;font-size:13px;line-height:1.5;color:var(--ink);box-shadow:0 14px 36px rgba(0,0,0,.4);animation:pom-fade .12s ease-out;text-align:left;font-style:normal;font-weight:400;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;letter-spacing:0;white-space:normal}
.pom-pop strong{display:block;font-family:${DISPLAY};font-size:17px;line-height:1.25;margin-bottom:5px}
.pom-pop p{margin:0 0 6px;color:var(--ash)}
@keyframes pom-fade{from{opacity:0;transform:translateY(-3px)}to{opacity:1;transform:none}}

.pom-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 16px;margin:24px 0 10px}
.pom-h{display:flex;align-items:center;gap:9px;font-family:${DISPLAY};font-size:23px;line-height:1.2;font-weight:700;margin:0}
.pom-tools{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.pom-p{font-size:13.5px;color:var(--ash);margin:0 0 10px;max-width:74ch}
.pom-strip{display:flex;align-items:flex-start;gap:12px;overflow-x:auto;padding:3px 3px 12px}
.pom-grp{flex:none;align-self:flex-start;height:56px;writing-mode:vertical-rl;transform:rotate(180deg);text-align:center;font-size:11.5px;line-height:1.15;color:var(--dim);max-width:30px}
.pom-spec{appearance:none;flex:none;display:flex;flex-direction:column;align-items:stretch;width:112px;background:none;border:0;padding:0;color:var(--ink);text-align:left;cursor:pointer}
.pom-spec .sw{display:block;height:56px;border-radius:6px;border:1px solid var(--rule)}
.pom-spec canvas.sw{width:72px;height:72px;border:0;border-radius:50%;align-self:flex-start}
.pom-spec[aria-pressed=true] .sw{outline:2px solid var(--ink);outline-offset:2px}
.pom-spec .nm{display:block;font-size:13px;line-height:1.25;margin-top:7px}
.pom-spec .dn{display:block;font-size:12px;color:var(--ash);font-variant-numeric:tabular-nums}
.pom-card{background:var(--bench);border-radius:10px;padding:14px 16px;margin:4px 0 0}
.pom-card h4{font-family:${DISPLAY};font-size:19px;line-height:1.2;margin:0}
.pom-cells{display:grid;grid-template-columns:repeat(auto-fit,minmax(128px,1fr));column-gap:18px;border-top:1px solid var(--rule);margin-top:12px}
.pom-cell{padding:9px 0;border-bottom:1px solid var(--rule);font-size:14px;min-width:0}
.pom-cell span{display:block;font-size:12px;color:var(--ash)}
.pom-cell b{font-weight:600;font-variant-numeric:tabular-nums}
.pom-sw3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.pom-sw3 .c{height:48px;border-radius:6px;border:1px solid var(--rule)}
.pom-sw3 span{display:block;font-size:12px;color:var(--ash);margin-top:5px}
.pom-sw3 b{display:block;font-size:13.5px;font-weight:600;font-variant-numeric:tabular-nums}
.pom-plot{position:relative}
.pom-plot canvas{display:block;width:100%;height:auto}
.pom-plot canvas.ov{position:absolute;left:0;top:0;pointer-events:none}
.pom-tip{position:absolute;z-index:5;pointer-events:none;background:var(--bench);border:1px solid var(--rule);border-radius:8px;padding:6px 9px;font-size:12px;line-height:1.4;white-space:nowrap;box-shadow:0 8px 20px rgba(0,0,0,.35);font-variant-numeric:tabular-nums}
.pom-tip i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px;vertical-align:-1px;border:1px solid var(--rule)}
.pom-note{display:flex;gap:8px;font-size:12.5px;color:var(--ash);background:var(--bench);border-radius:8px;padding:9px 11px}
.pom-drop{display:flex;align-items:center;justify-content:center;min-height:150px;border:1px dashed var(--dim);border-radius:10px;overflow:hidden;color:var(--ash);font-size:13.5px;text-align:center}
.pom-table{width:100%;border-collapse:collapse;font-size:13.5px}
.pom-table th{font-weight:500;color:var(--ash);text-align:left;padding:6px 12px 6px 0;border-bottom:1px solid var(--rule);white-space:nowrap}
.pom-table td{padding:9px 12px 9px 0;border-bottom:1px solid var(--rule);font-variant-numeric:tabular-nums}
.pom-link{appearance:none;background:none;border:0;padding:0;color:var(--ink);text-decoration:underline;text-underline-offset:3px;cursor:pointer;font-size:13px}
.pom-prose{max-width:70ch;font-size:15px;line-height:1.62}
.pom-prose h3{font-family:${DISPLAY};font-size:22px;line-height:1.25;margin:26px 0 8px}
.pom-prose p,.pom-prose li{color:var(--ash);margin:0 0 10px}
.pom-prose ul,.pom-prose ol{padding-left:20px;margin:0 0 10px}
.pom-prose em.eq{font-family:${DISPLAY};color:var(--ink);font-size:16px;white-space:nowrap}
@media(max-width:620px){.pom-prose em.eq-wrap{white-space:normal}.pom-prose em.eq-wrap>span{white-space:nowrap}}
.pom-code{background:var(--bench);border-radius:10px;padding:14px;font:12px/1.55 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;overflow:auto;max-height:440px;margin:0;color:var(--ink)}
.pom-shade{position:fixed;inset:0;z-index:80;background:rgba(0,0,0,.74);display:flex;align-items:center;justify-content:center;padding:16px}
.pom-dialog{background:var(--bench);border:1px solid var(--rule);border-radius:14px;width:100%;max-width:920px;max-height:90vh;overflow:auto;padding:18px}
.pom-foot{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px 20px;border-top:1px solid var(--rule);padding:14px 20px;font-size:12.5px;color:var(--ash)}
.pom-details summary{cursor:pointer;font-size:14px;color:var(--ash);padding:6px 0}
.pom-btnrow{display:flex;flex-wrap:wrap;gap:6px}
.pom-dl{display:grid;grid-template-columns:minmax(120px,max-content) minmax(0,1fr);gap:10px 22px;margin:0;max-width:92ch}
.pom-dl dt{font-family:${DISPLAY};font-size:16.5px;font-weight:700;line-height:1.35;color:var(--ink)}
.pom-dl dd{margin:0;font-size:14px;line-height:1.55;color:var(--ash);padding-bottom:10px;border-bottom:1px solid var(--rule)}
@media(max-width:620px){.pom-dl{grid-template-columns:minmax(0,1fr);gap:2px}.pom-dl dd{margin-bottom:10px}}
.pom-details summary:hover{color:var(--ink)}
@media(prefers-reduced-motion:reduce){.pom *{animation:none!important;transition:none!important}}
`;

// ============================================================================
// 19. INFO-BUTTON TEXTS: what each option is, and what it does
// ============================================================================
const INFO: Record<string, { t: string; b: string }> = {
  wedge: { t: 'The crystal wedge', b: 'A wedge of crystal gets thicker from left to right, so its path difference Γ grows steadily. Between crossed polars each Γ gives one interference colour.\nDrag the lens, or use the arrow keys, to pick a colour. The charts and readouts follow.' },
  gamma: { t: 'Path difference Γ', b: 'How far the slow ray lags behind the fast ray after crossing the crystal, in nanometres: Γ = thickness × birefringence.\nΓ alone decides the interference colour.' },
  thickness: { t: 'Thickness d', b: 'Thickness of the crystal or section in micrometres. A standard rock thin section is 30 µm.\nThicker samples give a larger path difference and therefore higher-order colours.' },
  dn: { t: 'Birefringence Δn', b: 'The difference between the largest and smallest refractive index seen in this section. It is a property of the material and its orientation.\nHere it is worked out as Δn = Γ ÷ (1000 × d).' },
  order: { t: 'Interference order', b: 'Colours repeat, paler each time, as Γ grows. Each repeat is an order: I up to 551 nm, II up to 1102 nm, and so on.\nThe boundaries sit at the violet “sensitive tint”.' },
  specimens: { t: 'Specimens', b: 'Reference crystals and minerals with well-established optical constants (nominal values near 589 nm).\nChoosing one sets its birefringence and a typical thickness and marks it on the chart. Natural minerals vary with composition, so check values against your own reference for precise work.' },
  specD: { t: 'Specimen thickness', b: 'Change the thickness while the birefringence stays fixed, to see how this crystal’s colour climbs through the orders as it gets thicker.' },
  chartType: { t: 'Chart type', b: 'Michel-Lévy: colour against path difference and thickness, with diagonal lines of constant birefringence. This is the classic chart.\nRaith–Sørensen: colour directly against birefringence and thickness, so there are no lines to follow.' },
  chart: { t: 'Reading the chart', b: 'Click or drag to select a point; hover to read values. With the chart focused, the arrow keys move the selection (hold Shift for bigger steps).\nOn the Michel-Lévy chart, follow the diagonal line through your point to the edge to read Δn.' },
  maxG: { t: 'Largest path difference', b: 'The right-hand end of the chart and the wedge. 2500 nm covers orders I to V; raise it for very birefringent crystals such as calcite.' },
  maxDn: { t: 'Largest birefringence', b: 'The right-hand end of the Raith–Sørensen chart. 0.06 suits most rock-forming minerals.' },
  maxD: { t: 'Largest thickness', b: 'The top of the thickness axis. 50 µm suits thin sections; raise it for thick plates or ice sections.' },
  dnLines: { t: 'Δn lines', b: 'Diagonal lines of constant birefringence on the Michel-Lévy chart, labelled along the top and right edges.' },
  orderMarks: { t: 'Order markers', b: 'Roman numerals and dots under the chart that mark the interference orders, separated every 551 nm.' },
  line30: { t: '30 µm line', b: 'A dashed line at the standard thin-section thickness, so you can read colours for a normal section at a glance.' },
  compAid: { t: 'Compensator aid', b: 'Shows the colours you should see after sliding in a compensator plate, when it adds to or subtracts from the selected point.\nCompare these with what you see in the microscope to find the interference order.' },
  overlays: { t: 'Mineral Δn ranges', b: 'Shades the range of birefringence for common minerals on the chart. Typical textbook ranges; check against your reference tables.' },
  engine: { t: 'Colour engine', b: 'How spectra are turned into screen colours. The defaults reproduce Sørensen’s published chart, so most people never need to change them.\nOpen this to model your own lamp or camera, or to explore polariser angles and dispersion.' },
  sorensen: { t: 'Sørensen defaults', b: 'Resets every colour-engine setting to the published method: equal-energy light, Adobe RGB, γ = 0.5, crossed polars with the sample at 45°.' },
  light: { t: 'Light source', b: 'The lamp spectrum. Equal-energy is the paper’s assumption. Halogen 3200 K is a typical microscope lamp; D65 suits a daylight filter or LED.' },
  wb: { t: 'White balance', b: 'Your eye and most cameras adapt to the lamp colour, so a warm halogen lamp still looks white. Switch this on to mimic that adaptation.' },
  rgb: { t: 'RGB space', b: 'The set of screen primaries colours are converted to. Adobe RGB matches the paper. sRGB is what ordinary monitors and phone screens use, so it is the accurate choice for most displays and for comparing with photos.' },
  transfer: { t: 'Transfer curve', b: 'How linear light is turned into screen brightness. “Power γ” follows the paper; “sRGB curve” is the standard for screens and photographs.' },
  gammaExp: { t: 'Gamma γ', b: 'The exponent of the power curve. 0.5 reproduces the paper; 1 shows linear values, which look darker and more contrasty.' },
  exposure: { t: 'Exposure k', b: 'Overall brightness, like camera exposure. At 1 an empty field under parallel polars is exactly full white.' },
  phi: { t: 'Polars angle φ', b: 'The angle between polariser and analyser. 90° is crossed polars, the normal setting; 0° is parallel polars, which shows the complementary colours.' },
  tau: { t: 'Sample angle τ', b: 'The angle between the polariser and the crystal’s vibration direction. 45° is brightest; at 0° the crystal goes dark (extinction).' },
  disp: { t: 'Birefringence dispersion D', b: 'Lets Δn change with wavelength. 0 gives normal colours. Large positive or negative values reproduce the “anomalous” blues and browns of minerals such as chlorite.' },
  selected: { t: 'Selected point', b: 'The point picked on the wedge or chart. Type exact values for Γ and d here; Δn is calculated from them.' },
  withPlate: { t: 'With the plate', b: 'The colour of the selected point with a compensator plate inserted: on the left where the plate subtracts, on the right where it adds.' },
  clipping: { t: 'Why clipping matters', b: 'Linear red rises above the screen’s maximum through first-order white and yellow. Clipping it before the transfer curve keeps first-order white white instead of grey.' },
  png: { t: 'PNG image', b: 'A picture file at the chosen resolution. Your settings and the credit line are printed under the figure and stored inside the file.' },
  svg: { t: 'SVG vector file', b: 'A drawing whose axes, lines and text stay editable in Inkscape or Illustrator, for journal figures.' },
  csv: { t: 'Colour table', b: 'A spreadsheet-ready table with one row per nanometre: path difference, order, linear and screen RGB, and hex colour. Useful for image analysis.' },
  exports: { t: 'Export formats', b: 'PNG: a picture at the chosen resolution, with your settings and credit printed underneath and stored in the file.\nSVG: a drawing whose axes, lines and text stay editable in Inkscape or Illustrator.\nColour table (CSV): one row per nanometre with order, RGB and hex colour, for spreadsheets and image analysis.' },
  exportBg: { t: 'Export background', b: 'Background of exported figures. “Match screen” follows the theme; “White background” suits journals and slides; “Dark surround” suits screens.' },
  pngRes: { t: 'PNG resolution', b: 'Multiplies the pixel size of exported images. Use 3× or 4× for print.' },
  footSet: { t: 'Engine settings under the figure', b: 'Prints the settings used under each figure, so anyone can reproduce it.' },
  footCred: { t: 'Credit line', b: 'Prints the tool name, author and licence under each figure. Figures are public domain (CC0), so the line is optional.' },
  marker: { t: 'Selection marker', b: 'Includes the crosshair and compensator aid in exported charts. Switch off for a clean reference chart.' },
  preset: { t: 'Spherulite presets', b: 'Starting values for some well-studied banded and non-banded spherulites. They are illustrative: real birefringence and thickness depend on your material and how it crystallised.' },
  sign: { t: 'Optical sign', b: 'Positive: the larger refractive index lies along the radius. Negative: it lies around the circumference. The sign decides which quadrants turn blue or yellow with a plate.' },
  dnEdge: { t: '|Δn| edge-on', b: 'The largest birefringence, reached where the twisting lamellae are seen edge-on. Sets the brightest colours in each band.' },
  dnFlat: { t: 'Δn flat-on', b: 'The birefringence where lamellae lie flat. At 0 the bands go fully dark; a negative value flips the optical sign inside each band, as in polyethylene.' },
  pitch: { t: 'Band spacing P', b: 'The distance between neighbouring bands, in micrometres: half of one full twist of the lamellae. Measure it on your micrograph.' },
  sphD: { t: 'Film thickness d', b: 'Thickness of the spherulite film. Together with Δn it sets the path difference: Γ = 1000 × d × Δn.' },
  radius: { t: 'Radius R', b: 'Size of the spherulite. It sets the scale bar and how many bands fit.' },
  phase: { t: 'Phase ψ₀', b: 'The lamella tilt at the centre. Changing it slides the whole ring pattern in or out.' },
  profile: { t: 'Thickness profile', b: 'How thickness changes from centre to rim: flat film, thinning rim (wedge), dome, or terraced steps.' },
  plate: { t: 'Compensator plate', b: 'An extra retarder slid into the microscope. A full-wave plate (530–551 nm) turns the dark cross violet and makes opposite quadrants blue or yellow, which reveals the optical sign.' },
  plateAxis: { t: 'Plate slow axis γ′', b: 'The direction of the plate’s slow ray. Rotating the plate from NE–SW to NW–SE swaps the blue and yellow quadrants.' },
  view: { t: 'View', b: 'Single view shows one image with a movable probe. Plate comparison shows the same spherulite with the plate both ways round and without it, side by side.' },
  probe: { t: 'Probe', b: 'Click or drag on the spherulite to move the probe. The readouts give the local thickness, birefringence, path difference and colour at that spot.' },
  radial: { t: 'Radial profile', b: 'Path difference from centre to rim, with colour strips for the diagonals where the radius is parallel or perpendicular to the plate’s slow axis. Pink dashes mark the order boundaries.' },
  loadImg: { t: 'Load a micrograph', b: 'Open a crossed-polar photograph from your device. It stays in your browser and is not uploaded anywhere.\nThen click a uniform area of a grain to sample its colour.' },
  slots: { t: 'Observations A and B', b: 'A is the colour without a plate. B is the same spot with the plate inserted where it adds. Two observations usually settle which order the colour belongs to.' },
  sampleR: { t: 'Sample radius', b: 'Averages the pixels in a small square around your click, to smooth out noise. 3–5 px suits most photographs.' },
  camera: { t: 'Camera-matching settings', b: 'Switches the colour engine to sRGB with white balance, so computed colours are comparable with ordinary photographs.' },
  searchMax: { t: 'Search range', b: 'The largest path difference considered. Keep it close to what is plausible for your sample to avoid false matches in high orders.' },
  kL: { t: 'Lightness tolerance', b: 'Camera exposure is rarely known. Higher values make brightness differences count less than hue differences.' },
  plateB: { t: 'Plate for observation B', b: 'The retardation of the plate you used for the second photograph.' },
  known: { t: 'Known quantity', b: 'If you know the thickness, each candidate gives a birefringence. If you know the birefringence (quartz: 0.009), each gives the thickness.' },
  cands: { t: 'Candidate retardations', b: 'Path differences whose colour is closest to yours. ΔE₀₀ measures the difference: below about 5 is a close match.\nIf several candidates score similarly, the order is ambiguous: add observation B.' },
  samples: { t: 'Sample colours', b: 'No micrograph to hand? Pick a sample colour to see how matching works.' },
  code: { t: 'Reproduce offline', b: 'A Python or MATLAB script that redraws the charts and the spherulite with your current settings, for records and publications.' },
  xPresets: { t: 'Crystals', b: 'Gold-standard single crystals and sections, each with nominal refractive indices near 589 nm. The round preview is its conoscopic figure.\nChoosing one sets the indices, thickness, section orientation and grain shape. Change any value afterwards to explore.' },
  xtal: { t: 'Crystal', b: 'The optical properties of the crystal: its class and principal refractive indices, which fix the optic sign, 2V and birefringence, plus the section thickness.' },
  xClass: { t: 'Optical class', b: 'Isotropic: cubic crystals and glass, one index, always dark between crossed polars.\nUniaxial: tetragonal, trigonal and hexagonal crystals, with one optic axis along c (indices nω and nε).\nBiaxial: orthorhombic, monoclinic and triclinic crystals, with two optic axes (nα < nβ < nγ).' },
  nIso: { t: 'Refractive index', b: 'The single index of an isotropic material. It does not change the interference colour, which is always black.' },
  nOmega: { t: 'nω, ordinary index', b: 'Index of the ordinary ray, which vibrates perpendicular to the c-axis. It is the same in every direction.' },
  nEps: { t: 'nε, extraordinary index', b: 'Index of the extraordinary ray for light travelling perpendicular to c. nε > nω makes the crystal positive, nε < nω negative.' },
  nAlpha: { t: 'nα, smallest index', b: 'Index for light vibrating along X, the fast direction of the indicatrix.' },
  nBeta: { t: 'nβ, intermediate index', b: 'Index for light vibrating along Y, normal to the optic-axial plane. Its position between nα and nγ sets 2V.' },
  nGamma: { t: 'nγ, largest index', b: 'Index for light vibrating along Z, the slow direction of the indicatrix. nγ − nα is the largest birefringence any section can show.' },
  twoV: { t: '2V and optic sign', b: 'The angle between the two optic axes. Positive crystals have Z as the acute bisectrix, negative crystals X.\nMoving this slider recalculates nβ from nα and nγ with tan²Vz = (1/nα² − 1/nβ²) / (1/nβ² − 1/nγ²).' },
  xD: { t: 'Thickness', b: 'Section thickness. 30 µm is the standard petrographic thin section; cleavage flakes, windows and ice sections are often much thicker.' },
  xView: { t: 'Section orientation', b: 'Which crystal direction is normal to the section, along the microscope axis.\nBasal (uniaxial): c normal to the section, so the grain is dark and shows an optic-axis figure. Prism: c in the section, giving maximum birefringence and a flash figure.\n⊥ Bxa, ⊥ Bxo, ⊥ Y (optic normal) and ⊥ optic axis give the four classic biaxial figures.' },
  xTilt: { t: 'Tilt', b: 'Tilts the chosen direction away from the microscope axis, as in a section cut slightly off the ideal orientation. The melatope moves off centre and the section’s birefringence changes.' },
  xTiltAz: { t: 'Tilt direction', b: 'The compass direction, anticlockwise from east, towards which the chosen axis tilts. For a uniaxial crystal it is also the direction of the c-axis trace.' },
  xStage: { t: 'Stage rotation', b: 'Turns the stage anticlockwise. You can also drag on the orthoscopic field to point the grain, or use the arrow keys on the figure.\nThe grain goes dark (extinct) four times per turn, whenever its vibration directions line up with the crosshairs.' },
  xStageBtns: { t: 'Stage shortcuts', b: 'Length E–W: aligns the grain’s length with the east–west crosshair, the starting point for measuring an extinction angle.\nExtinction: turns to the nearest dark position.\n45° test: puts the length parallel to γ′ of the plate, the position for the sign of elongation.' },
  xShape: { t: 'Grain outline', b: 'The outline only sets what “length” means for the extinction angle and the sign of elongation. Hexagon and square are equant sections with no length to measure.\nThe rhomb has the 78° and 102° angles of a calcite cleavage rhomb.' },
  xLength: { t: 'Length direction', b: 'For uniaxial crystals: angle from the c-axis trace to the grain’s length. 0° means elongated along c (prisms of quartz, zircon, apatite).\nFor biaxial crystals: angle from Z′, the slow vibration direction, to the length. This equals the extinction angle measured to Z′, for example about 52° for gypsum.' },
  xRim: { t: 'Wedge edge', b: 'Lets the grain thin to zero at its edge, as real crystals and fragments do. The colour fringes that appear can be counted: each violet-red band from the edge inward marks one more order (551 nm).' },
  xVib: { t: 'Vibration directions', b: 'Arrows for Z′ (slow, larger index) and X′ (fast) in the section. The grain is extinct when they are parallel to the crosshairs.' },
  xPlate: { t: 'Compensator plate', b: 'Inserted at 45° to the polars. Where the grain’s Z′ is within 45° of the plate’s slow axis γ′ the retardations add and colours rise; otherwise they subtract and colours fall.' },
  cono: { t: 'Conoscope', b: 'Conoscopic (convergent-light) observation: a high-power objective, the condenser lens swung in and the Bertrand lens inserted show an interference figure instead of an image of the grain.' },
  NA: { t: 'Numerical aperture', b: 'NA of the objective, which sets how wide a cone of directions the figure covers: sin θ = NA at the edge of the field. 0.85 is a typical conoscopy objective; lower values show less of the figure.' },
  mela: { t: 'Mark melatopes', b: 'Small rings where the optic axes emerge (Γ = 0). Uniaxial crystals have one, biaxial crystals two, which may lie outside the field.' },
  oap45: { t: 'Melatopes along γ′', b: 'Turns the stage so that the optic-axial plane, the line through the melatopes, lies parallel to γ′ of the plate. This is the 45° position used to read the sign of a biaxial figure.' },
  xViews: { t: 'Microscope views', b: 'Left: the grain in parallel light (orthoscopic), on a rotating stage between crossed polars. Right: the same crystal in convergent light (conoscopic), where every point is a different direction through the crystal.\nDark crosses or bars are isogyres, colour rings are isochromes, and rings mark melatopes. Hover over the figure to read Γ and the slow direction.' },
  xInterp: { t: 'What the views tell you', b: 'The conclusions a microscopist would draw from these views: section birefringence, extinction type and angle, sign of elongation, figure type, optic sign and 2V. They update as you change the crystal, stage or plate.' },
  xRot: { t: 'Stage rotation diagram', b: 'Colour and brightness of the grain over one full turn of the stage. Brightness falls to zero at the four extinction positions and peaks halfway between them.\nWith a plate, the colour alternates between addition and subtraction every 90°. Click to set the stage.' },
  theme: { t: 'Theme', b: 'Dark mimics the dark field between crossed polars and is best for judging colours. Light suits bright rooms and printing.' }
};

// ============================================================================
// 20. INTERFACE COMPONENTS
// ============================================================================

/** Small "i" button that opens an explanation. Closes on outside click, Escape, scroll or resize. */
function Info({ id }: { id: string }) {
  const item = INFO[id];
  const btn = useRef<HTMLButtonElement | null>(null);
  const pop = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (!pos) return;
    // keep the popover inside the window: flip above the button if it would overflow below
    const el = pop.current;
    const b = btn.current;
    if (el && b) {
      const h = el.offsetHeight;
      const r = b.getBoundingClientRect();
      if (pos.y + h > window.innerHeight - 8 && r.top - h - 8 > 8) setPos({ x: pos.x, y: r.top - h - 8 });
    }
    const close = () => setPos(null);
    const onDown = (e: Event) => {
      const t = e.target as Node;
      if (pop.current?.contains(t) || btn.current?.contains(t)) return;
      close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close();
        btn.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos === null]);
  if (!item) return null;
  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (pos) return setPos(null);
    const r = (btn.current as HTMLButtonElement).getBoundingClientRect();
    const w = Math.min(310, window.innerWidth - 20);
    setPos({ x: Math.max(10, Math.min(window.innerWidth - w - 10, r.left - 16)), y: r.bottom + 8 });
  };
  return (
    <>
      <button ref={btn} type="button" className="pom-info" aria-label={`About: ${item.t}`} aria-expanded={!!pos} onClick={toggle}>
        i
      </button>
      {pos && (
        <div ref={pop} role="tooltip" className="pom-pop" style={{ left: pos.x, top: pos.y }}>
          <strong>{item.t}</strong>
          {item.b.split('\n').map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      )}
    </>
  );
}

function Lab({ children, info, htmlFor }: { children: React.ReactNode; info?: string; htmlFor?: string }) {
  return (
    <span className="pom-lab">
      {htmlFor ? <label htmlFor={htmlFor}>{children}</label> : <span>{children}</span>}
      {info && <Info id={info} />}
    </span>
  );
}

/** Slider with an exact-value box. */
function Slider({
  label,
  info,
  value,
  min,
  max,
  step,
  onChange,
  unit = '',
  digits = 0,
  hint
}: {
  label: string;
  info?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  unit?: string;
  digits?: number;
  hint?: string;
}) {
  const id = useMemo(() => 'f' + Math.random().toString(36).slice(2, 9), []);
  const [draft, setDraft] = useState<string | null>(null);
  const commit = (s: string) => {
    const v = parseFloat(s);
    if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, v)));
    setDraft(null);
  };
  return (
    <div>
      <div className="pom-ftop">
        <Lab info={info} htmlFor={id}>
          {label}
        </Lab>
        <span className="pom-numbox">
          <input
            type="number"
            inputMode="decimal"
            aria-label={`${label}, exact value`}
            value={draft ?? value.toFixed(digits)}
            min={min}
            max={max}
            step={step}
            onChange={(e) => setDraft((e.target as HTMLInputElement).value)}
            onBlur={(e) => commit((e.target as HTMLInputElement).value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit((e.target as HTMLInputElement).value);
            }}
          />
          {unit}
        </span>
      </div>
      <input id={id} className="pom-range" type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat((e.target as HTMLInputElement).value))} />
      {hint && <div className="pom-hint">{hint}</div>}
    </div>
  );
}

/** Segmented choice. */
function Choice<T extends string | number>({
  label,
  info,
  options,
  value,
  onChange,
  cols
}: {
  label?: string;
  info?: string;
  options: { id: T; label: string; sub?: string }[];
  value: T;
  onChange: (v: T) => void;
  cols?: number;
}) {
  return (
    <div>
      {label && (
        <div style={{ marginBottom: 6 }}>
          <Lab info={info}>{label}</Lab>
        </div>
      )}
      <div className="pom-choice" role="radiogroup" aria-label={label} style={{ gridTemplateColumns: `repeat(${cols ?? options.length}, minmax(0, 1fr))` }}>
        {options.map((o) => (
          <button key={String(o.id)} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)}>
            {o.label}
            {o.sub && <small>{o.sub}</small>}
          </button>
        ))}
      </div>
    </div>
  );
}

function Toggle({ label, info, checked, onChange }: { label: string; info?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
      <label className="pom-check">
        <input type="checkbox" checked={checked} onChange={(e) => onChange((e.target as HTMLInputElement).checked)} />
        <span>{label}</span>
      </label>
      {info && <Info id={info} />}
    </span>
  );
}

function Pick<T extends string>({ label, info, value, onChange, options }: { label: string; info?: string; value: T; onChange: (v: T) => void; options: { id: T; label: string }[] }) {
  const id = useMemo(() => 's' + Math.random().toString(36).slice(2, 9), []);
  return (
    <div>
      <div style={{ marginBottom: 6 }}>
        <Lab info={info} htmlFor={id}>
          {label}
        </Lab>
      </div>
      <select id={id} className="pom-select" value={value} onChange={(e) => onChange((e.target as HTMLSelectElement).value as T)}>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Collapsible section of the control rail. Advanced sections start closed and show a one-line summary. */
function Section({ title, info, summary, open, onToggle, children }: { title: string; info?: string; summary?: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <section className="pom-sec">
      <div className="pom-sec-h">
        <button type="button" className="pom-sec-t" aria-expanded={open} onClick={onToggle}>
          <span>{title}</span>
          <ChevronDown className="pom-chev" size={18} aria-hidden />
        </button>
        {info && <Info id={info} />}
      </div>
      {open ? <div className="pom-sec-b">{children}</div> : summary ? <div className="pom-sec-sum">{summary}</div> : null}
    </section>
  );
}

function Btn({ onClick, children, primary, disabled, title }: { onClick: () => void; children: React.ReactNode; primary?: boolean; disabled?: boolean; title?: string }) {
  return (
    <button type="button" className="pom-btn" data-primary={primary ? 'true' : undefined} onClick={onClick} disabled={disabled} title={title}>
      {children}
    </button>
  );
}

/**
 * HiDPI canvas: draws in logical units, renders at up to 2× device pixels, maps the pointer to logical
 * coordinates, and can show a hover readout without re-rendering the rest of the app.
 */
function PlotCanvas({
  draw,
  width: designW,
  height: designH,
  label,
  onPointer,
  onKeyDown,
  hover,
  fit,
  overlay
}: {
  draw: DrawFn;
  /** Light layer (cursor, probe) drawn on its own transparent canvas above the figure. */
  overlay?: DrawFn;
  width: number;
  height: number;
  label: string;
  onPointer?: (x: number, y: number, W: number, H: number) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLCanvasElement>) => void;
  hover?: (x: number, y: number, W: number, H: number) => { lines: string[]; hex?: string } | null;
  /** Logical drawing size for a given container width, so figures are redrawn (not shrunk) on small screens. */
  fit?: (containerWidth: number) => [number, number];
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const box = useRef<HTMLDivElement | null>(null);
  const top = useRef<HTMLCanvasElement | null>(null);
  const [tip, setTip] = useState<{ x: number; y: number; lines: string[]; hex?: string } | null>(null);
  const [size, setSize] = useState<[number, number]>([designW, designH]);
  useEffect(() => {
    const el = box.current;
    if (!el || !fit) return setSize([designW, designH]);
    const measure = () => {
      const [w, h] = fit(el.clientWidth || designW);
      setSize((s) => (s[0] === w && s[1] === h ? s : [w, h]));
    };
    measure();
    const RO = (window as any).ResizeObserver;
    if (RO) {
      const ro = new RO(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [fit, designW, designH]);
  const [width, height] = size;
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const pw = Math.round(width * dpr);
    const ph = Math.round(height * dpr);
    if (c.width !== pw) c.width = pw;
    if (c.height !== ph) c.height = ph;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const id = requestAnimationFrame(() => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(ctx, width, height, dpr);
    });
    return () => cancelAnimationFrame(id);
  }, [draw, width, height]);
  useEffect(() => {
    const c = top.current;
    if (!c || !overlay) return;
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const pw = Math.round(width * dpr);
    const ph = Math.round(height * dpr);
    if (c.width !== pw) c.width = pw;
    if (c.height !== ph) c.height = ph;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const id = requestAnimationFrame(() => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      overlay(ctx, width, height, dpr);
    });
    return () => cancelAnimationFrame(id);
  }, [overlay, width, height]);
  const toLogical = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * width, ((e.clientY - r.top) / r.height) * height, r] as const;
  };
  return (
    <div className="pom-plot" ref={box}>
      <canvas
        ref={ref}
        role="img"
        aria-label={label}
        tabIndex={onKeyDown ? 0 : -1}
        onKeyDown={onKeyDown}
        onPointerDown={
          onPointer
            ? (e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                const [x, y] = toLogical(e);
                onPointer(x, y, width, height);
              }
            : undefined
        }
        onPointerMove={(e) => {
          const [x, y, r] = toLogical(e);
          if (onPointer && e.buttons === 1) onPointer(x, y, width, height);
          if (hover && e.pointerType === 'mouse') {
            const h = hover(x, y, width, height);
            setTip(h ? { x: e.clientX - r.left, y: e.clientY - r.top, ...h } : null);
          }
        }}
        onPointerLeave={() => setTip(null)}
        style={{ aspectRatio: `${width} / ${height}`, touchAction: onPointer ? 'pan-y' : 'auto', cursor: onPointer ? 'crosshair' : 'default' }}
      />
      {overlay && <canvas ref={top} className="ov" aria-hidden style={{ aspectRatio: `${width} / ${height}` }} />}
      {tip && (
        <div className="pom-tip" style={{ left: Math.max(4, tip.x + 14), top: Math.max(4, tip.y - 12 - tip.lines.length * 17) }}>
          {tip.lines.map((l, i) => (
            <div key={i}>
              {i === 0 && tip.hex && <i style={{ background: tip.hex }} />}
              {l}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** The crystal wedge: the signature element. A live strip of interference colour with a draggable lens. */
function Wedge({ draw, maxG, selG, hex, onPick, animate }: { draw: DrawFn; maxG: number; selG: number; hex: string; onPick: (g: number) => void; animate: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const paint = () => {
      const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      const w = Math.max(200, Math.round(c.clientWidth));
      const h = Math.max(20, Math.round(c.clientHeight));
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      const ctx = c.getContext('2d');
      if (ctx) draw(ctx, w, h, dpr);
    };
    paint();
    window.addEventListener('resize', paint);
    return () => window.removeEventListener('resize', paint);
  }, [draw]);
  const pick = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onPick(Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * maxG));
  };
  const orders = Math.ceil(maxG / ORDER_STEP_NM);
  return (
    <>
      <div
        className="pom-wedge"
        role="slider"
        tabIndex={0}
        aria-label="Path difference along the crystal wedge"
        aria-valuemin={0}
        aria-valuemax={maxG}
        aria-valuenow={Math.round(selG)}
        aria-valuetext={`${Math.round(selG)} nanometres`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pick(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1) pick(e);
        }}
        onKeyDown={(e) => {
          const big = e.shiftKey ? 10 : 1;
          const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? big : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -big : e.key === 'PageUp' ? 50 : e.key === 'PageDown' ? -50 : 0;
          if (!d) return;
          e.preventDefault();
          onPick(Math.min(maxG, Math.max(0, Math.round(selG) + d)));
        }}
      >
        <canvas ref={ref} className={animate ? 'pom-wipe' : undefined} aria-hidden />
        <div className="pom-lens" style={{ left: `${(Math.min(maxG, Math.max(0, selG)) / maxG) * 100}%`, background: hex }} />
      </div>
      <div className="pom-orders" aria-hidden>
        {Array.from({ length: orders }, (_, k) => {
          const g0 = k * ORDER_STEP_NM;
          const g1 = Math.min(maxG, (k + 1) * ORDER_STEP_NM);
          return (
            <React.Fragment key={k}>
              {g1 - g0 > maxG * 0.035 && <span style={{ left: `${((g0 + g1) / 2 / maxG) * 100}%` }}>{getInterferenceOrder(g0 + 1).roman}</span>}
              {(k + 1) * ORDER_STEP_NM <= maxG && <i style={{ left: `${(((k + 1) * ORDER_STEP_NM) / maxG) * 100}%` }} />}
            </React.Fragment>
          );
        })}
      </div>
    </>
  );
}

/** Round live preview used on preset cards. */
function Thumb({ draw }: { draw: DrawFn }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    c.width = Math.round(72 * dpr);
    c.height = Math.round(72 * dpr);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(ctx, 72, 72, dpr);
  }, [draw]);
  return <canvas ref={ref} className="sw" aria-hidden />;
}

/** Path differences offered as sample colours in the matcher. */
const SAMPLE_GAMMAS = [150, 280, 450, 650, 800, 1000, 1201, 1728];

// ============================================================================
// 21. MAIN APPLICATION
// ============================================================================
type Tab = 'chart' | 'spherulite' | 'crystal' | 'matcher' | 'methods';
type PlateMode = 'none' | 'lambda530' | 'lambda551' | 'quarter147' | 'custom';
const PLATE_OPTIONS: { id: PlateMode; label: string }[] = [
  { id: 'lambda530', label: 'Full-wave (first-order red / gypsum), 530 nm' },
  { id: 'lambda551', label: 'Full-wave, 551 nm (order-boundary value)' },
  { id: 'quarter147', label: 'Quarter-wave (mica), 147 nm' },
  { id: 'custom', label: 'Custom retardation' },
  { id: 'none', label: 'No compensator' }
];
const plateValue = (m: PlateMode, custom: number) =>
  m === 'none' ? 0 : m === 'lambda530' ? 530 : m === 'lambda551' ? 551 : m === 'quarter147' ? 147 : custom;

const NO_AID: AidSwatch[] = []; // stable placeholder: reserves the compensator-aid space in the base layer
const CHART_W = 980;
const CHART_H = 520;
const SPH_W = 960;
const SPH_H = 480;

interface ExportDialogState {
  kind: 'image' | 'text';
  url?: string;
  text?: string;
  filename: string;
  note?: string;
}

export default function App() {
  const [tab, setTab] = useState<Tab>('chart');

  // ---- colour engine
  const [eng, setEng] = useState<EngineSettings>(SORENSEN_DEFAULTS);
  const upd = <K extends keyof EngineSettings>(k: K, v: EngineSettings[K]) => setEng((s) => ({ ...s, [k]: v }));

  // ---- figure output
  const [uiTheme, setUiTheme] = useState<'dark' | 'light'>('dark');
  const [exportBg, setExportBg] = useState<'screen' | 'light' | 'dark'>('screen');
  const [showFooter, setShowFooter] = useState(true);
  const [showCredit, setShowCredit] = useState(true);
  const [exportScale, setExportScale] = useState(3);
  const [exportCursor, setExportCursor] = useState(true);
  const theme = THEMES[uiTheme];
  const exportTheme = THEMES[exportBg === 'screen' ? uiTheme : exportBg];

  // ---- interface
  const [specimenId, setSpecimenId] = useState<string | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({ chart: true, sph: true, plate: true, match: true, xtal: true, xsec: true, xplate: true, cono: true, engine: false, figure: false });
  const flip = (k: string) => setOpen((o) => ({ ...o, [k]: !o[k] }));
  const [fontTick, setFontTick] = useState(0); // redraw canvases once the display face has loaded
  useEffect(() => {
    const f = (document as any).fonts;
    if (!f || !f.load) return;
    let alive = true;
    f.load('700 16px "Old Standard TT"').then(() => alive && setFontTick((t) => t + 1)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  // ---- chart
  const [chartType, setChartType] = useState<'michel-levy' | 'raith-sorensen'>('michel-levy');
  const [maxG, setMaxG] = useState(2500);
  const [maxD, setMaxD] = useState(50);
  const [maxDn, setMaxDn] = useState(0.06);
  const [selG, setSelG] = useState(650);
  const [selD, setSelD] = useState(30);
  const [compMode, setCompMode] = useState<PlateMode>('lambda551');
  const [customPlate, setCustomPlate] = useState(530);
  const [showIso, setShowIso] = useState(true);
  const [showOrders, setShowOrders] = useState(true);
  const [show30, setShow30] = useState(true);
  const [minerals, setMinerals] = useState<string[]>([]);

  // ---- spherulite
  const [sph, setSph] = useState<SpheruliteParams>({
    sign: 1,
    dnMax: 0.042,
    dnMin: 0,
    d: 12,
    profile: 'flat',
    pitch: 14,
    phaseDeg: 15,
    R: 100
  });
  const updSph = <K extends keyof SpheruliteParams>(k: K, v: SpheruliteParams[K]) => setSph((s) => ({ ...s, [k]: v }));
  const [sphPlateMode, setSphPlateMode] = useState<PlateMode>('lambda530');
  const [sphCustomPlate, setSphCustomPlate] = useState(530);
  const [plateSign, setPlateSign] = useState<1 | -1>(1);
  const [triplet, setTriplet] = useState(false);
  const [probeR, setProbeR] = useState(42);
  const [probeAz, setProbeAz] = useState(45);

  // ---- matcher
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [imgName, setImgName] = useState('');
  const [obsA, setObsA] = useState<Vec3 | null>(null);
  const [obsB, setObsB] = useState<Vec3 | null>(null);
  const [slot, setSlot] = useState<'A' | 'B'>('A');
  const [sampleRad, setSampleRad] = useState(3);
  const [marks, setMarks] = useState<{ A?: [number, number]; B?: [number, number] }>({});
  const [matchPlateMode, setMatchPlateMode] = useState<PlateMode>('lambda530');
  const [matchMax, setMatchMax] = useState(2000);
  const [kL, setKL] = useState(1.5);
  const [knownMode, setKnownMode] = useState<'d' | 'dn'>('d');
  const [knownD, setKnownD] = useState(30);
  const [knownDn, setKnownDn] = useState(0.009);
  const imgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgDataRef = useRef<HTMLCanvasElement | null>(null);

  // ---- single crystal
  const [xtal, setXtal] = useState<XtalParams>(() => presetParams(XTAL_PRESETS[0]));
  const updX = <K extends keyof XtalParams>(k: K, v: XtalParams[K]) => setXtal((s) => ({ ...s, [k]: v }));
  const [stage, setStageRaw] = useState(XTAL_PRESETS[0].stage);
  const setStage = useCallback((v: number | ((s: number) => number)) => setStageRaw((s) => {
    const n = typeof v === 'function' ? v(s) : v;
    return Math.round((((n % 360) + 360) % 360) * 10) / 10;
  }), []);
  const [NA, setNA] = useState(0.85);
  const [xPlateMode, setXPlateMode] = useState<PlateMode>('none');
  const [xCustomPlate, setXCustomPlate] = useState(530);
  const [xPlateSign, setXPlateSign] = useState<1 | -1>(1);
  const [showVib, setShowVib] = useState(true);
  const [showMela, setShowMela] = useState(true);
  const [playing, setPlaying] = useState(false);
  const xPlate = plateValue(xPlateMode, xCustomPlate);

  // ---- misc
  const [codeLang, setCodeLang] = useState<'python' | 'matlab'>('python');
  const [copied, setCopied] = useState(false);
  const [dialog, setDialog] = useState<ExportDialogState | null>(null);

  // ==========================================================================
  // DERIVED ENGINES
  // ==========================================================================
  const basis = useMemo(
    () => buildSpectralBasis(eng),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [eng.illuminant, eng.cct, eng.adapt, eng.colorSpace, eng.exposure, eng.dispersion]
  );
  const enc = useMemo(() => buildEncoder(eng.transfer, eng.gamma), [eng.transfer, eng.gamma]);
  const chartPlate = plateValue(compMode, customPlate);
  const sphPlate = plateValue(sphPlateMode, sphCustomPlate);
  const matchPlate = plateValue(matchPlateMode, customPlate);
  // Table size follows the largest path difference in use, capped at 20 000 nm (beyond that colours are a steady high-order white)
  const lutMax = Math.min(20000, Math.ceil(Math.max(maxG + 1300, 1000 * maxD * maxDn + 10, matchMax + 1300, selG + 1300, 3000)));
  const lut = useMemo(() => buildLUT(basis, eng.phiDeg, eng.tauDeg, lutMax), [basis, eng.phiDeg, eng.tauDeg, lutMax]);
  // Standard geometry (crossed polars, sample at 45°) for compensator aids and the matcher
  const stdLut = useMemo(
    () => (eng.phiDeg === 90 && eng.tauDeg === 45 ? lut : buildLUT(basis, 90, 45, lutMax)),
    [lut, basis, eng.phiDeg, eng.tauDeg, lutMax]
  );
  const nonStandard = eng.phiDeg !== 90 || eng.tauDeg !== 45;

  const colorAt = useCallback((g: number) => encodeColor(lut.lin(g), enc), [lut, enc]);
  const compColor = useCallback(
    (gs: number, gp: number, u: -1 | 0 | 1) => encodeColor(compensatedLinRGB(basis, gs, gp, u), enc),
    [basis, enc]
  );

  const encLabel = eng.transfer === 'power' ? `power transfer R′ = R^${eng.gamma.toFixed(2)}` : 'sRGB transfer curve';
  const settingsText = useMemo(() => {
    const il = eng.illuminant === 'BB' ? `blackbody ${eng.cct} K` : ILLUMINANTS.find((i) => i.id === eng.illuminant)?.label;
    return [
      `v${APP_META.version}`,
      'CIE 1931 2°',
      `illuminant ${il}${eng.adapt ? ' (Bradford → D65)' : ''}`,
      eng.colorSpace === 'adobe' ? 'Adobe RGB (1998)' : 'sRGB',
      eng.transfer === 'power' ? `γ = ${eng.gamma.toFixed(2)}` : 'sRGB curve',
      `k = ${eng.exposure.toFixed(2)}`,
      `φ = ${eng.phiDeg}°, τ = ${eng.tauDeg}°`,
      `D = ${eng.dispersion.toFixed(2)}`
    ].join('; ');
  }, [eng]);
  const footer: FigFooter | null = useMemo(
    () => (showFooter || showCredit ? { settings: showFooter ? settingsText : null, credit: showCredit ? creditLine() : null } : null),
    [showFooter, showCredit, settingsText]
  );

  // ==========================================================================
  // CHART
  // ==========================================================================
  const aid: AidSwatch[] | null = useMemo(() => {
    if (chartPlate <= 0) return null;
    const list: AidSwatch[] = [{ delta: -chartPlate, label: `−${chartPlate}`, hex: compColor(selG, chartPlate, -1).hex }];
    if (chartPlate !== 147) list.push({ delta: -147, label: '−¼λ', hex: compColor(selG, 147, -1).hex });
    list.push({ delta: 0, label: 'observed', hex: compColor(selG, 0, 1).hex });
    if (chartPlate !== 147) list.push({ delta: 147, label: '+¼λ', hex: compColor(selG, 147, 1).hex });
    list.push({ delta: chartPlate, label: `+${chartPlate}`, hex: compColor(selG, chartPlate, 1).hex });
    return list;
  }, [chartPlate, selG, compColor]);

  const specimen = useMemo(() => SPECIMENS.find((x) => x.id === specimenId) || null, [specimenId]);
  const mineralObjs = useMemo(() => {
    const list: { name: string; lo: number; hi: number }[] = MINERAL_DN.filter((m) => minerals.includes(m.name));
    if (specimen && specimen.dn > 0 && !list.some((m) => m.name === specimen.name)) list.push({ name: specimen.name, lo: specimen.lo, hi: specimen.hi });
    return list;
  }, [minerals, specimen]);

  const chartParams = useCallback(
    (cursor: boolean, t: FigTheme = theme): ChartParams => ({
      chartType,
      lut,
      enc,
      maxG,
      maxD,
      maxDn,
      showIso,
      showOrders,
      show30,
      minerals: mineralObjs,
      selG,
      selD,
      aid,
      theme: t,
      footer,
      showCursor: cursor
    }),
    [chartType, lut, enc, maxG, maxD, maxDn, showIso, showOrders, show30, mineralObjs, selG, selD, aid, theme, footer]
  );
  // Base layer: everything except the cursor and compensator aid, so it is not repainted while dragging
  const hasPlate = chartPlate > 0;
  const chartBase: ChartParams = useMemo(
    () => ({ chartType, lut, enc, maxG, maxD, maxDn, showIso, showOrders, show30, minerals: mineralObjs, selG: 0, selD: 1, aid: hasPlate ? NO_AID : null, theme, footer, showCursor: true, layer: 'base' }),
    [chartType, lut, enc, maxG, maxD, maxDn, showIso, showOrders, show30, mineralObjs, hasPlate, theme, footer]
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const drawChartFn: DrawFn = useCallback((ctx, W, H, s) => drawChart(ctx, W, H, s, chartBase), [chartBase, fontTick]);
  const drawChartTopFn: DrawFn = useCallback((ctx, W, H, s) => drawChart(ctx, W, H, s, { ...chartParams(true), layer: 'overlay' }), [chartParams]);
  const drawWedgeFn: DrawFn = useCallback((ctx, W, H, s) => drawWedge(ctx, W, H, s, { lut, enc, maxG }), [lut, enc, maxG]);
  const drawCurvesFn: DrawFn = useCallback(
    (ctx, W, H, s) => drawRgbCurves(ctx, W, H, s, { lut, enc, maxG, selG, theme, encLabel }),
    [lut, enc, maxG, selG, theme, encLabel]
  );

  const onChartPointer = (x: number, y: number, W: number, H: number) => {
    const L = chartLayout(W, H, chartType === 'michel-levy' && !!aid, footerHeight(footer), chartType === 'michel-levy');
    if (x < L.padL || x > L.padL + L.plotW || y < L.padT || y > L.padT + L.plotH) return;
    const nx = (x - L.padL) / L.plotW;
    const d = Math.max(0.5, (1 - (y - L.padT) / L.plotH) * maxD);
    setSelD(Math.round(d * 10) / 10);
    if (chartType === 'michel-levy') setSelG(Math.round(nx * maxG));
    else setSelG(Math.round(1000 * d * nx * maxDn));
  };
  const onChartKey = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    const big = e.shiftKey ? 10 : 1;
    if (e.key === 'ArrowRight') setSelG((g) => Math.min(maxG, g + big));
    else if (e.key === 'ArrowLeft') setSelG((g) => Math.max(0, g - big));
    else if (e.key === 'ArrowUp') setSelD((d) => Math.min(maxD, Math.round((d + 0.5 * big) * 10) / 10));
    else if (e.key === 'ArrowDown') setSelD((d) => Math.max(0.5, Math.round((d - 0.5 * big) * 10) / 10));
    else return;
    e.preventDefault();
  };

  // ==========================================================================
  // SPHERULITE
  // ==========================================================================
  const sphParams = useCallback(
    (annotate: boolean, t: FigTheme = theme): SphDrawParams => ({
      basis,
      enc,
      sph,
      plateNm: sphPlate,
      plateSign,
      triplet,
      probeR,
      probeAz,
      theme: t,
      footer,
      annotate
    }),
    [basis, enc, sph, sphPlate, plateSign, triplet, probeR, probeAz, theme, footer]
  );
  const sphBase: SphDrawParams = useMemo(
    () => ({ basis, enc, sph, plateNm: sphPlate, plateSign, triplet, probeR: 0, probeAz: 0, theme, footer, annotate: true, layer: 'base' }),
    [basis, enc, sph, sphPlate, plateSign, triplet, theme, footer]
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const drawSphFn: DrawFn = useCallback((ctx, W, H, s) => drawSpherulite(ctx, W, H, s, sphBase), [sphBase, fontTick]);
  const drawSphTopFn: DrawFn = useCallback((ctx, W, H, s) => drawSpherulite(ctx, W, H, s, { ...sphParams(true), layer: 'overlay' }), [sphParams]);
  const radialParams = useCallback((t: FigTheme = theme) => ({ basis, enc, sph, plateNm: sphPlate, probeR, theme: t, footer }), [basis, enc, sph, sphPlate, probeR, theme, footer]);
  const radialBase = useMemo(() => ({ basis, enc, sph, plateNm: sphPlate, probeR: 0, theme, footer, layer: 'base' as const }), [basis, enc, sph, sphPlate, theme, footer]);
  const drawRadialFn: DrawFn = useCallback((ctx, W, H, s) => drawRadialProfile(ctx, W, H, s, radialBase), [radialBase]);
  const drawRadialTopFn: DrawFn = useCallback((ctx, W, H, s) => drawRadialProfile(ctx, W, H, s, { ...radialParams(), layer: 'overlay' }), [radialParams]);
  const onSphPointer = (x: number, y: number, W: number, H: number) => {
    if (triplet) return;
    const { cx, cy, rad } = sphLayout(W, H, false, footerHeight(footer))[0];
    const dx = x - cx;
    const dy = cy - y;
    const r = Math.hypot(dx, dy);
    if (r > rad) return;
    let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (deg < 0) deg += 360;
    setProbeR(Math.round((r / rad) * sph.R * 10) / 10);
    setProbeAz(Math.round(deg));
  };
  const probe = useMemo(() => spheruliteRadialState(Math.min(probeR, sph.R), sph), [probeR, sph]);
  const probeU = useMemo(() => Math.sin((2 * probeAz * Math.PI) / 180) * plateSign, [probeAz, plateSign]);
  const probeColor = useMemo(() => {
    const c0 = compensatedLinRGB(basis, 0, sphPlate, 0);
    const ca = compensatedLinRGB(basis, probe.gamma, sphPlate, 1);
    const cs = compensatedLinRGB(basis, probe.gamma, sphPlate, -1);
    const u = probeU;
    const lin = [0, 1, 2].map((k) => (1 - u * u) * c0[k] + 0.5 * u * (u + 1) * ca[k] + 0.5 * u * (u - 1) * cs[k]) as Vec3;
    return encodeColor(lin, enc);
  }, [basis, enc, probe, sphPlate, probeU]);

  // ==========================================================================
  // MATCHER
  // ==========================================================================
  const matchColorAt = useCallback((g: number) => encodeColor(stdLut.lin(g), enc).rgb, [stdLut, enc]);
  const match = useMemo(() => {
    if (!obsA) return null;
    return matchRetardation(matchColorAt, obsA, obsB, matchPlate, matchMax, kL);
  }, [obsA, obsB, matchPlate, matchMax, kL, matchColorAt]);
  const drawMatchFn: DrawFn = useCallback(
    (ctx, W, H, s) =>
      drawMatchCurve(ctx, W, H, s, {
        curve: match ? match.curve : null,
        candidates: match ? match.candidates : [],
        colorAt: matchColorAt,
        maxG: matchMax,
        theme
      }),
    [match, matchColorAt, matchMax, theme]
  );

  const loadImageFile = (file: File | undefined | null) => {
    if (!file || !file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      const off = document.createElement('canvas');
      off.width = im.naturalWidth;
      off.height = im.naturalHeight;
      (off.getContext('2d') as CanvasRenderingContext2D).drawImage(im, 0, 0);
      imgDataRef.current = off;
      setImg(im);
      setImgName(file.name);
      setMarks({});
    };
    im.src = url;
  };

  useEffect(() => {
    const c = imgCanvasRef.current;
    if (!c || !img) return;
    const maxW = 900;
    const s = Math.min(1, maxW / img.naturalWidth);
    c.width = Math.round(img.naturalWidth * s);
    c.height = Math.round(img.naturalHeight * s);
    const ctx = c.getContext('2d') as CanvasRenderingContext2D;
    ctx.drawImage(img, 0, 0, c.width, c.height);
    (['A', 'B'] as const).forEach((k) => {
      const m = marks[k];
      if (!m) return;
      const x = m[0] * s;
      const y = m[1] * s;
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#000';
      ctx.beginPath();
      ctx.arc(x, y, Math.max(5, sampleRad * s + 2), 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = font(700, 12);
      ctx.fillText(k, x + 8, y - 8);
    });
  }, [img, marks, sampleRad]);

  const onImagePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = imgCanvasRef.current;
    const off = imgDataRef.current;
    if (!c || !off || !img) return;
    const r = c.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * img.naturalWidth;
    const ny = ((e.clientY - r.top) / r.height) * img.naturalHeight;
    const x0 = Math.max(0, Math.round(nx) - sampleRad);
    const y0 = Math.max(0, Math.round(ny) - sampleRad);
    const w = Math.min(off.width - x0, 2 * sampleRad + 1);
    const h = Math.min(off.height - y0, 2 * sampleRad + 1);
    if (w <= 0 || h <= 0) return;
    const d = (off.getContext('2d') as CanvasRenderingContext2D).getImageData(x0, y0, w, h).data;
    let R = 0;
    let G = 0;
    let B = 0;
    const n = d.length / 4;
    for (let i = 0; i < d.length; i += 4) {
      R += d[i];
      G += d[i + 1];
      B += d[i + 2];
    }
    const v: Vec3 = [Math.round(R / n), Math.round(G / n), Math.round(B / n)];
    if (slot === 'A') setObsA(v);
    else setObsB(v);
    setMarks((m) => ({ ...m, [slot]: [nx, ny] }));
  };

  const hexToRgb = (h: string): Vec3 | null => {
    const m = /^#?([0-9a-f]{6})$/i.exec(h.trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };

  // ==========================================================================
  // EXPORTS
  // ==========================================================================
  const exportPNG = (draw: DrawFn, W: number, H: number, filename: string, title: string) => {
    const url = renderOffscreen(draw, W, H, exportScale, figureMetadata(title, settingsText));
    triggerDownload(url, filename);
    setDialog({
      kind: 'image',
      url,
      filename,
      note: `${Math.round(W * exportScale)} × ${Math.round(H * exportScale)} px PNG`
    });
  };
  const exportChartPNG = () =>
    exportPNG(
      (ctx, W, H, s) => drawChart(ctx, W, H, s, chartParams(exportCursor, exportTheme)),
      CHART_W,
      CHART_H,
      `${chartType}_chart_${chartType === 'michel-levy' ? maxG + 'nm' : 'dn' + maxDn}.png`,
      chartType === 'michel-levy' ? 'Calculated Michel-Lévy interference colour chart' : 'Raith–Sørensen interference colour chart'
    );
  const exportChartSVG = () => {
    let rsField: string | null = null;
    if (chartType === 'raith-sorensen') {
      const c = document.createElement('canvas');
      c.width = 1600;
      c.height = 1000;
      const ctx = c.getContext('2d') as CanvasRenderingContext2D;
      const im = ctx.createImageData(c.width, c.height);
      for (let y = 0; y < c.height; y++) {
        const d = (1 - (y + 0.5) / c.height) * maxD;
        for (let x = 0; x < c.width; x++) {
          const col = lut.lin(1000 * d * ((x + 0.5) / c.width) * maxDn);
          const k = (y * c.width + x) * 4;
          im.data[k] = enc.enc8(col[0]);
          im.data[k + 1] = enc.enc8(col[1]);
          im.data[k + 2] = enc.enc8(col[2]);
          im.data[k + 3] = 255;
        }
      }
      ctx.putImageData(im, 0, 0);
      rsField = c.toDataURL('image/png');
    }
    const svg = buildChartSVG(chartParams(false, exportTheme), rsField);
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    const filename = `${chartType}_chart.svg`;
    triggerDownload(url, filename);
    setDialog({ kind: 'image', url, filename, note: 'Vector SVG (axes, lines and text are editable in Inkscape / Illustrator)' });
  };
  const exportCSV = () => {
    const lines = [
      `# ${APP_META.title} v${APP_META.version}`,
      `# ${APP_META.role}`,
      `# Licence: ${APP_META.license} (${APP_META.licenseUrl}). ${APP_META.licenseNote}`,
      `# Suggested citation: ${citationText()}`,
      `# Engine settings: ${settingsText}`,
      '# gamma_nm = path difference at 589.3 nm; lin_* = linear RGB before clipping; R,G,B = encoded 8-bit display values',
      'gamma_nm,order,lin_R,lin_G,lin_B,R,G,B,hex'
    ];
    for (let g = 0; g <= maxG; g++) {
      const c = colorAt(g);
      lines.push([g, getInterferenceOrder(g).number, c.lin[0].toFixed(5), c.lin[1].toFixed(5), c.lin[2].toFixed(5), ...c.rgb, c.hex].join(','));
    }
    const text = lines.join('\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    triggerDownload(url, 'interference_colour_table.csv');
    setDialog({ kind: 'text', text: lines.slice(0, 60).join('\n') + '\n…', filename: 'interference_colour_table.csv', note: `${maxG + 1} rows, 1 nm steps` });
  };

  // ==========================================================================
  // CODE
  // ==========================================================================
  const code = useMemo(() => {
    const p: CodeParams = { eng, maxG, maxD, maxDn, sph, plateNm: sphPlate, plateSign, xtal: { p: xtal, stage, NA, plateNm: xPlate, plateSign: xPlateSign } };
    return codeLang === 'python' ? generatePython(p) : generateMatlab(p);
  }, [codeLang, eng, maxG, maxD, maxDn, sph, sphPlate, plateSign, xtal, stage, NA, xPlate, xPlateSign]);

  const onCopy = async () => {
    const ok = await copyText(code);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } else {
      setDialog({ kind: 'text', text: code, filename: codeLang === 'python' ? 'interference_colours.py' : 'interference_colours.m', note: 'Copying is blocked here; select the text and copy it manually.' });
    }
  };
  const onDownloadCode = () => {
    const filename = codeLang === 'python' ? 'interference_colours.py' : 'interference_colours.m';
    const url = URL.createObjectURL(new Blob([code], { type: 'text/plain' }));
    triggerDownload(url, filename);
    setDialog({ kind: 'text', text: code, filename });
  };

  // ==========================================================================
  // SELECTION, SPECIMENS AND HOVER READOUTS
  // ==========================================================================
  const inspected = colorAt(selG);
  const inspDn = selD > 0 ? selG / (1000 * selD) : 0;
  const selName = colourName(inspected.rgb, selG);
  const isML = chartType === 'michel-levy';

  const loadSpecimen = (s: Specimen) => {
    const g = specimenGamma(s);
    setSpecimenId(s.id);
    setSelD(s.d);
    setSelG(g);
    // fit the axes to the specimen, and return to the standard ranges when it fits inside them
    setMaxG(g <= 2500 ? 2500 : Math.min(6000, Math.ceil((g * 1.12) / 500) * 500));
    setMaxD(s.d <= 50 ? 50 : Math.min(1000, Math.ceil((s.d * 1.2) / 100) * 100));
    setMaxDn(s.dn <= 0.06 ? 0.06 : Math.min(0.35, Math.ceil(s.dn * 1.15 * 100) / 100));
    setTab('chart');
  };
  const setSpecimenThickness = (d: number) => {
    if (!specimen) return;
    setSelD(d);
    setSelG(Math.min(maxG, specimenGamma(specimen, d)));
  };

  const hoverChart = (x: number, y: number, W: number, H: number) => {
    const L = chartLayout(W, H, isML && !!aid, footerHeight(footer), isML);
    if (x < L.padL || x > L.padL + L.plotW || y < L.padT || y > L.padT + L.plotH) return null;
    const nx = (x - L.padL) / L.plotW;
    const d = Math.max(0.1, (1 - (y - L.padT) / L.plotH) * maxD);
    const g = isML ? nx * maxG : 1000 * d * nx * maxDn;
    const c = colorAt(g);
    return { hex: c.hex, lines: [colourName(c.rgb, g), `Γ ${Math.round(g)} nm at d ${d.toFixed(1)} µm`, `Δn ${(g / (1000 * d)).toFixed(4)}`] };
  };
  const hoverSph = (x: number, y: number, W: number, H: number) => {
    if (triplet) return null;
    const { cx, cy, rad } = sphLayout(W, H, false, footerHeight(footer))[0];
    const r = Math.hypot(x - cx, cy - y);
    if (r > rad) return null;
    const st = spheruliteRadialState((r / rad) * sph.R, sph);
    return { lines: [`r ${st.rUm.toFixed(1)} µm`, `Γ ${Math.round(st.gamma)} nm, Δn ${st.dn.toFixed(4)}`] };
  };

  const exportSphPNG = () =>
    exportPNG((ctx, W, H, s) => drawSpherulite(ctx, W, H, s, sphParams(true, exportTheme)), SPH_W, SPH_H, `spherulite_${sph.sign > 0 ? 'pos' : 'neg'}_plate${sphPlate}nm.png`, 'Simulated banded spherulite, crossed polars');
  const exportRadialPNG = () =>
    exportPNG((ctx, W, H, s) => drawRadialProfile(ctx, W, H, s, radialParams(exportTheme)), SPH_W, 300 + footerHeight(footer), 'spherulite_radial_profile.png', 'Banded spherulite radial retardation profile');

  const thumbDraws: DrawFn[] = useMemo(
    () =>
      SPHERULITE_PRESETS.map(
        (p): DrawFn =>
          (ctx, W, H, s) =>
            drawSphThumb(ctx, W, H, s, { basis, enc, sph: { sign: p.sign, dnMax: p.dnMax, dnMin: p.dnMin, d: p.d, pitch: p.pitch, R: p.R, profile: 'flat', phaseDeg: 15 }, plateNm: sphPlate, plateSign, theme })
      ),
    [basis, enc, sphPlate, plateSign, theme]
  );
  const activePreset = SPHERULITE_PRESETS.find((p) => p.sign === sph.sign && p.dnMax === sph.dnMax && p.dnMin === sph.dnMin && p.d === sph.d && p.pitch === sph.pitch && p.R === sph.R);

  // Figures are redrawn at the width of their container, so labels stay legible on phones
  const chartFit = useCallback((cw: number): [number, number] => {
    const W = Math.round(Math.max(440, Math.min(CHART_W, cw)));
    return [W, Math.max(440, Math.round(W * (CHART_H / CHART_W)))];
  }, []);
  const sphFit = useCallback(
    (cw: number): [number, number] => {
      const W = Math.round(Math.max(420, Math.min(SPH_W, cw)));
      return [W, triplet ? Math.max(300, Math.round(W * 0.5)) : W < 720 ? Math.round(W * 0.98) : SPH_H];
    },
    [triplet]
  );
  const wideFit = useCallback((h: number) => (cw: number): [number, number] => [Math.round(Math.max(520, Math.min(CHART_W, cw))), h], []);
  const fit300 = useMemo(() => wideFit(300), [wideFit]);
  const fit220 = useMemo(() => wideFit(220), [wideFit]);
  const fitRadial = useMemo(() => wideFit(300 + footerHeight(footer)), [wideFit, footer]);

  // ==========================================================================
  // SINGLE CRYSTAL
  // ==========================================================================
  // one table covers the current crystal and every preset preview; rounded up so small edits do not rebuild it
  const xNeed = useMemo(() => Math.max(conoMaxGamma(xtal, NA), ...XTAL_PRESETS.map((pr) => conoMaxGamma(pr, NA))), [xtal, NA]);
  const xLutMax = Math.min(COMP_LUT_CAP, Math.ceil(xNeed / 1000) * 1000);
  const clut = useMemo(() => buildCompLUT(basis, xPlate, xLutMax), [basis, xPlate, xLutMax]);
  const xOrtho = useMemo(() => orthoState(xtal), [xtal]);
  const xExt = useMemo(() => extinctionInfo(xtal, xOrtho), [xtal, xOrtho]);
  const xInfo = useMemo(() => opticInfo(xtal), [xtal]);
  const xFig = useMemo(() => figureKind(xtal, NA), [xtal, NA]);
  const xTrace = useMemo(() => oapTraceAz(xtal), [xtal]);
  const xEquant = xtal.shape === 'hexagon' || xtal.shape === 'square';
  const xParams = useCallback(
    (t: FigTheme = theme): XtalDrawParams => ({ xtal, stage, NA, clut, enc, plateNm: xPlate, plateSign: xPlateSign, theme: t, footer, showVib, showMela }),
    [xtal, stage, NA, clut, enc, xPlate, xPlateSign, theme, footer, showVib, showMela]
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const drawXtalFn: DrawFn = useCallback((ctx, W, H, s) => drawXtalViews(ctx, W, H, s, xParams()), [xParams, fontTick]);
  const rotParams = useCallback(
    (t: FigTheme = theme): RotationParams => ({ xtal, stage, basis, clut, enc, plateNm: xPlate, plateSign: xPlateSign, theme: t, footer }),
    [xtal, stage, basis, clut, enc, xPlate, xPlateSign, theme, footer]
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const drawRotFn: DrawFn = useCallback((ctx, W, H, s) => drawRotation(ctx, W, H, s, rotParams()), [rotParams, fontTick]);
  const xThumbs: DrawFn[] = useMemo(
    () =>
      XTAL_PRESETS.map(
        (pr): DrawFn =>
          (ctx, W, H, s) =>
            drawXtalThumb(ctx, W, H, s, { xtal: presetParams(pr), stage: pr.stage, NA, clut, enc, plateNm: xPlate, plateSign: xPlateSign, theme, footer: null, showVib: false, showMela: false })
      ),
    [NA, clut, enc, xPlate, xPlateSign, theme]
  );
  const activeXtal = XTAL_PRESETS.find((pr) => (Object.keys(xtal) as (keyof XtalParams)[]).every((k) => pr[k] === xtal[k]));
  const loadXtal = (pr: XtalPreset) => {
    setXtal(presetParams(pr));
    setStage(pr.stage);
    setPlaying(false);
  };
  const xNameAt = useCallback((g: number) => colourName(matchColorAt(g), g), [matchColorAt]);
  const xItems = useMemo(() => interpretXtal(xtal, stage, NA, xPlate, xPlateSign, xNameAt), [xtal, stage, NA, xPlate, xPlateSign, xNameAt]);
  const gammaSign = xPlateSign > 0 ? 45 : 135;
  const stageTo = (az: number) => {
    setPlaying(false);
    setStage(az);
  };
  const nearestExtinction = () => {
    if (xExt.extinct) return;
    let best = xExt.extStages[0];
    xExt.extStages.forEach((s) => {
      const d = (a: number) => Math.min(Math.abs(a - stage), 360 - Math.abs(a - stage));
      if (d(s) < d(best)) best = s;
    });
    stageTo(best);
  };
  useEffect(() => {
    if (!playing || tab !== 'crystal') return;
    let raf = 0;
    let last = performance.now();
    const tick = (t: number) => {
      if (t - last > 45) {
        last = t;
        setStage((s) => s + 1);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, tab, setStage]);
  const xtalFit = useCallback((cw: number): [number, number] => {
    const W = Math.round(Math.max(340, Math.min(SPH_W, cw)));
    return [W, xtalFigureHeight(W, 0)];
  }, []);
  const xtalFitF = useCallback((cw: number): [number, number] => {
    const [W, H] = xtalFit(cw);
    return [W, H + footerHeight(footer)];
  }, [xtalFit, footer]);
  const onXtalPointer = (x: number, y: number, W: number, H: number) => {
    const { cx, cy, rad } = xtalLayout(W, H, footerHeight(footer)).ortho;
    const dx = x - cx;
    const dy = cy - y;
    const r = Math.hypot(dx, dy);
    if (r > rad * 1.12 || r < 4) return;
    const az = (Math.atan2(dy, dx) * 180) / Math.PI;
    stageTo(Math.round(az - (xEquant ? xOrtho.slowAz : xOrtho.lengthAz)));
  };
  const onXtalKey = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    const big = e.shiftKey ? 10 : 1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') stageTo(stage + big);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') stageTo(stage - big);
    else return;
    e.preventDefault();
  };
  const hoverXtal = (x: number, y: number, W: number, H: number) => {
    const lay = xtalLayout(W, H, footerHeight(footer));
    const c = lay.cono;
    const dx = x - c.cx;
    const dy = c.cy - y;
    const r = Math.hypot(dx, dy);
    if (r <= c.rad && xtal.cls !== 'isotropic') {
      const q = conoPoint(xtal, xtalRotation(xtal, stage), NA, r / c.rad, Math.atan2(dy, dx));
      const lin = [0, 0, 0];
      compLin(clut, q.gamma, plateU(q.slowAz, xPlateSign), lin);
      const hex = toHex(enc.enc8(lin[0]), enc.enc8(lin[1]), enc.enc8(lin[2]));
      const z = (((q.slowAz % 180) + 180) % 180).toFixed(0);
      return { hex, lines: [`Γ ${Math.round(q.gamma)} nm, order ${getInterferenceOrder(q.gamma).roman}`, `Z′ at ${z}° from E`, `${q.thetaAirDeg.toFixed(1)}° from the microscope axis (in air)`] };
    }
    const o = lay.ortho;
    if (Math.hypot(x - o.cx, o.cy - y) <= o.rad) return { lines: ['Drag to turn the stage', `Stage ${Math.round(stage)}°`] };
    return null;
  };
  const rotFit = useMemo(() => wideFit(260 + footerHeight(footer)), [wideFit, footer]);
  const onRotPointer = (x: number, y: number, W: number, H: number) => {
    const L = rotationLayout(W, H, footerHeight(footer));
    if (x < L.padL - 6 || x > L.padL + L.plotW + 6) return;
    stageTo(Math.round(Math.min(359, Math.max(0, ((x - L.padL) / L.plotW) * 360))));
  };
  const xtalShowOnChart = () => {
    const g = Math.round(xOrtho.gamma);
    if (g > maxG) setMaxG(Math.min(6000, Math.ceil((g * 1.12) / 500) * 500));
    if (xtal.d > maxD) setMaxD(Math.min(1000, Math.ceil((xtal.d * 1.2) / 10) * 10));
    setSelG(Math.min(6000, g));
    setSelD(xtal.d);
    setSpecimenId(null);
    setTab('chart');
  };

  const exportXtalPNG = () =>
    exportPNG(
      (ctx, W, H, s) => drawXtalViews(ctx, W, H, s, xParams(exportTheme)),
      SPH_W,
      xtalFigureHeight(SPH_W, 0) + footerHeight(footer),
      `single_crystal_${activeXtal ? activeXtal.id : 'custom'}_stage${Math.round(stage)}.png`,
      'Single crystal: orthoscopic view and conoscopic interference figure'
    );
  const exportRotPNG = () =>
    exportPNG((ctx, W, H, s) => drawRotation(ctx, W, H, s, rotParams(exportTheme)), CHART_W, 260 + footerHeight(footer), 'stage_rotation.png', 'Grain colour and brightness over one turn of the stage');
  const exportRotCSV = () => {
    const Yof = rotationCurve(rotParams(), xOrtho);
    const n = principalIndices(xtal);
    const lines = [
      `# ${APP_META.title} v${APP_META.version}`,
      `# ${APP_META.role}`,
      `# Licence: ${APP_META.license} (${APP_META.licenseUrl}). ${APP_META.licenseNote}`,
      `# Suggested citation: ${citationText()}`,
      `# Engine settings: ${settingsText}`,
      `# Crystal: ${xInfo.label}; principal indices ${n.map((v) => v.toFixed(4)).join(', ')}; thickness ${xtal.d} µm`,
      `# Section: Δn′ = ${xOrtho.dn.toFixed(5)}, Γ = ${xOrtho.gamma.toFixed(1)} nm; Z′ at ${xOrtho.slowAz.toFixed(1)}° from E at stage 0`,
      `# Plate: ${xPlate ? `${xPlate} nm, slow axis ${xPlateSign > 0 ? 'NE–SW' : 'NW–SE'}` : 'none'}; crossed polars`,
      '# brightness_Y = luminance relative to the white field under parallel polars',
      'stage_deg,brightness_Y,plate_effect,R,G,B,hex'
    ];
    const lin = [0, 0, 0];
    for (let s = 0; s < 360; s++) {
      const u = plateU(xOrtho.slowAz + s, xPlateSign);
      compLin(clut, xOrtho.gamma, u, lin);
      const rgb = lin.map((v) => enc.enc8(v));
      const eff = !xPlate || xExt.extinct ? '' : u > 0.05 ? 'adds' : u < -0.05 ? 'subtracts' : 'neutral';
      lines.push([s, Yof(s).toFixed(5), eff, ...rgb, toHex(rgb[0], rgb[1], rgb[2])].join(','));
    }
    const text = lines.join('\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    triggerDownload(url, 'stage_rotation.csv');
    setDialog({ kind: 'text', text, filename: 'stage_rotation.csv', note: '360 rows, 1° steps' });
  };


  const il = ILLUMINANTS.find((i) => i.id === eng.illuminant);
  const engineSummary = `${eng.illuminant === 'E' ? 'Equal-energy light' : il ? il.label : ''}, ${eng.colorSpace === 'adobe' ? 'Adobe RGB' : 'sRGB'}, ${eng.transfer === 'power' ? 'γ ' + eng.gamma.toFixed(2) : 'sRGB curve'}${nonStandard ? `, φ ${eng.phiDeg}°, τ ${eng.tauDeg}°` : ''}`;
  const figureSummary = `${exportBg === 'screen' ? 'Matches screen' : exportBg === 'light' ? 'White background' : 'Dark surround'}, ${exportScale}× PNG`;

  const tabs: { id: Tab; label: string }[] = [
    { id: 'chart', label: 'Charts' },
    { id: 'spherulite', label: 'Spherulite POM' },
    { id: 'crystal', label: 'Single crystal' },
    { id: 'matcher', label: 'Colour → Γ' },
    { id: 'methods', label: 'Methods & code' }
  ];
  const plateOptions = PLATE_OPTIONS.map((o) => ({ id: o.id, label: o.label }));
  const groups = ['Reference crystals', 'Minerals in thin section', 'Compensator plates'] as const;

  // ==========================================================================
  // RENDER
  // ==========================================================================
  const enginePanel = (
    <Section title="Colour engine" info="engine" summary={engineSummary} open={open.engine} onToggle={() => flip('engine')}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
        <Btn onClick={() => setEng(SORENSEN_DEFAULTS)}>
          <RotateCcw size={14} aria-hidden /> Sørensen defaults
        </Btn>
        <Info id="sorensen" />
      </span>
      <Pick label="Light source" info="light" value={eng.illuminant} onChange={(v) => upd('illuminant', v)} options={ILLUMINANTS.map((i) => ({ id: i.id, label: `${i.label}: ${i.note}` }))} />
      {eng.illuminant === 'BB' && <Slider label="Colour temperature" value={eng.cct} min={2000} max={9000} step={50} unit="K" onChange={(v) => upd('cct', v)} />}
      <Toggle label="White balance to D65" info="wb" checked={eng.adapt} onChange={(v) => upd('adapt', v)} />
      <Choice
        label="RGB space"
        info="rgb"
        value={eng.colorSpace}
        onChange={(v) => upd('colorSpace', v)}
        options={[
          { id: 'adobe', label: 'Adobe RGB (1998)', sub: 'as in the paper' },
          { id: 'srgb', label: 'sRGB', sub: 'standard screens' }
        ]}
      />
      <Choice
        label="Transfer curve"
        info="transfer"
        value={eng.transfer}
        onChange={(v) => upd('transfer', v)}
        options={[
          { id: 'power', label: 'Power γ', sub: 'as in the paper' },
          { id: 'srgb', label: 'sRGB curve', sub: 'IEC 61966-2-1' }
        ]}
      />
      {eng.transfer === 'power' && <Slider label="Gamma γ" info="gammaExp" value={eng.gamma} min={0.3} max={1} step={0.01} digits={2} onChange={(v) => upd('gamma', v)} />}
      <Slider label="Exposure k" info="exposure" value={eng.exposure} min={0.5} max={2} step={0.01} digits={2} onChange={(v) => upd('exposure', v)} />
      <Slider label="Polars angle φ" info="phi" value={eng.phiDeg} min={0} max={90} step={1} unit="°" onChange={(v) => upd('phiDeg', v)} />
      <Slider label="Sample angle τ" info="tau" value={eng.tauDeg} min={0} max={90} step={1} unit="°" onChange={(v) => upd('tauDeg', v)} />
      <Slider label="Birefringence dispersion D" info="disp" value={eng.dispersion} min={-3} max={3} step={0.05} digits={2} onChange={(v) => upd('dispersion', v)} />
      {nonStandard && (
        <div className="pom-note">
          <AlertTriangle size={15} style={{ flex: 'none', marginTop: 2 }} aria-hidden />
          <span>
            The wedge and chart show φ = {eng.phiDeg}°, τ = {eng.tauDeg}°. Plate colours, the spherulite and single-crystal views and the matcher always use crossed polars (the matcher and plate colours with the sample at 45°).
          </span>
        </div>
      )}
    </Section>
  );

  const figurePanel = (
    <Section title="Figure output" summary={figureSummary} open={open.figure} onToggle={() => flip('figure')}>
      <Choice
        label="Export background"
        info="exportBg"
        value={exportBg}
        onChange={setExportBg}
        cols={3}
        options={[
          { id: 'screen', label: 'Match screen' },
          { id: 'light', label: 'White background' },
          { id: 'dark', label: 'Dark surround' }
        ]}
      />
      <Choice
        label="PNG resolution"
        info="pngRes"
        value={exportScale}
        onChange={setExportScale}
        options={[
          { id: 1, label: '1×' },
          { id: 2, label: '2×' },
          { id: 3, label: '3×' },
          { id: 4, label: '4×' }
        ]}
      />
      <Toggle label="Print engine settings under the figure" info="footSet" checked={showFooter} onChange={setShowFooter} />
      <Toggle label={`Credit line (${APP_META.author}, CC0)`} info="footCred" checked={showCredit} onChange={setShowCredit} />
      {tab === 'chart' && <Toggle label="Include selection marker in exports" info="marker" checked={exportCursor} onChange={setExportCursor} />}
    </Section>
  );

  return (
    <div className="pom" data-theme={uiTheme}>
      <style>{STYLE}</style>
      <header className="pom-top">
        <div style={{ minWidth: 0 }}>
          <h1 className="pom-title">{APP_META.title}</h1>
          <p className="pom-by">
            Interference colours computed from first principles, by {APP_META.author}. Colour model after Sørensen (2013).
          </p>
        </div>
        <button type="button" className="pom-icon" aria-label={uiTheme === 'dark' ? 'Switch to the light theme' : 'Switch to the dark theme'} title={uiTheme === 'dark' ? 'Light theme' : 'Dark theme'} onClick={() => setUiTheme(uiTheme === 'dark' ? 'light' : 'dark')}>
          {uiTheme === 'dark' ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
        </button>
      </header>

      <nav className="pom-tabs" role="tablist" aria-label="Sections">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" className="pom-tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>

      <Wedge
        draw={drawWedgeFn}
        maxG={maxG}
        selG={selG}
        hex={inspected.hex}
        animate
        onPick={(g) => {
          setSelG(g);
        }}
      />
      <div className="pom-read">
        <h2 aria-live="polite">{selName}</h2>
        <div className="pom-stats">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            Drag the lens along the wedge <Info id="wedge" />
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            Γ <b>{Math.round(selG)} nm</b> <Info id="gamma" />
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            d <b>{selD.toFixed(1)} µm</b> <Info id="thickness" />
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            Δn <b>{inspDn.toFixed(4)}</b> <Info id="dn" />
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            order <b className="pom-serif">{getInterferenceOrder(selG).roman}</b> <Info id="order" />
          </span>
        </div>
      </div>

      <main className={tab === 'methods' ? 'pom-main one' : 'pom-main'}>
        {tab !== 'methods' && (
          <aside className="pom-rail" aria-label="Settings">
            {tab === 'chart' && (
              <Section title="Chart" open={open.chart} onToggle={() => flip('chart')} summary={isML ? `Michel-Lévy, to ${maxG} nm` : `Raith–Sørensen, to Δn ${maxDn}`}>
                {isML ? (
                  <Slider label="Largest path difference" info="maxG" value={maxG} min={600} max={6000} step={50} unit="nm" onChange={setMaxG} />
                ) : (
                  <Slider label="Largest birefringence" info="maxDn" value={maxDn} min={0.005} max={0.35} step={0.001} digits={3} onChange={setMaxDn} />
                )}
                <Slider label="Largest thickness" info="maxD" value={maxD} min={5} max={1000} step={1} unit="µm" onChange={setMaxD} />
                <div style={{ display: 'grid', gap: 9 }}>
                  {isML && <Toggle label="Δn lines" info="dnLines" checked={showIso} onChange={setShowIso} />}
                  {isML && <Toggle label="Order markers" info="orderMarks" checked={showOrders} onChange={setShowOrders} />}
                  <Toggle label="30 µm line" info="line30" checked={show30} onChange={setShow30} />
                </div>
                <Pick label="Compensator aid" info="compAid" value={compMode} onChange={setCompMode} options={plateOptions} />
                {compMode === 'custom' && <Slider label="Plate retardation" value={customPlate} min={10} max={1500} step={1} unit="nm" onChange={setCustomPlate} />}
                <div>
                  <div style={{ marginBottom: 8 }}>
                    <Lab info="overlays">Mineral Δn ranges</Lab>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {MINERAL_DN.map((m) => {
                      const on = minerals.includes(m.name);
                      return (
                        <button key={m.name} type="button" className="pom-chip" aria-pressed={on} title={`Δn ${m.lo}${m.hi !== m.lo ? '–' + m.hi : ''}${m.note ? ' (' + m.note + ')' : ''}`} onClick={() => setMinerals((s) => (on ? s.filter((x) => x !== m.name) : [...s, m.name]))}>
                          {m.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </Section>
            )}

            {tab === 'spherulite' && (
              <>
                <Section title="Spherulite" open={open.sph} onToggle={() => flip('sph')} summary={`${sph.sign > 0 ? 'Positive' : 'Negative'}, |Δn| ${sph.dnMax}, P ${sph.pitch} µm`}>
                  <Choice
                    label="Optical sign"
                    info="sign"
                    value={sph.sign}
                    onChange={(v) => updSph('sign', v)}
                    options={[
                      { id: 1, label: 'Positive', sub: 'n radial > n tangential' },
                      { id: -1, label: 'Negative', sub: 'n tangential > n radial' }
                    ]}
                  />
                  <Slider label="|Δn| edge-on" info="dnEdge" value={sph.dnMax} min={0.001} max={0.1} step={0.001} digits={3} onChange={(v) => updSph('dnMax', v)} />
                  <Slider label="Δn flat-on" info="dnFlat" value={sph.dnMin} min={-0.05} max={0.05} step={0.001} digits={3} onChange={(v) => updSph('dnMin', v)} />
                  <Slider label="Band spacing P" info="pitch" value={sph.pitch} min={1} max={80} step={0.5} digits={1} unit="µm" onChange={(v) => updSph('pitch', v)} />
                  <Slider label="Thickness d" info="sphD" value={sph.d} min={1} max={80} step={0.5} digits={1} unit="µm" onChange={(v) => updSph('d', v)} />
                  <Slider label="Radius R" info="radius" value={sph.R} min={10} max={500} step={5} unit="µm" onChange={(v) => updSph('R', v)} />
                  <Slider label="Phase ψ₀" info="phase" value={sph.phaseDeg} min={0} max={180} step={1} unit="°" onChange={(v) => updSph('phaseDeg', v)} />
                  <Choice
                    label="Thickness profile"
                    info="profile"
                    value={sph.profile}
                    onChange={(v) => updSph('profile', v)}
                    cols={2}
                    options={[
                      { id: 'flat', label: 'Flat' },
                      { id: 'wedge', label: 'Wedge rim' },
                      { id: 'dome', label: 'Dome' },
                      { id: 'stepped', label: 'Terraced' }
                    ]}
                  />
                </Section>
                <Section title="Compensator plate" info="plate" open={open.plate} onToggle={() => flip('plate')} summary={sphPlate ? `${sphPlate} nm, γ′ ${plateSign > 0 ? 'NE–SW' : 'NW–SE'}` : 'None'}>
                  <Pick label="Plate" value={sphPlateMode} onChange={setSphPlateMode} options={plateOptions} />
                  {sphPlateMode === 'custom' && <Slider label="Plate retardation" value={sphCustomPlate} min={10} max={1500} step={1} unit="nm" onChange={setSphCustomPlate} />}
                  <Choice
                    label="Slow axis γ′"
                    info="plateAxis"
                    value={plateSign}
                    onChange={setPlateSign}
                    options={[
                      { id: 1, label: 'NE–SW' },
                      { id: -1, label: 'NW–SE' }
                    ]}
                  />
                </Section>
              </>
            )}

            {tab === 'crystal' && (
              <>
                <Section title="Crystal" info="xtal" open={open.xtal} onToggle={() => flip('xtal')} summary={`${xInfo.label}, d ${xtal.d} µm`}>
                  <Choice
                    label="Optical class"
                    info="xClass"
                    value={xtal.cls}
                    onChange={(cls) =>
                      setXtal((s) => {
                        const lo = Math.min(s.n1, s.n3);
                        const hi = Math.max(s.n1, s.n3, lo + 0.01);
                        if (cls === 'biaxial') return { ...s, cls, view: validView(cls, s.view), n1: lo, n3: hi, n2: s.cls === 'biaxial' ? s.n2 : lo + 0.7 * (hi - lo) };
                        if (cls === 'uniaxial') return { ...s, cls, view: validView(cls, s.view), n3: s.n3 === s.n1 ? s.n1 + 0.009 : s.n3 };
                        return { ...s, cls, view: 'oa' };
                      })
                    }
                    options={[
                      { id: 'isotropic', label: 'Isotropic' },
                      { id: 'uniaxial', label: 'Uniaxial' },
                      { id: 'biaxial', label: 'Biaxial' }
                    ]}
                  />
                  {xtal.cls === 'isotropic' && <Slider label="Refractive index n" info="nIso" value={xtal.n1} min={XTAL_N_MIN} max={XTAL_N_MAX} step={0.001} digits={4} onChange={(v) => setXtal((s) => ({ ...s, n1: v, n2: v, n3: v }))} />}
                  {xtal.cls === 'uniaxial' && (
                    <>
                      <Slider label="nω (ordinary)" info="nOmega" value={xtal.n1} min={XTAL_N_MIN} max={XTAL_N_MAX} step={0.001} digits={4} onChange={(v) => setXtal((s) => ({ ...s, n1: v, n2: v }))} />
                      <Slider label="nε (extraordinary)" info="nEps" value={xtal.n3} min={XTAL_N_MIN} max={XTAL_N_MAX} step={0.001} digits={4} onChange={(v) => updX('n3', v)} />
                    </>
                  )}
                  {xtal.cls === 'biaxial' && (
                    <>
                      <Slider label="nα (smallest)" info="nAlpha" value={xtal.n1} min={XTAL_N_MIN} max={XTAL_N_MAX} step={0.001} digits={4} onChange={(v) => setXtal((s) => ({ ...s, n1: Math.min(v, s.n2) }))} />
                      <Slider label="nβ (intermediate)" info="nBeta" value={xtal.n2} min={XTAL_N_MIN} max={XTAL_N_MAX} step={0.0005} digits={4} onChange={(v) => setXtal((s) => ({ ...s, n2: Math.min(s.n3, Math.max(s.n1, v)) }))} />
                      <Slider label="nγ (largest)" info="nGamma" value={xtal.n3} min={XTAL_N_MIN} max={XTAL_N_MAX} step={0.001} digits={4} onChange={(v) => setXtal((s) => ({ ...s, n3: Math.max(v, s.n2) }))} />
                      {xtal.n3 > xtal.n1 && (
                        <>
                          <Choice
                            label="Optic sign"
                            info="twoV"
                            value={xInfo.sign >= 0 ? 1 : -1}
                            onChange={(sg) => setXtal((s) => ({ ...s, n2: nBetaForVz(s.n1, s.n3, sg > 0 ? xInfo.twoV / 2 : 90 - xInfo.twoV / 2) }))}
                            options={[
                              { id: 1, label: 'Positive', sub: 'Z = Bxa' },
                              { id: -1, label: 'Negative', sub: 'X = Bxa' }
                            ]}
                          />
                          <Slider
                            label="2V (sets nβ)"
                            value={Math.round(xInfo.twoV * 10) / 10}
                            min={0.5}
                            max={90}
                            step={0.5}
                            digits={1}
                            unit="°"
                            onChange={(v) => setXtal((s) => ({ ...s, n2: nBetaForVz(s.n1, s.n3, xInfo.sign >= 0 ? v / 2 : 90 - v / 2) }))}
                          />
                        </>
                      )}
                    </>
                  )}
                  <div className="pom-hint" style={{ marginTop: -6 }}>
                    {xInfo.label}
                    {xtal.cls !== 'isotropic' ? `, largest Δn ${xInfo.dnMax.toFixed(4)}` : ''}
                  </div>
                  <Slider label="Thickness d" info="xD" value={xtal.d} min={0.5} max={1000} step={0.5} digits={1} unit="µm" onChange={(v) => updX('d', v)} />
                </Section>

                <Section title="Section and stage" info="xView" open={open.xsec} onToggle={() => flip('xsec')} summary={`Stage ${Math.round(stage)}°, tilt ${xtal.tilt}°`}>
                  {xtal.cls === 'uniaxial' && (
                    <Choice
                      label="Section orientation"
                      info="xView"
                      value={validView('uniaxial', xtal.view)}
                      onChange={(v) => updX('view', v)}
                      options={[
                        { id: 'oa', label: 'Basal', sub: 'c ⊥ section' },
                        { id: 'prism', label: 'Prism', sub: 'c in section' }
                      ]}
                    />
                  )}
                  {xtal.cls === 'biaxial' && (
                    <Choice
                      label="Section orientation"
                      info="xView"
                      value={validView('biaxial', xtal.view)}
                      onChange={(v) => updX('view', v)}
                      cols={2}
                      options={[
                        { id: 'bxa', label: '⊥ Bxa', sub: 'acute bisectrix' },
                        { id: 'oa', label: '⊥ optic axis', sub: 'one melatope' },
                        { id: 'bxo', label: '⊥ Bxo', sub: 'obtuse bisectrix' },
                        { id: 'on', label: '⊥ Y', sub: 'optic normal' }
                      ]}
                    />
                  )}
                  {xtal.cls !== 'isotropic' && (
                    <>
                      <Slider label="Tilt" info="xTilt" value={xtal.tilt} min={0} max={90} step={0.5} digits={1} unit="°" onChange={(v) => updX('tilt', v)} />
                      <Slider label="Tilt direction" info="xTiltAz" value={xtal.tiltAz} min={0} max={359} step={1} unit="°" onChange={(v) => updX('tiltAz', v)} />
                    </>
                  )}
                  <Slider label="Stage" info="xStage" value={Math.round(stage)} min={0} max={359} step={1} unit="°" onChange={(v) => stageTo(v)} />
                  <div>
                    <div style={{ marginBottom: 6 }}>
                      <Lab info="xStageBtns">Turn the stage to</Lab>
                    </div>
                    <div className="pom-btnrow">
                      {!xEquant && <Btn onClick={() => stageTo(-xOrtho.lengthAz)}>Length E–W</Btn>}
                      <Btn onClick={nearestExtinction} disabled={xExt.extinct}>
                        Extinction
                      </Btn>
                      <Btn onClick={() => stageTo(gammaSign - (xEquant ? xOrtho.slowAz : xOrtho.lengthAz))} disabled={xExt.extinct}>
                        45° test
                      </Btn>
                      <Btn onClick={() => setPlaying((v) => !v)} primary={playing}>
                        {playing ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />} {playing ? 'Stop' : 'Rotate'}
                      </Btn>
                    </div>
                  </div>
                  <Choice
                    label="Grain outline"
                    info="xShape"
                    value={xtal.shape}
                    onChange={(v) => updX('shape', v)}
                    cols={3}
                    options={[
                      { id: 'prism', label: 'Prism' },
                      { id: 'lath', label: 'Lath' },
                      { id: 'rhomb', label: 'Rhomb' },
                      { id: 'hexagon', label: 'Hexagon' },
                      { id: 'square', label: 'Square' }
                    ]}
                  />
                  {!xEquant && xtal.cls !== 'isotropic' && (
                    <Slider
                      label={xtal.cls === 'uniaxial' ? 'Length from c-axis trace' : 'Length from Z′'}
                      info="xLength"
                      value={xtal.lengthDeg}
                      min={0}
                      max={180}
                      step={0.5}
                      digits={1}
                      unit="°"
                      onChange={(v) => updX('lengthDeg', v)}
                    />
                  )}
                  <Slider label="Wedge edge" info="xRim" value={Math.round(xtal.rim * 100)} min={0} max={45} step={1} unit="%" onChange={(v) => updX('rim', v / 100)} />
                  <Toggle label="Show vibration directions Z′, X′" info="xVib" checked={showVib} onChange={setShowVib} />
                </Section>

                <Section title="Compensator plate" info="xPlate" open={open.xplate} onToggle={() => flip('xplate')} summary={xPlate ? `${xPlate} nm, γ′ ${xPlateSign > 0 ? 'NE–SW' : 'NW–SE'}` : 'None'}>
                  <Pick label="Plate" value={xPlateMode} onChange={setXPlateMode} options={plateOptions} />
                  {xPlateMode === 'custom' && <Slider label="Plate retardation" value={xCustomPlate} min={10} max={1500} step={1} unit="nm" onChange={setXCustomPlate} />}
                  <Choice
                    label="Slow axis γ′"
                    info="plateAxis"
                    value={xPlateSign}
                    onChange={setXPlateSign}
                    options={[
                      { id: 1, label: 'NE–SW' },
                      { id: -1, label: 'NW–SE' }
                    ]}
                  />
                </Section>

                <Section title="Conoscope" info="cono" open={open.cono} onToggle={() => flip('cono')} summary={`NA ${NA.toFixed(2)}`}>
                  <Slider label="Numerical aperture" info="NA" value={NA} min={0.3} max={0.95} step={0.01} digits={2} onChange={setNA} />
                  <Toggle label="Mark melatopes" info="mela" checked={showMela} onChange={setShowMela} />
                  {xTrace !== null && (
                    <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <Btn onClick={() => stageTo(gammaSign - xTrace)}>Melatopes along γ′ (45° position)</Btn>
                      <Info id="oap45" />
                    </span>
                  )}
                </Section>
              </>
            )}

            {tab === 'matcher' && (
              <Section title="Matching" open={open.match} onToggle={() => flip('match')}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <Btn onClick={() => setEng((s) => ({ ...s, colorSpace: 'srgb', transfer: 'srgb', adapt: true }))}>
                    <Sun size={14} aria-hidden /> Use camera-matching engine settings
                  </Btn>
                  <Info id="camera" />
                </span>
                <Slider label="Sample radius" info="sampleR" value={sampleRad} min={0} max={20} step={1} unit="px" onChange={setSampleRad} />
                <Slider label="Search up to Γ" info="searchMax" value={matchMax} min={600} max={4000} step={50} unit="nm" onChange={setMatchMax} />
                <Slider label="Lightness tolerance k_L" info="kL" value={kL} min={1} max={4} step={0.1} digits={1} onChange={setKL} />
                <Pick label="Plate used for observation B" info="plateB" value={matchPlateMode} onChange={setMatchPlateMode} options={plateOptions.filter((o) => o.id !== 'none')} />
                <Choice
                  label="Known quantity"
                  info="known"
                  value={knownMode}
                  onChange={setKnownMode}
                  options={[
                    { id: 'd', label: 'Thickness d', sub: 'solve for Δn' },
                    { id: 'dn', label: 'Birefringence Δn', sub: 'solve for d' }
                  ]}
                />
                {knownMode === 'd' ? (
                  <Slider label="Thickness d" value={knownD} min={0.5} max={100} step={0.5} digits={1} unit="µm" onChange={setKnownD} />
                ) : (
                  <Slider label="Birefringence Δn" value={knownDn} min={0.001} max={0.2} step={0.001} digits={3} onChange={setKnownDn} hint="Quartz, 0.009, calibrates thin-section thickness" />
                )}
              </Section>
            )}
            {enginePanel}
            {tab !== 'matcher' && figurePanel}
          </aside>
        )}

        <section className="pom-stage">
          {/* ------------------------------ CHARTS ------------------------------ */}
          {tab === 'chart' && (
            <>
              <div className="pom-row" style={{ marginTop: 16 }}>
                <h3 className="pom-h">
                  Specimens <Info id="specimens" />
                </h3>
              </div>
              <div className="pom-strip">
                {groups.map((grp) => (
                  <React.Fragment key={grp}>
                    <span className="pom-grp">{grp}</span>
                    {SPECIMENS.filter((s) => s.group === grp).map((s) => (
                      <button key={s.id} type="button" className="pom-spec" aria-pressed={specimenId === s.id} onClick={() => loadSpecimen(s)} title={`${s.name}: ${s.note}`}>
                        <span className="sw" style={{ background: toHex(...matchColorAt(specimenGamma(s))) }} />
                        <span className="nm">{s.name}</span>
                        <span className="dn">{s.dn > 0 ? `Δn ${s.dn}` : 'isotropic'}</span>
                      </button>
                    ))}
                  </React.Fragment>
                ))}
              </div>
              {specimen && (
                <div className="pom-card">
                  <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                    <h4>
                      {specimen.name} <span className="pom-ash" style={{ fontWeight: 400, fontSize: 15 }}>{specimen.formula}</span>
                    </h4>
                    <button type="button" className="pom-link" onClick={() => setSpecimenId(null)}>
                      Clear specimen
                    </button>
                  </div>
                  <p className="pom-p" style={{ margin: '6px 0 0' }}>
                    {[specimen.system, specimen.optic, specimen.indices].filter(Boolean).join('; ')}. {specimen.note}
                  </p>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '10px 28px', marginTop: 12, alignItems: 'end' }}>
                    <Slider label="Thickness of this specimen" info="specD" value={Math.min(maxD, selD)} min={0.5} max={maxD} step={0.5} digits={1} unit="µm" onChange={setSpecimenThickness} />
                    <p className="pom-p" style={{ margin: 0 }}>
                      As a {specimen.prep}: Γ = {specimenGamma(specimen)} nm, {colourName(matchColorAt(specimenGamma(specimen)), specimenGamma(specimen)).toLowerCase()}.
                    </p>
                  </div>
                </div>
              )}

              <div className="pom-row">
                <h3 className="pom-h">
                  {isML ? 'Michel-Lévy chart' : 'Raith–Sørensen chart'} <Info id="chart" />
                </h3>
                <div className="pom-tools">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                    <Choice
                      value={chartType}
                      onChange={setChartType}
                      options={[
                        { id: 'michel-levy', label: 'Michel-Lévy' },
                        { id: 'raith-sorensen', label: 'Raith–Sørensen' }
                      ]}
                    />
                    <Info id="chartType" />
                  </span>
                  <Btn onClick={exportChartPNG} primary>
                    <Download size={14} aria-hidden /> PNG
                  </Btn>
                  <Btn onClick={exportChartSVG}>
                    <Download size={14} aria-hidden /> SVG
                  </Btn>
                  <Btn onClick={exportCSV}>
                    <Table size={14} aria-hidden /> Colour table (CSV)
                  </Btn>
                  <Info id="exports" />
                </div>
              </div>
              <PlotCanvas draw={drawChartFn} width={CHART_W} height={CHART_H} label={`Interference colour chart; selected path difference ${selG} nm at ${selD} µm`} onPointer={onChartPointer} onKeyDown={onChartKey} hover={hoverChart} fit={chartFit} overlay={drawChartTopFn} />

              <div className="pom-row">
                <h3 className="pom-h">
                  Selected point <Info id="selected" />
                </h3>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '18px 32px' }}>
                <div>
                  <div style={{ marginBottom: 8 }}>
                    <Lab info="withPlate">{chartPlate ? `With the ${chartPlate} nm plate` : 'No compensator selected'}</Lab>
                  </div>
                  <div className="pom-sw3">
                    {[
                      { t: chartPlate ? 'plate subtracts' : 'no plate', g: Math.abs(selG - chartPlate), hex: chartPlate ? compColor(selG, chartPlate, -1).hex : inspected.hex },
                      { t: 'observed', g: selG, hex: inspected.hex },
                      { t: chartPlate ? 'plate adds' : 'no plate', g: selG + chartPlate, hex: chartPlate ? compColor(selG, chartPlate, 1).hex : inspected.hex }
                    ].map((s, i) => (
                      <div key={i}>
                        <div className="c" style={{ background: s.hex }} />
                        <span>{s.t}</span>
                        <b>{Math.round(s.g)} nm</b>
                      </div>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'grid', gap: 14 }}>
                  <Slider label="Path difference Γ" value={Math.min(maxG, selG)} min={0} max={maxG} step={1} unit="nm" onChange={setSelG} />
                  <Slider label="Thickness d" value={Math.min(maxD, selD)} min={0.5} max={maxD} step={0.1} digits={1} unit="µm" onChange={setSelD} />
                </div>
              </div>

              <details className="pom-details" style={{ marginTop: 22 }}>
                <summary>
                  Why clipping matters: linear and display RGB along the wedge <Info id="clipping" />
                </summary>
                <PlotCanvas draw={drawCurvesFn} width={CHART_W} height={300} label="Linear and display RGB versus path difference" fit={fit300} />
              </details>
            </>
          )}

          {/* ------------------------------ SPHERULITE ------------------------------ */}
          {tab === 'spherulite' && (
            <>
              <div className="pom-row" style={{ marginTop: 16 }}>
                <h3 className="pom-h">
                  Presets <Info id="preset" />
                </h3>
              </div>
              <div className="pom-strip">
                {SPHERULITE_PRESETS.map((p, i) => (
                  <button
                    key={p.name}
                    type="button"
                    className="pom-spec"
                    aria-pressed={activePreset === p}
                    onClick={() => setSph((s) => ({ ...s, sign: p.sign, dnMax: p.dnMax, dnMin: p.dnMin, d: p.d, pitch: p.pitch, R: p.R }))}
                  >
                    <Thumb draw={thumbDraws[i]} />
                    <span className="nm">{p.name}</span>
                    <span className="dn">{p.sign > 0 ? 'positive' : 'negative'}</span>
                  </button>
                ))}
              </div>

              <div className="pom-row">
                <h3 className="pom-h">
                  Simulated image <Info id="probe" />
                </h3>
                <div className="pom-tools">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                    <Choice
                      value={triplet ? 't' : 's'}
                      onChange={(v) => setTriplet(v === 't')}
                      options={[
                        { id: 's', label: 'Single view' },
                        { id: 't', label: 'Plate comparison' }
                      ]}
                    />
                    <Info id="view" />
                  </span>
                  <Btn
                    onClick={() => {
                      setSelG(Math.round(Math.abs(probe.gamma)));
                      setSelD(Math.round(probe.d * 10) / 10);
                      setTab('chart');
                    }}
                  >
                    <Crosshair size={14} aria-hidden /> Show probe on chart
                  </Btn>
                  <Btn onClick={exportSphPNG} primary>
                    <Download size={14} aria-hidden /> PNG
                  </Btn>
                </div>
              </div>
              <PlotCanvas draw={drawSphFn} width={SPH_W} height={SPH_H} label="Simulated banded spherulite between crossed polars" onPointer={onSphPointer} hover={hoverSph} fit={sphFit} overlay={drawSphTopFn} />
              <div className="pom-cells">
                {[
                  ['Probe r, θ', `${probeR.toFixed(1)} µm, ${probeAz}°`],
                  ['Lamella tilt ψ', `${probe.psiDeg.toFixed(1)}°`],
                  ['Local thickness', `${probe.d.toFixed(2)} µm`],
                  ['Local Δn, signed', probe.dn.toFixed(4)],
                  ['Sample Γ', `${Math.round(probe.gamma)} nm, order ${getInterferenceOrder(probe.gamma).roman}`],
                  ['Effective Γ here', sphPlate ? `${Math.round(Math.abs(sphPlate + Math.sign(probeU || 1) * probe.gamma))} nm` : `${Math.round(Math.abs(probe.gamma))} nm`]
                ].map(([k, v]) => (
                  <div key={k} className="pom-cell">
                    <span>{k}</span>
                    <b>{v}</b>
                  </div>
                ))}
                <div className="pom-cell">
                  <span>Colour at the probe</span>
                  <b style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <i style={{ width: 16, height: 16, borderRadius: '50%', background: probeColor.hex, border: '1px solid var(--rule)' }} />
                    {probeColor.hex}
                  </b>
                </div>
              </div>

              <div className="pom-row">
                <h3 className="pom-h">
                  Radial profile <Info id="radial" />
                </h3>
                <div className="pom-tools">
                  <Btn onClick={exportRadialPNG}>
                    <Download size={14} aria-hidden /> PNG
                  </Btn>
                </div>
              </div>
              <PlotCanvas draw={drawRadialFn} width={SPH_W} height={300 + footerHeight(footer)} label="Radial path-difference profile and colour strips" fit={fitRadial} overlay={drawRadialTopFn} />
            </>
          )}

          {/* ------------------------------ SINGLE CRYSTAL ------------------------------ */}
          {tab === 'crystal' && (
            <>
              <div className="pom-row" style={{ marginTop: 16 }}>
                <h3 className="pom-h">
                  Crystals <Info id="xPresets" />
                </h3>
              </div>
              <div className="pom-strip">
                {(['Uniaxial', 'Biaxial', 'Isotropic'] as const).map((grp) => (
                  <React.Fragment key={grp}>
                    <span className="pom-grp">{grp}</span>
                    {XTAL_PRESETS.filter((pr) => pr.group === grp).map((pr) => (
                      <button key={pr.id} type="button" className="pom-spec" aria-pressed={activeXtal === pr} onClick={() => loadXtal(pr)} title={`${pr.name}, ${pr.section}`}>
                        <Thumb draw={xThumbs[XTAL_PRESETS.indexOf(pr)]} />
                        <span className="nm">{pr.name}</span>
                        <span className="dn">{pr.section}</span>
                      </button>
                    ))}
                  </React.Fragment>
                ))}
              </div>
              {activeXtal && (
                <div className="pom-card">
                  <h4>
                    {activeXtal.name}, {activeXtal.section} <span className="pom-ash" style={{ fontWeight: 400, fontSize: 15 }}>{activeXtal.formula}</span>
                  </h4>
                  <p className="pom-p" style={{ margin: '6px 0 0' }}>
                    {activeXtal.system}; {xInfo.label.charAt(0).toLowerCase() + xInfo.label.slice(1)};{' '}
                    {activeXtal.cls === 'isotropic'
                      ? `n ${activeXtal.n1.toFixed(3)}`
                      : activeXtal.cls === 'uniaxial'
                        ? `nω ${activeXtal.n1.toFixed(4)}, nε ${activeXtal.n3.toFixed(4)}`
                        : `nα ${activeXtal.n1.toFixed(4)}, nβ ${activeXtal.n2.toFixed(4)}, nγ ${activeXtal.n3.toFixed(4)}`}{' '}
                    (nominal, near 589 nm). {activeXtal.note}
                  </p>
                </div>
              )}

              <div className="pom-row">
                <h3 className="pom-h">
                  Microscope views <Info id="xViews" />
                </h3>
                <div className="pom-tools">
                  <Btn onClick={xtalShowOnChart} disabled={xExt.extinct}>
                    <Crosshair size={14} aria-hidden /> Show on chart
                  </Btn>
                  <Btn onClick={exportXtalPNG} primary>
                    <Download size={14} aria-hidden /> PNG
                  </Btn>
                </div>
              </div>
              <PlotCanvas
                draw={drawXtalFn}
                width={SPH_W}
                height={SPH_H + footerHeight(footer)}
                label={`Single crystal between crossed polars at stage ${Math.round(stage)} degrees, and its conoscopic interference figure`}
                onPointer={onXtalPointer}
                onKeyDown={onXtalKey}
                hover={hoverXtal}
                fit={xtalFitF}
              />
              <div className="pom-cells">
                {[
                  ['Stage', `${Math.round(stage)}°`],
                  ['Section Δn′', xExt.extinct ? '0 (isotropic section)' : xOrtho.dn.toFixed(4)],
                  ['Path difference Γ', xExt.extinct ? '0 nm' : `${Math.round(xOrtho.gamma)} nm, order ${getInterferenceOrder(xOrtho.gamma).roman}`],
                  ['Z′ (slow) now', xExt.extinct ? '—' : `${((((xOrtho.slowAz + stage) % 180) + 180) % 180).toFixed(1)}° from E`],
                  ['Extinction', xExt.extinct ? 'at every angle' : xEquant ? 'equant grain' : xExt.kind === 'inclined' ? `inclined, ${xExt.angle.toFixed(1)}°` : xExt.kind],
                  ['Elongation', xExt.elongation === 'none' ? '—' : xExt.elongation === 'indeterminate' ? 'indeterminate' : `length-${xExt.elongation}`],
                  ['Optic sign, 2V', xtal.cls === 'isotropic' ? 'isotropic' : xtal.cls === 'uniaxial' ? (xInfo.sign > 0 ? 'positive (+)' : xInfo.sign < 0 ? 'negative (−)' : '—') : `${xInfo.sign > 0 ? '+' : xInfo.sign < 0 ? '−' : '±'}, 2V ${xInfo.twoV.toFixed(1)}°`],
                  ['Figure', xFig.label]
                ].map(([k, v]) => (
                  <div key={k} className="pom-cell">
                    <span>{k}</span>
                    <b>{v}</b>
                  </div>
                ))}
              </div>

              <div className="pom-row">
                <h3 className="pom-h">
                  What the views tell you <Info id="xInterp" />
                </h3>
              </div>
              <dl className="pom-dl">
                {xItems.map((it) => (
                  <React.Fragment key={it.k}>
                    <dt>{it.k}</dt>
                    <dd>{it.v}</dd>
                  </React.Fragment>
                ))}
              </dl>

              <div className="pom-row">
                <h3 className="pom-h">
                  Stage rotation <Info id="xRot" />
                </h3>
                <div className="pom-tools">
                  <Btn onClick={exportRotPNG}>
                    <Download size={14} aria-hidden /> PNG
                  </Btn>
                  <Btn onClick={exportRotCSV}>
                    <Table size={14} aria-hidden /> CSV
                  </Btn>
                </div>
              </div>
              <PlotCanvas draw={drawRotFn} width={CHART_W} height={260 + footerHeight(footer)} label="Grain colour and brightness over one turn of the stage" onPointer={onRotPointer} fit={rotFit} />
            </>
          )}

          {/* ------------------------------ MATCHER ------------------------------ */}
          {tab === 'matcher' && (
            <>
              <div className="pom-row" style={{ marginTop: 16 }}>
                <h3 className="pom-h">
                  Observed colours <Info id="slots" />
                </h3>
              </div>
              <p className="pom-p">
                Load a crossed-polar micrograph and click a uniform area of a grain. Record A without a plate. If you can, record B on the same spot with the plate inserted where it adds: a second observation usually settles the order.
              </p>
              <div className="pom-tools" style={{ marginBottom: 12 }}>
                <label className="pom-btn" data-primary="true" style={{ cursor: 'pointer' }}>
                  <Upload size={14} aria-hidden /> Load image
                  <input type="file" accept="image/*" style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }} onChange={(e) => loadImageFile((e.target as HTMLInputElement).files && (e.target as HTMLInputElement).files![0])} />
                </label>
                <Info id="loadImg" />
                {imgName && <span className="pom-ash" style={{ fontSize: 13, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{imgName}</span>}
                <span className="pom-ash" style={{ fontSize: 13 }}>
                  Clicks set
                </span>
                <Choice
                  value={slot}
                  onChange={setSlot}
                  options={[
                    { id: 'A', label: 'A: no plate' },
                    { id: 'B', label: 'B: + plate' }
                  ]}
                />
              </div>
              <div
                className="pom-drop"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  loadImageFile(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]);
                }}
              >
                {img ? (
                  <canvas ref={imgCanvasRef} onPointerDown={onImagePointer} style={{ display: 'block', maxWidth: '100%', height: 'auto', cursor: 'crosshair', touchAction: 'pan-y' }} />
                ) : (
                  <span style={{ padding: 24 }}>Drop a micrograph here, or try a sample colour below</span>
                )}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, margin: '12px 0' }}>
                <Lab info="samples">Sample colours</Lab>
                {SAMPLE_GAMMAS.map((g) => {
                  const c = matchColorAt(g);
                  return (
                    <button
                      key={g}
                      type="button"
                      className="pom-chip"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      onClick={() => {
                        setObsA(c);
                        setObsB(null);
                      }}
                    >
                      <i style={{ width: 12, height: 12, borderRadius: '50%', background: toHex(...c), border: '1px solid var(--rule)' }} />
                      {colourName(c, g).replace('-order', '')}
                    </button>
                  );
                })}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
                {(['A', 'B'] as const).map((k) => {
                  const v = k === 'A' ? obsA : obsB;
                  const set = k === 'A' ? setObsA : setObsB;
                  const hex = v ? toHex(v[0], v[1], v[2]) : '#808080';
                  return (
                    <div key={k} className="pom-card" style={{ display: 'flex', alignItems: 'center', gap: 12, margin: 0 }}>
                      <input type="color" aria-label={`Observation ${k} colour`} value={hex.toLowerCase()} onChange={(e) => set(hexToRgb((e.target as HTMLInputElement).value))} style={{ width: 42, height: 42, border: 0, padding: 0, background: 'none', cursor: 'pointer', flex: 'none' }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13.5 }}>{k === 'A' ? 'A: crossed polars' : `B: with the ${matchPlate} nm plate, adding`}</div>
                        <span className="pom-numbox" style={{ marginTop: 3 }}>
                          <input
                            key={hex + String(!!v)}
                            type="text"
                            aria-label={`Observation ${k} hex colour`}
                            defaultValue={v ? hex : ''}
                            placeholder="#RRGGBB"
                            style={{ width: 96, textAlign: 'left' }}
                            onBlur={(e) => {
                              const c = hexToRgb((e.target as HTMLInputElement).value);
                              if (c) set(c);
                            }}
                          />
                        </span>
                      </div>
                      {v && (
                        <button type="button" className="pom-icon" style={{ width: 30, height: 30 }} onClick={() => set(null)} aria-label={`Clear observation ${k}`}>
                          <X size={15} aria-hidden />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pom-row">
                <h3 className="pom-h">
                  Candidate retardations <Info id="cands" />
                </h3>
              </div>
              {!match ? (
                <p className="pom-p">Set observation A, from a micrograph or a sample colour, to rank candidate path differences.</p>
              ) : (
                <>
                  <PlotCanvas draw={drawMatchFn} width={CHART_W} height={220} label="Colour difference versus path difference" fit={fit220} />
                  <div style={{ overflowX: 'auto', marginTop: 8 }}>
                    <table className="pom-table">
                      <thead>
                        <tr>
                          <th>Rank</th>
                          <th>Γ (nm)</th>
                          <th>Order</th>
                          <th>ΔE₀₀</th>
                          <th>Predicted A{obsB ? ' and B' : ''}</th>
                          <th>{knownMode === 'd' ? `Δn at d = ${knownD} µm` : `d at Δn = ${knownDn}`}</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {match.candidates.map((c, i) => (
                          <tr key={c.gamma}>
                            <td>{i + 1}</td>
                            <td>
                              <b>{c.gamma}</b>
                            </td>
                            <td className="pom-serif">{getInterferenceOrder(c.gamma).roman}</td>
                            <td>
                              {c.dE.toFixed(1)} <span className="pom-ash">{c.dE < 5 ? 'close' : c.dE < 12 ? 'fair' : 'poor'}</span>
                            </td>
                            <td>
                              <span style={{ display: 'inline-flex', gap: 4 }}>
                                <i style={{ width: 26, height: 16, borderRadius: 3, background: toHex(...matchColorAt(c.gamma)), border: '1px solid var(--rule)' }} />
                                {obsB && <i style={{ width: 26, height: 16, borderRadius: 3, background: toHex(...matchColorAt(c.gamma + matchPlate)), border: '1px solid var(--rule)' }} />}
                              </span>
                            </td>
                            <td>{knownMode === 'd' ? (c.gamma / (1000 * knownD)).toFixed(4) : `${(c.gamma / (1000 * knownDn)).toFixed(1)} µm`}</td>
                            <td style={{ textAlign: 'right' }}>
                              <button
                                type="button"
                                className="pom-link"
                                onClick={() => {
                                  setSelG(c.gamma);
                                  setSelD(knownMode === 'd' ? knownD : Math.round((c.gamma / (1000 * knownDn)) * 10) / 10);
                                  setTab('chart');
                                }}
                              >
                                Show on chart
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="pom-p" style={{ marginTop: 10 }}>
                    Camera white balance, exposure and lens tint all shift colours. Calibrate on a known grain, such as quartz at 30 µm, before measuring unknowns.
                  </p>
                </>
              )}
            </>
          )}

          {/* ------------------------------ METHODS & CODE ------------------------------ */}
          {tab === 'methods' && (
            <div className="pom-prose">
              <h3>Getting started</h3>
              <ol>
                <li>Drag the lens along the wedge at the top. The colour’s name, path difference and order update as you move.</li>
                <li>Open Charts and choose a specimen, such as quartz or calcite, to see where it sits on the chart at a standard thickness.</li>
                <li>Open Spherulite POM, pick a preset, and switch between single view and plate comparison.</li>
                <li>Open Single crystal, pick a crystal such as calcite or muscovite, turn the stage, and compare the grain in parallel light with its conoscopic interference figure. Insert the plate to read the sign of elongation and the optic sign.</li>
                <li>Open Colour → Γ and try a sample colour, or load your own micrograph and click a grain.</li>
              </ol>
              <p>Every option has a small “i” button beside it that explains what it is and what it does.</p>

              <h3>From spectrum to screen</h3>
              <p>
                For each wavelength λ from 360 to 830 nm, the light transmitted through polariser, crystal and analyser is <em className="eq">L = cos²φ − sin 2(τ − φ) · sin 2τ · sin²(πΓ/λ)</em> (Bloss 1999). For crossed polars with the crystal at 45° this reduces to <em className="eq">L = sin²(πΓ/λ)</em>.
              </p>
              <p>
                The spectrum is weighted by the light source and the CIE 1931 colour-matching functions to give XYZ, converted to RGB (Adobe RGB in the paper), clipped to the range 0 to 1 and gamma-encoded. Older printed charts show saturated green in the lower second order; the calculation, like quartz-wedge photographs, shows blue and turquoise grading through greenish white into yellow.
              </p>

              <h3>Compensators and spherulites</h3>
              <p>
                With a plate of retardation Γp at 45° and a crystal whose slow axis is at angle α, the crossed-polar transmission is exactly <em className="eq eq-wrap"><span>(1 − u²) sin²(πΓp/λ)</span> + <span>½u(u + 1) sin²(π(Γp + Γ)/λ)</span> + <span>½u(u − 1) sin²(π(Γp − Γ)/λ)</span></em>, with <em className="eq">u = sin 2α</em>. In a spherulite the slow axis is radial or tangential, so u = ±sin 2θ at azimuth θ, and three spectra per radius give the whole image, including the dark or tinted cross.
              </p>
              <p>
                Banding is modelled as lamellae twisting about the radius: <em className="eq">Δn(r) = s [Δn edge · sin²ψ + Δn flat · cos²ψ]</em>, with <em className="eq">ψ = πr/P + ψ₀</em>. A negative flat-on value reverses the local sign, so addition and subtraction colours swap between neighbouring bands.
              </p>

              <h3>Single crystals</h3>
              <p>
                A crystal’s optics are described by its indicatrix: principal indices nα ≤ nβ ≤ nγ along X, Y and Z (uniaxial: nω and nε, with c as the optic axis). For light travelling in any direction, the two allowed vibration directions and their indices are the axes of the indicatrix section normal to that direction. The studio finds them exactly, as the eigenvectors of the 2 × 2 matrix of 1/n² in that plane. The slow one (larger index) is Z′ and the fast one X′.
              </p>
              <p>
                In parallel (orthoscopic) light the section’s birefringence gives <em className="eq">Γ = 1000 · d · (n′γ − n′α)</em>. The grain is extinct whenever Z′ is parallel to a polariser, four times per turn of the stage. The extinction angle is the angle between the grain’s length and the nearer vibration direction, and the grain is length-slow when Z′ lies within 45° of its length.
              </p>
              <p>
                In convergent (conoscopic) light every point of the figure is one direction of light. Radius ρ maps to <em className="eq">sin θ = NA · ρ</em> in air (Abbe sine condition), refracted into the crystal at nβ (nω). The path difference is <em className="eq">Γ = 1000 d [√(n′s² − sin²θ) − √(n′f² − sin²θ)]</em>, and the colour follows from the same exact two-retarder transmission as for spherulites, with u = sin 2β for the local slow direction β. Isogyres are where Z′ is parallel to a polariser, isochromes are lines of equal Γ, and melatopes are the optic axes, where Γ = 0.
              </p>
              <p>
                The optic angle follows from the indices: <em className="eq">tan² Vz = (1/nα² − 1/nβ²) / (1/nβ² − 1/nγ²)</em>, positive when Vz &lt; 45°. The apparent angle in air is <em className="eq">sin E = nβ sin V</em> (Mallard). The engine was checked against full Jones calculus, the analytic extraordinary index of uniaxial crystals, and these relations.
              </p>

              <h3>Limitations</h3>
              <ul>
                <li>Absorption and pleochroism (biotite, tourmaline) are not modelled; real colours are darker or tinted.</li>
                <li>Compensator plates are treated as dispersion-free.</li>
                <li>Spherulites are radially symmetric with fibrils in the section plane; tilt and overlap are ignored.</li>
                <li>Single crystals: optical activity is ignored (a thick basal quartz plate shows colour at the centre of its figure instead of a black cross), as are dispersion of the optic axes (r &lt; v, r &gt; v) and reflection losses at oblique incidence. The conoscope uses the plane-parallel-plate path difference with the wave normal refracted at nβ (nω) and projects vibration directions onto the stage. Path differences above 20 000 nm are shown as high-order white.</li>
                <li>Specimen constants are nominal handbook values near 589 nm; natural minerals vary with composition.</li>
                <li>Screens differ; the chart is exact only on a calibrated display.</li>
              </ul>

              <h3>Licence and citation</h3>
              <p>
                {APP_META.role}. Version {APP_META.version}.{APP_META.affiliation ? ` ${APP_META.affiliation}.` : ''}
                {APP_META.contact ? ` Contact: ${APP_META.contact}.` : ''}
              </p>
              <p>
                <a href={APP_META.licenseUrl} target="_blank" rel="noopener noreferrer">
                  {APP_META.license}
                </a>
                . {APP_META.licenseNote} The run-time libraries keep their own permissive licences (React or Preact, MIT; lucide icons, ISC); the Old Standard typeface is under the SIL Open Font License. The colour method follows Sørensen (2013); no text or figures from that paper are reproduced.
              </p>
              <p style={{ color: 'var(--ink)' }}>{citationText()}</p>
              <p style={{ color: 'var(--ink)' }}>
                Sørensen, B.E. (2013). A revised Michel-Lévy interference colour chart based on first-principles calculations. Eur. J. Mineral. 25, 5–10. https://doi.org/10.1127/0935-1221/2013/0025-2252
              </p>

              <div className="pom-row" style={{ maxWidth: 'none' }}>
                <h3 className="pom-h" style={{ margin: 0 }}>
                  Reproduce offline <Info id="code" />
                </h3>
                <div className="pom-tools">
                  <Choice
                    value={codeLang}
                    onChange={setCodeLang}
                    options={[
                      { id: 'python', label: 'Python' },
                      { id: 'matlab', label: 'MATLAB / Octave' }
                    ]}
                  />
                  <Btn onClick={onCopy} primary>
                    {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />} {copied ? 'Copied' : 'Copy'}
                  </Btn>
                  <Btn onClick={onDownloadCode}>
                    <Download size={14} aria-hidden /> Download
                  </Btn>
                </div>
              </div>
              <pre className="pom-code">
                <code>{code}</code>
              </pre>
            </div>
          )}
        </section>
      </main>

      <footer className="pom-foot">
        <span>
          {APP_META.title}, version {APP_META.version}. {APP_META.role}.
        </span>
        <span>
          <a href={APP_META.licenseUrl} target="_blank" rel="noopener noreferrer">
            {APP_META.license}
          </a>
          : free to use, adapt and publish.
        </span>
      </footer>

      {dialog && (
        <div className="pom-shade" role="dialog" aria-modal="true" aria-label={`Export ${dialog.filename}`} onClick={() => setDialog(null)}>
          <div className="pom-dialog" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <div className="pom-serif" style={{ fontSize: 19, fontWeight: 700 }}>
                  {dialog.filename}
                </div>
                {dialog.note && <div className="pom-ash" style={{ fontSize: 13 }}>{dialog.note}</div>}
              </div>
              <button type="button" className="pom-icon" style={{ width: 32, height: 32 }} onClick={() => setDialog(null)} aria-label="Close">
                <X size={16} aria-hidden />
              </button>
            </div>
            <p className="pom-p" style={{ margin: '10px 0' }}>
              The download should have started. If your browser or the hosting page blocked it, {dialog.kind === 'image' ? 'right-click the image and choose “Save image as…”' : 'select the text below and copy it'}.
            </p>
            {dialog.kind === 'image' ? (
              <img src={dialog.url} alt={dialog.filename} style={{ display: 'block', maxWidth: '100%', height: 'auto', borderRadius: 8, background: '#fff' }} />
            ) : (
              <textarea readOnly value={dialog.text} className="pom-code" style={{ width: '100%', height: 300, border: 0, resize: 'vertical' }} onFocus={(e) => (e.target as HTMLTextAreaElement).select()} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
