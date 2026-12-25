/**
 * Readable reference checks of the physics, one fact per test.
 * tests/golden.test.ts guards every number and colour against v2.2.0; this file states *why* the numbers are right:
 * published quality-control colours, textbook relations and independent calculations
 * (explicit Jones matrices, analytic uniaxial indices, a numerical optic-axis search).
 */
import { describe, expect, it } from 'vitest';
import { buildSpectralBasis, compensatedLinRGB, spectralToLinRGB, SORENSEN_DEFAULTS } from '../src/engine/spectral';
import { buildEncoder, buildLUT, encodeColor } from '../src/engine/encode';
import { getInterferenceOrder } from '../src/engine/order';
import { matchRetardation } from '../src/engine/matcher';
import type { Vec3 } from '../src/engine/colorspace';
import { SPECIMENS, specimenGamma } from '../src/data/specimens';
import {
  biaxialVz,
  buildCompLUT,
  compLin,
  COMP_LUT_CAP,
  conoPoint,
  extinctionInfo,
  melatopes,
  nBetaForVz,
  opticInfo,
  orthoState,
  plateU,
  sectionEigen,
  xtalRotation,
  type XtalParams
} from '../src/crystal/optics';
import { XTAL_PRESETS, presetParams } from '../src/crystal/presets';
import { apparent2E } from '../src/crystal/interpret';

// The engine exactly as the app opens: Sørensen (2013) defaults, crossed polars, sample at 45°.
const D = SORENSEN_DEFAULTS;
const basis = buildSpectralBasis(D);
const enc = buildEncoder(D.transfer, D.gamma);
const lut = buildLUT(basis, 90, 45, 3800);
const chart = (g: number) => encodeColor(lut.lin(g), enc);
const display = (lin: ArrayLike<number>) => encodeColor([lin[0], lin[1], lin[2]], enc);
const NA = 0.85;
const preset = (id: string) => {
  const p = XTAL_PRESETS.find((x) => x.id === id);
  if (!p) throw new Error(`no preset ${id}`);
  return p;
};
const crystal = (over: Partial<XtalParams>): XtalParams => ({
  cls: 'uniaxial', n1: 1.5442, n2: 1.5442, n3: 1.5533, d: 30, view: 'oa', tilt: 0, tiltAz: 0, shape: 'hexagon', lengthDeg: 0, rim: 0,
  ...over
});
const rad = (deg: number) => (deg * Math.PI) / 180;

describe('Michel-Lévy colours (Sørensen 2013 defaults)', () => {
  it.each([
    [0, '#000000'],
    [250, '#FFF7EF'],
    [551, '#5600A3'],
    [650, '#3191F1'],
    [1102, '#9824E9']
  ])('Γ = %i nm is %s', (g, hex) => {
    expect(chart(g).hex.toUpperCase()).toBe(hex);
  });

  it('the 551 nm plate added to 650 nm gives #00A6D1 (the matcher\'s second observation)', () => {
    expect(chart(650 + 551).hex.toUpperCase()).toBe('#00A6D1');
  });
});

describe('interference order (order step 551 nm; a boundary value belongs to the lower order)', () => {
  it.each([
    [0, 'I'],
    [550.9, 'I'],
    [551, 'I'],
    [551.1, 'II'],
    [1102, 'II'],
    [1102.0001, 'III'],
    [-600, 'II']
  ])('%f nm is order %s', (g, roman) => {
    expect(getInterferenceOrder(g).roman).toBe(roman);
  });
});

describe('specimen library: Γ = 1000 · d · Δn at the default thickness', () => {
  const expected: Record<string, number> = {
    quartz: 273, calcite: 5160, sapphire: 240, mgf2: 354, rutile: 1435, ice: 700, fluorite: 0,
    gypsum: 300, olivine: 1080, muscovite: 1200, zircon: 1650, lambda: 551, quarter: 147
  };
  it.each(Object.entries(expected))('%s: %i nm', (id, gamma) => {
    const s = SPECIMENS.find((x) => x.id === id)!;
    expect(specimenGamma(s)).toBe(gamma);
    expect(specimenGamma(s)).toBe(Math.round(1000 * s.d * s.dn));
  });
});

