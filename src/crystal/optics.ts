import { Mat3, mulMM, mulMV, Vec3 } from '../engine/colorspace';
import { compensatedLinRGB, SpectralBasis, spectralToLinRGB } from '../engine/spectral';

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

export const M_ID: Mat3 = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1]
];
// Columns are the lab images of crystal X, Y, Z.
export const M_X_UP_Z_EAST: Mat3 = [
  [0, 0, 1],
  [0, -1, 0],
  [1, 0, 0]
];
export const M_Z_EAST_X_DOWN: Mat3 = [
  [0, 0, 1],
  [0, 1, 0],
  [-1, 0, 0]
];
export const M_Y_UP_Z_EAST: Mat3 = [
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
export function sectionEigen(e1: Vec3, e2: Vec3, eta: Vec3) {
  const p = e1[0] * e1[0] * eta[0] + e1[1] * e1[1] * eta[1] + e1[2] * e1[2] * eta[2];
  const r = e2[0] * e2[0] * eta[0] + e2[1] * e2[1] * eta[1] + e2[2] * e2[2] * eta[2];
  const q = e1[0] * e2[0] * eta[0] + e1[1] * e2[1] * eta[1] + e1[2] * e2[2] * eta[2];
  const mean = 0.5 * (p + r);
  const rad = Math.sqrt(0.25 * (p - r) * (p - r) + q * q);
  // smaller eigenvalue of η = larger index = slow wave; the larger eigenvalue's vector lies at ½·atan2(2q, p − r)
  return { nS: 1 / Math.sqrt(mean - rad), nF: 1 / Math.sqrt(mean + rad), chiS: 0.5 * Math.atan2(2 * q, p - r) + Math.PI / 2 };
}

export const etaOf = (p: XtalParams): Vec3 => principalIndices(p).map((n) => 1 / (n * n)) as Vec3;
export const wrap180 = (deg: number) => ((deg % 180) + 180) % 180;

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
