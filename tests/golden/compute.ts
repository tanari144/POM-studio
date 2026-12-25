/**
 * Golden reference values for the POM Studio engine.
 *
 * computeGolden(m) runs a fixed set of calculations through the engine functions in `m`
 * (a module namespace: colour engine, spherulite and single-crystal optics) and returns
 * plain JSON. tests/fixtures/golden-v2.2.0.json was produced by running this on the
 * original v2.2.0 source; tests/golden.test.ts runs it on the current source and requires
 * the same results (colours and text exactly, numbers to 10 significant digits). Any change to a calculated colour, order, matcher result
 * or crystal-optics value therefore fails the test.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */

type Vec3 = [number, number, number];

const arr = (a: ArrayLike<number>) => Array.from(a);

export function computeGolden(m: any) {
  const out: Record<string, unknown> = {};
  const D = m.SORENSEN_DEFAULTS;

  // ---- 1. Interference colour vs Γ under several engine settings
  const configs: { name: string; s: any; maxNm: number; step: number }[] = [
    { name: 'sorensen-default', s: D, maxNm: 3000, step: 1 },
    { name: 'd65-srgb', s: { ...D, illuminant: 'D65', colorSpace: 'srgb', transfer: 'srgb' }, maxNm: 2000, step: 5 },
    { name: 'halogen-adapt', s: { ...D, illuminant: 'HAL3200', adapt: true }, maxNm: 2000, step: 5 },
    { name: 'blackbody-5500', s: { ...D, illuminant: 'BB', cct: 5500, adapt: true, colorSpace: 'srgb' }, maxNm: 2000, step: 5 },
    { name: 'illuminant-a', s: { ...D, illuminant: 'A' }, maxNm: 2000, step: 5 },
    { name: 'dispersion', s: { ...D, dispersion: 0.3 }, maxNm: 2000, step: 5 },
    { name: 'exposure-gamma', s: { ...D, exposure: 1.3, gamma: 0.7 }, maxNm: 2000, step: 5 },
    { name: 'oblique-polars', s: { ...D, phiDeg: 70, tauDeg: 30 }, maxNm: 2000, step: 5 }
  ];
  const sweeps: Record<string, unknown> = {};
  const encoderTables: Record<string, number[]> = {};
  for (const c of configs) {
    const basis = m.buildSpectralBasis(c.s);
    const enc = m.buildEncoder(c.s.transfer, c.s.gamma);
    const lut = m.buildLUT(basis, c.s.phiDeg, c.s.tauDeg, c.maxNm);
    const hex: string[] = [];
    for (let g = 0; g <= c.maxNm; g += c.step) hex.push(m.encodeColor(lut.lin(g), enc).hex);
    encoderTables[enc.key] = arr(enc.table);
    sweeps[c.name] = {
      basisKey: basis.key,
      white: basis.white,
      M: basis.M,
      encoderKey: enc.key,
      linSamples: [0, 250, 551, 650, 1102, 1500.5, 2999].map((g) => lut.lin(g)),
      hex
    };
  }
  out.sweeps = sweeps;
  out.encoderTables = encoderTables;

  // shared default engine (as the app opens)
  const basis = m.buildSpectralBasis(D);
  const enc = m.buildEncoder(D.transfer, D.gamma);
  const lut = m.buildLUT(basis, 90, 45, 3800); // the app's table size at its default settings
  const rgbAt = (g: number): Vec3 => m.encodeColor(lut.lin(g), enc).rgb;

  // ---- 2. Sample + compensator plate (exact two-retarder Jones result)
  const comp: Record<string, string[]> = {};
  for (const plate of [147, 530, 551])
    for (const u of [-1, 0, 1]) {
      const list: string[] = [];
      for (let gs = 0; gs <= 2000; gs += 25) list.push(m.encodeColor(m.compensatedLinRGB(basis, gs, plate, u), enc).hex);
      comp[`plate${plate}_u${u}`] = list;
    }
  out.compensated = comp;

  // ---- 3. Compensator look-up table and its quadratic interpolation in u
  const clut530 = m.buildCompLUT(basis, 530, 3000);
  const compLinSamples: number[][] = [];
  for (const g of [0, 100.25, 551, 1500, 2999, 25000])
    for (const u of [-1, -0.5, 0, 0.3, 1]) {
      const o = [0, 0, 0];
      m.compLin(clut530, g, u, o);
      compLinSamples.push(o);
    }
  out.compLUT = { size: clut530.size, c0: clut530.c0, hi: clut530.hi, samples: compLinSamples, capped: m.buildCompLUT(basis, 551, 50000).size };

  // ---- 4. Interference order (a boundary value belongs to the lower order)
  out.orders = [0, 1, 550.9, 551, 551.1, 1102, 1102.0001, 1653, 5000, -600, 8265, 8266].map((g) => m.getInterferenceOrder(g));

  // ---- 5. CIELAB, CIEDE2000 and the colour → Γ matcher
  const swatches: Vec3[] = [
    [0, 0, 0],
    [255, 255, 255],
    [49, 145, 241],
    [0, 166, 209],
    [86, 0, 163],
    [255, 247, 239],
    [152, 36, 233],
    [128, 128, 128],
    [200, 30, 40]
  ];
  out.lab = swatches.map((c) => m.srgb8ToLab(c));
  const dE: number[] = [];
  for (let i = 0; i < swatches.length; i++)
    for (let j = 0; j < swatches.length; j++) dE.push(m.deltaE2000(m.srgb8ToLab(swatches[i]), m.srgb8ToLab(swatches[j]), j % 2 ? 1 : 1.5));
  out.deltaE2000 = dE;
  const matchSummary = (r: any) => ({
    candidates: r.candidates,
    curveEvery10: arr(r.curve).filter((_, i) => i % 10 === 0)
  });
  const A: Vec3 = [49, 145, 241]; // #3191F1, the colour at 650 nm
  const B: Vec3 = [0, 166, 209]; // #00A6D1, the colour at 650 + 551 nm (same spot, 551 nm plate added)
  out.matcher = {
    aOnly: matchSummary(m.matchRetardation(rgbAt, A, null, 530, 2000, 1.5)),
    aPlusB551: matchSummary(m.matchRetardation(rgbAt, A, B, 551, 2000, 1.5)),
    aPlusB530: matchSummary(m.matchRetardation(rgbAt, A, B, 530, 2000, 1.5)),
    aOnlyKL1: matchSummary(m.matchRetardation(rgbAt, A, null, 530, 2000, 1))
  };

  // ---- 6. Specimen library, colour names
  out.specimens = m.SPECIMENS.map((s: any) => ({ id: s.id, gamma: m.specimenGamma(s), gamma10: m.specimenGamma(s, 10) }));
  const names: string[] = [];
  for (let g = 0; g <= 3000; g += 10) names.push(m.colourName(rgbAt(g), g));
  out.colourNames = names;

  // ---- 7. Banded spherulite model
  const appDefaultSph = { sign: 1, dnMax: 0.042, dnMin: 0, d: 12, profile: 'flat', pitch: 14, phaseDeg: 15, R: 100 };
  const sphList = [appDefaultSph, ...m.SPHERULITE_PRESETS.map((p: any) => ({ ...p, profile: 'flat', phaseDeg: 15 }))];
  out.spherulite = sphList.map((p: any) =>
    ['flat', 'wedge', 'dome', 'stepped'].map((profile) => {
      const q = { ...p, profile };
      const states = [];
      for (let k = 0; k <= 20; k++) states.push(m.spheruliteRadialState((k / 20) * q.R, q));
      return { max: m.spheruliteMaxGamma(q), states };
    })
  );

  // ---- 8. Single-crystal optics for every preset (and a tilted variant)
  const nameAt = (g: number) => m.colourName(rgbAt(g), g);
  const NA = 0.85;
  // The fixture was made with the v2.2.0 preset indices. Barite and olivine were corrected later (see
  // src/crystal/presets.ts), so their v2.2.0 values are restored here: this test checks the engine,
  // and the preset data are checked against references in tests/reference.test.ts.
  const V220: Record<string, [number, number, number]> = {
    'barite-bxa': [1.636, 1.637, 1.648],
    'olivine-oa': [1.651, 1.669, 1.689],
    'olivine-001': [1.651, 1.669, 1.689]
  };
  const presets = m.XTAL_PRESETS.map((pr: any) => (V220[pr.id] ? { ...pr, n1: V220[pr.id][0], n2: V220[pr.id][1], n3: V220[pr.id][2] } : pr));
  const crystals = presets.flatMap((pr: any) => {
    const base = m.presetParams(pr);
    const variants = [
      { label: 'preset', p: base, stage: pr.stage },
      { label: 'tilted', p: { ...base, tilt: base.tilt + 20, tiltAz: base.tiltAz + 30 }, stage: pr.stage + 15 }
    ];
    return variants.map(({ label, p, stage }) => {
      const o = m.orthoState(p);
      const maxG = m.conoMaxGamma(p, NA);
      const clut = m.buildCompLUT(basis, 530, Math.min(m.COMP_LUT_CAP, Math.ceil(maxG / 1000) * 1000));
      const R = m.xtalRotation(p, stage);
      const cono: unknown[] = [];
      if (p.cls !== 'isotropic')
        for (const rho of [0, 0.25, 0.5, 0.75, 1])
          for (let k = 0; k < 8; k++) {
            const q = m.conoPoint(p, R, NA, rho, (k * Math.PI) / 4 + 0.1);
            const lin = [0, 0, 0];
            m.compLin(clut, q.gamma, m.plateU(q.slowAz, 1), lin);
            cono.push({ ...q, hex: m.toHex(enc.enc8(lin[0]), enc.enc8(lin[1]), enc.enc8(lin[2])) });
          }
      return {
        id: pr.id,
        label,
        principal: m.principalIndices(p),
        optic: m.opticInfo(p),
        view: m.validView(p.cls, p.view),
        basis: m.viewBasis(p),
        rotation: R,
        ortho: o,
        extinction: m.extinctionInfo(p, o),
        figure: m.figureKind(p, NA),
        melatopes: m.melatopes(p, stage, NA),
        melatopesNA05: m.melatopes(p, 0, 0.5),
        conoMax: maxG,
        apparent2E: m.apparent2E(p),
        oapTrace: m.oapTraceAz(p),
        grain: m.grainPolygon(p.shape),
        interpretPlate: m.interpretXtal(p, stage, NA, 530, 1, nameAt),
        interpretNoPlate: m.interpretXtal(p, stage, NA, 0, -1, nameAt),
        cono
      };
    });
  });
  out.crystals = crystals;

  // ---- 9. Biaxial optic angle and its inverse
  const triples: Vec3[] = [
    [1.56, 1.594, 1.6],
    [1.53, 1.68, 1.685],
    [1.636, 1.637, 1.648],
    [1.5205, 1.5226, 1.5296],
    [1.651, 1.669, 1.689],
    [1.5, 1.6, 1.7]
  ];
  out.biaxial = triples.map(([a, b, g]) => {
    const vz = m.biaxialVz(a, b, g);
    return { vz, nBetaBack: m.nBetaForVz(a, g, vz) };
  });
  out.plateU = [0, 10, 45, 90, 135, 200].flatMap((az) => [m.plateU(az, 1), m.plateU(az, -1)]);

  return out;
}