describe('colour → Γ matcher (CIEDE2000, kL = 1.5)', () => {
  const A: Vec3 = [49, 145, 241]; // #3191F1
  const B: Vec3 = [0, 166, 209]; // #00A6D1
  const rgbAt = (g: number) => chart(g).rgb;
  it('one observation: 650 nm (ΔE 0.0), then 1177 nm (ΔE 1.9)', () => {
    const c = matchRetardation(rgbAt, A, null, 530, 2000, 1.5).candidates;
    expect(c[0].gamma).toBe(650);
    expect(c[0].dE).toBeCloseTo(0, 1);
    expect(c[1].gamma).toBe(1177);
    expect(c[1].dE.toFixed(1)).toBe('1.9');
  });
  it('adding the 551 nm plate observation separates the orders: 650 nm (ΔE 0.0), 1168 nm (ΔE 10.9)', () => {
    const c = matchRetardation(rgbAt, A, B, 551, 2000, 1.5).candidates;
    expect(c[0].gamma).toBe(650);
    expect(c[0].dE).toBeCloseTo(0, 1);
    expect(c[1].gamma).toBe(1168);
    expect(c[1].dE.toFixed(1)).toBe('10.9');
  });
});

// ---------------------------------------------------------------------------------------------
// Independent Jones calculus: polariser E–W, sample retarder, compensator plate, analyser N–S.
type C = [number, number];
type J = [[C, C], [C, C]];
const cmul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const cadd = (a: C, b: C): C => [a[0] + b[0], a[1] + b[1]];
/** Linear retarder: slow axis at `az` (deg, anticlockwise from E), retardation `gammaNm` at wavelength `lam`. */
function retarder(az: number, gammaNm: number, lam: number): J {
  const d = (Math.PI * gammaNm) / lam; // half the phase difference
  const c = Math.cos(rad(az));
  const s = Math.sin(rad(az));
  const slow: C = [Math.cos(d), -Math.sin(d)];
  const fast: C = [Math.cos(d), Math.sin(d)];
  // R(az) · diag(slow, fast) · R(−az)
  return [
    [cadd(cmul([c * c, 0], slow), cmul([s * s, 0], fast)), cadd(cmul([c * s, 0], slow), cmul([-c * s, 0], fast))],
    [cadd(cmul([c * s, 0], slow), cmul([-c * s, 0], fast)), cadd(cmul([s * s, 0], slow), cmul([c * c, 0], fast))]
  ];
}
/** Transmission between crossed polars: light passes the sample, then the plate. */
function jonesT(sampleAz: number, sampleNm: number, plateAz: number, plateNm: number, lam: number): number {
  const s = retarder(sampleAz, sampleNm, lam);
  const p = retarder(plateAz, plateNm, lam);
  // E = P · S · (1, 0); keep the N–S component
  const ex = s[0][0];
  const ey = s[1][0];
  const out = cadd(cmul(p[1][0], ex), cmul(p[1][1], ey));
  return out[0] * out[0] + out[1] * out[1];
}

describe('two-retarder transmission equals explicit Jones calculus', () => {
  it('T is quadratic in u = sin 2α: (1 − u²)T(0) + ½u(u+1)T(+1) + ½u(u−1)T(−1)', () => {
    let worst = 0;
    for (let k = 0; k < 400; k++) {
      const a = (k * 37.3) % 180;
      const gs = (k * 113.7) % 2500;
      const gp = [147, 530, 551][k % 3];
      const lam = 380 + ((k * 7.9) % 400);
      const u = Math.sin(rad(2 * a));
      const t1 = (Math.PI * gs) / lam;
      const t2 = (Math.PI * gp) / lam;
      const formula = (1 - u * u) * Math.sin(t2) ** 2 + 0.5 * u * (u + 1) * Math.sin(t1 + t2) ** 2 + 0.5 * u * (u - 1) * Math.sin(t2 - t1) ** 2;
      worst = Math.max(worst, Math.abs(formula - jonesT(a, gs, 45, gp, lam)));
    }
    expect(worst).toBeLessThan(1e-12);
  });

  it('the compensator look-up table gives the Jones colour at any slow-axis angle (plate NE–SW and NW–SE)', () => {
    const plate = 530;
    const L = buildCompLUT(basis, plate, 3000);
    let worst = 0;
    for (const sign of [1, -1] as const)
      for (let az = 0; az < 180; az += 7.5)
        for (const g of [0, 40, 137, 530, 1201, 2777]) {
          const out = [0, 0, 0];
          compLin(L, g, plateU(az, sign), out);
          const ref = spectralToLinRGB(basis, (_i, lam) => jonesT(az, g, sign > 0 ? 45 : 135, plate, lam));
          for (let ch = 0; ch < 3; ch++) worst = Math.max(worst, Math.abs(out[ch] - ref[ch]));
        }
    expect(worst).toBeLessThan(2e-6); // float32 table storage
  });

  it('every conoscope pixel matches Jones calculus for its slow direction (all crystal presets, within one 8-bit level)', () => {
    let worst = 0;
    for (const pr of XTAL_PRESETS) {
      const p = presetParams(pr);
      if (p.cls === 'isotropic') continue;
      const R = xtalRotation(p, pr.stage);
      const L = buildCompLUT(basis, 530, COMP_LUT_CAP);
      for (const rho of [0, 0.3, 0.6, 0.9])
        for (let k = 0; k < 8; k++) {
          const q = conoPoint(p, R, NA, rho, (k * Math.PI) / 4 + 0.2);
          if (q.gamma > COMP_LUT_CAP - 2) continue;
          const out = [0, 0, 0];
          compLin(L, q.gamma, plateU(q.slowAz, 1), out);
          const ref = spectralToLinRGB(basis, (i, lam) => jonesT(q.slowAz, q.gamma * basis.disp[i], 45, 530, lam));
          const a = display(out).rgb;
          const b = display(ref).rgb;
          for (let ch = 0; ch < 3; ch++) worst = Math.max(worst, Math.abs(a[ch] - b[ch]));
        }
    }
    expect(worst).toBeLessThanOrEqual(1);
  });

  it('sample alone (u = 0 term, no plate) reduces to sin²(πΓ/λ)', () => {
    const a = compensatedLinRGB(basis, 0, 650, 0);
    const b = lut.lin(650);
    for (let ch = 0; ch < 3; ch++) expect(a[ch]).toBeCloseTo(b[ch], 6);
  });
});

describe('plate convention: γ′ at +45° (NE–SW) is plateSign +1', () => {
  it('slow direction NE–SW adds, NW–SE subtracts; reversing the plate swaps them', () => {
    expect(plateU(45, 1)).toBeCloseTo(1, 12);
    expect(plateU(135, 1)).toBeCloseTo(-1, 12);
    expect(plateU(45, -1)).toBeCloseTo(-1, 12);
    expect(plateU(0, 1)).toBeCloseTo(0, 12);
  });
});

describe('uniaxial conoscope: Γ(θ) equals the analytic extraordinary index', () => {
  // 1/nₑ(θ)² = cos²θ/nω² + sin²θ/nε², θ = angle between the wave normal and the c-axis
  const cases: [string, XtalParams][] = [
    ['quartz, c vertical', crystal({})],
    ['calcite, c vertical', crystal({ n1: 1.6584, n2: 1.6584, n3: 1.4864, d: 10 })],
    ['quartz, c tilted 25° towards 60°', crystal({ tilt: 25, tiltAz: 60 })],
    ['calcite rhomb preset', presetParams(preset('calcite-rhomb'))]
  ];
  it.each(cases)('%s', (_label, p) => {
    const R = xtalRotation(p, 17);
    const c: Vec3 = [R[0][2], R[1][2], R[2][2]]; // c-axis in lab axes
    const nO = p.n1;
    const nE = p.n3;
    let worst = 0;
    for (const rho of [0, 0.2, 0.5, 0.8, 1])
      for (let k = 0; k < 12; k++) {
        const phi = (k * Math.PI) / 6 + 0.05;
        const sa = NA * rho;
        const sth = sa / nO;
        const cth = Math.sqrt(1 - sth * sth);
        const kv: Vec3 = [sth * Math.cos(phi), sth * Math.sin(phi), cth];
        const cos = kv[0] * c[0] + kv[1] * c[1] + kv[2] * c[2];
        const ne = 1 / Math.sqrt((cos * cos) / (nO * nO) + (1 - cos * cos) / (nE * nE));
        const [ns, nf] = ne > nO ? [ne, nO] : [nO, ne];
        const expected = 1000 * p.d * (Math.sqrt(ns * ns - sa * sa) - Math.sqrt(nf * nf - sa * sa));
        worst = Math.max(worst, Math.abs(conoPoint(p, R, NA, rho, phi).gamma - expected));
      }
    expect(worst).toBeLessThan(1e-6);
  });
});

describe('crystal presets agree with published data (sources in src/crystal/presets.ts)', () => {
  const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;

  it('calcite rhomb: the optic axis is 44.6° from the cleavage normal (tan ρ = c / 2√3a, Effenberger et al. 1981)', () => {
    const rho = (Math.atan(17.061 / (2 * Math.sqrt(3) * 4.9896)) * 180) / Math.PI;
    expect(rho.toFixed(2)).toBe('44.63');
    expect(near(preset('calcite-rhomb').tilt, rho, 0.05)).toBe(true);
  });

  it('gypsum (010) flake: indices within 0.0006 of the Handbook (1.521, 1.523, 1.530), 2V within 1° of 58°, Z∧c = 52°', () => {
    const p = preset('gypsum-010');
    [p.n1, p.n2, p.n3].forEach((n, i) => expect(near(n, [1.521, 1.523, 1.53][i], 0.0006)).toBe(true));
    expect(near(opticInfo(presetParams(p)).twoV, 58, 1)).toBe(true);
    expect(p.view).toBe('on'); // Y = b is normal to the (010) flake, so the flake contains X and Z
    expect(p.lengthDeg).toBe(52);
  });

  it('barite: indices round to 1.636, 1.637, 1.648 and 2V lies in the measured 36–40°', () => {
    const p = preset('barite-bxa');
    expect([p.n1, p.n2, p.n3].map((n) => n.toFixed(3))).toEqual(['1.636', '1.637', '1.648']);
    const v = opticInfo(presetParams(p)).twoV;
    expect(v >= 36 && v <= 40).toBe(true);
  });

  it.each(['olivine-oa', 'olivine-001'])('%s (Fo≈90): nα 1.654, nγ 1.691 (±0.001), nβ 1.670–1.6725, 2Vz 87–89°', (id) => {
    const p = preset(id);
    expect(near(p.n1, 1.654, 0.001) && near(p.n3, 1.691, 0.001)).toBe(true);
    expect(p.n2 >= 1.67 && p.n2 <= 1.6725).toBe(true);
    const info = opticInfo(presetParams(p));
    expect(info.sign).toBe(1);
    expect(info.twoV >= 87 && info.twoV <= 89).toBe(true);
  });
});

describe('biaxial optic angle', () => {
  it.each([
    ['muscovite-flake', -1, 44.8],
    ['aragonite-basal', -1, 19.3],
    ['barite-bxa', 1, 37.1],
    ['gypsum-010', 1, 57.6],
    ['olivine-001', 1, 87.9]
  ])('%s: sign %i, 2V = %f°', (id, sign, twoV) => {
    const info = opticInfo(presetParams(preset(id)));
    expect(info.sign).toBe(sign);
    expect(info.twoV.toFixed(1)).toBe(twoV.toFixed(1));
  });

  it('Vz from tan²Vz = (1/nα² − 1/nβ²)/(1/nβ² − 1/nγ²) equals a numerical search for the circular section', () => {
    for (const [nA, nB, nG] of [
      [1.56, 1.594, 1.6],
      [1.53, 1.68, 1.685],
      [1.636, 1.637, 1.648],
      [1.5205, 1.5226, 1.5296],
      [1.651, 1.669, 1.689],
      [1.5, 1.6, 1.7]
    ]) {
      const eta: Vec3 = [1 / nA ** 2, 1 / nB ** 2, 1 / nG ** 2];
      // wave normal (sin v, 0, cos v): the section holds Y (index nβ) and e1 = (cos v, 0, −sin v)
      const indexAlong = (v: number) => 1 / Math.sqrt(Math.cos(v) ** 2 * eta[0] + Math.sin(v) ** 2 * eta[2]);
      let lo = 0;
      let hi = Math.PI / 2;
      for (let i = 0; i < 200; i++) {
        const mid = (lo + hi) / 2;
        if (indexAlong(mid) < nB) lo = mid;
        else hi = mid;
      }
      const v = (lo + hi) / 2;
      expect(biaxialVz(nA, nB, nG)).toBeCloseTo((v * 180) / Math.PI, 9);
      const sec = sectionEigen([Math.cos(v), 0, -Math.sin(v)], [0, 1, 0], eta);
      expect(sec.nS - sec.nF).toBeLessThan(1e-12);
      expect(nBetaForVz(nA, nG, biaxialVz(nA, nB, nG))).toBeCloseTo(nB, 12);
    }
  });
});

describe('melatopes (optic axes in the conoscope)', () => {
  it('path difference is zero at every melatope (all presets, preset stage and tilt)', () => {
    let count = 0;
    for (const pr of XTAL_PRESETS) {
      const p = presetParams(pr);
      const R = xtalRotation(p, pr.stage);
      for (const m of melatopes(p, pr.stage, NA)) {
        const q = conoPoint(p, R, NA, Math.hypot(m.x, m.y), Math.atan2(m.y, m.x));
        expect(q.gamma).toBeLessThan(1e-6);
        count++;
      }
    }
    expect(count).toBeGreaterThan(5);
  });

  it.each(['barite-bxa', 'muscovite-flake'])('%s, untilted Bxa: melatopes at sin E = nβ sin V (Mallard)', (id) => {
    const p = { ...presetParams(preset(id)), view: 'bxa' as const, tilt: 0 };
    const info = opticInfo(p);
    const sinE = info.nRef * Math.sin(rad(info.twoV / 2));
    const ms = melatopes(p, 30, NA);
    expect(ms).toHaveLength(2);
    for (const m of ms) expect(Math.hypot(m.x, m.y) * NA).toBeCloseTo(sinE, 12);
    expect(apparent2E(p)).toBeCloseTo((2 * Math.asin(sinE) * 180) / Math.PI, 10);
  });
});

describe('sign rules with the first-order red (530 nm) plate, γ′ NE–SW', () => {
  const L = buildCompLUT(basis, 530, 5000);
  const look = (p: XtalParams, stage: number, rho: number, phiDeg: number) => {
    const q = conoPoint(p, xtalRotation(p, stage), NA, rho, rad(phiDeg));
    const out = [0, 0, 0];
    const u = plateU(q.slowAz, 1);
    compLin(L, q.gamma, u, out);
    return { gamma: q.gamma, u, rgb: display(out).rgb };
  };
  const isBlue = (c: Vec3) => c[2] > c[0] + 60 && c[2] > c[1];
  const isYellow = (c: Vec3) => c[0] > c[2] + 60 && c[1] > c[2] + 60;
  /** The plate shifts the colour by Γ; only 60–260 nm gives the textbook second-order blue / first-order yellow. */
  const meaningful = (g: number) => {
    expect(g).toBeGreaterThan(60);
    expect(g).toBeLessThan(260);
  };

  it('uniaxial positive: quadrants along γ′ (NE, SW) blue, the others yellow', () => {
    const p = crystal({ d: 85 });
    for (const phi of [45, 225]) {
      const s = look(p, 0, 0.8, phi);
      meaningful(s.gamma);
      expect(s.u).toBeCloseTo(1, 6);
      expect(isBlue(s.rgb)).toBe(true);
    }
    for (const phi of [135, 315]) {
      const s = look(p, 0, 0.8, phi);
      expect(s.u).toBeCloseTo(-1, 6);
      expect(isYellow(s.rgb)).toBe(true);
    }
  });

  it('uniaxial negative: reversed (NE, SW yellow)', () => {
    const p = crystal({ n1: 1.6584, n2: 1.6584, n3: 1.4864, d: 4.5 });
    const ne = look(p, 0, 0.8, 45);
    const nw = look(p, 0, 0.8, 135);
    meaningful(ne.gamma);
    expect(isYellow(ne.rgb)).toBe(true);
    expect(isBlue(nw.rgb)).toBe(true);
  });

  it('biaxial positive Bxa at 45°: yellow between the melatopes, blue outside them', () => {
    const p = crystal({ cls: 'biaxial', n1: 1.636, n2: 1.637, n3: 1.648, d: 150, view: 'bxa' });
    const [m] = melatopes(p, 45, NA);
    expect((Math.atan2(m.y, m.x) * 180) / Math.PI).toBeCloseTo(45, 6); // optic-axial plane NE–SW
    const inside = look(p, 45, 0, 0);
    const outside = look(p, 45, 0.75, 45);
    expect(Math.hypot(m.x, m.y)).toBeLessThan(0.75);
    meaningful(inside.gamma);
    meaningful(outside.gamma);
    expect(isYellow(inside.rgb)).toBe(true);
    expect(isBlue(outside.rgb)).toBe(true);
  });

  it('biaxial negative Bxa at 45°: reversed (blue between the melatopes)', () => {
    const p = crystal({ cls: 'biaxial', n1: 1.56, n2: 1.594, n3: 1.6, d: 25, view: 'bxa' });
    const [m] = melatopes(p, 45, NA);
    const inside = look(p, 45, 0, 0);
    const outside = look(p, 45, 0.95, 45);
    expect(Math.hypot(m.x, m.y)).toBeLessThan(0.95);
    meaningful(inside.gamma);
    meaningful(outside.gamma);
    expect(isBlue(inside.rgb)).toBe(true);
    expect(isYellow(outside.rgb)).toBe(true);
  });
});

describe('extinction and sign of elongation', () => {
  it.each([
    ['quartz-prism', 'parallel', 'slow'],
    ['zircon-prism', 'parallel', 'slow'],
    ['rutile-prism', 'parallel', 'slow'],
    ['apatite-prism', 'parallel', 'fast'],
    ['calcite-rhomb', 'symmetrical', null]
  ])('%s: %s extinction, length-%s', (id, kind, elongation) => {
    const p = presetParams(preset(id));
    const e = extinctionInfo(p, orthoState(p));
    expect(e.kind).toBe(kind);
    if (elongation) expect(e.elongation).toBe(elongation);
  });

  it('a section cut normal to the optic axis stays dark at every stage angle', () => {
    const p = crystal({});
    expect(extinctionInfo(p, orthoState(p)).extinct).toBe(true);
  });
});
