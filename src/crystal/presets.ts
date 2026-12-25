import { XtalParams } from './optics';

// ----------------------------------------------------------------------------
// Gold-standard single crystals. Nominal indices near 589 nm from standard optical-mineralogy tables;
// natural crystals vary with composition, so verify against your own reference for quantitative work.
// Checked (December 2026) against Anthony et al., Handbook of Mineralogy (HOM), and Fleischer, Wilcox &
// Matzko (1984), USGS Bulletin 1627:
//   calcite rhomb tilt 44.6°: angle between c and the {10-14} cleavage normal, tan ρ = c/(2√3 a) with
//     a 4.9896, c 17.0610 Å (Effenberger et al. 1981) gives 44.63°;
//   gypsum: HOM α 1.521, β 1.523, γ 1.530, 2V 58° (+), Y = b, Z∧c = 52° (from the morphological c axis);
//   barite: HOM and USGS α 1.636, β 1.637, γ 1.648, 2V 36–40° (USGS 37°). Those rounded indices give
//     2V 33.7°, so nβ = 1.6372 (still 1.637 to three decimals) reproduces the measured 2V;
//   olivine Fo90: α 1.654, γ 1.691 (straight line between HOM forsterite and fayalite; USGS Fo88 and
//     Fo93 samples agree within 0.001), and nβ = 1.6715 (USGS Fo93 1.664, Fo88 1.674; Berg & Morse 1981
//     1.6724) chosen for the measured 2Vz ≈ 88° (USGS Fo93 87°, Fo88 89°).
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

export const U = (n1: number, n3: number) => ({ cls: 'uniaxial' as const, n1, n2: n1, n3 });
export const B = (n1: number, n2: number, n3: number) => ({ cls: 'biaxial' as const, n1, n2, n3 });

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
    ...B(1.636, 1.6372, 1.648), d: 30, view: 'bxa', tilt: 0, tiltAz: 0, shape: 'square', lengthDeg: 0, rim: 0, stage: 45,
    note: 'Positive with a small 2V (about 37°). Compare its Bxa figure with aragonite’s: with the plate inserted, the colours between the melatopes swap with the optic sign.'
  },
  {
    id: 'gypsum-010', name: 'Gypsum', section: '(010) cleavage flake, 58 µm', formula: 'CaSO₄·2H₂O', system: 'monoclinic', group: 'Biaxial',
    ...B(1.5205, 1.5226, 1.5296), d: 58, view: 'on', tilt: 0, tiltAz: 0, shape: 'lath', lengthDeg: 52, rim: 0, stage: 308,
    note: 'A selenite flake on the perfect (010) cleavage contains X and Z, so it shows the full birefringence: at about 58 µm it is the first-order red (sensitive-tint) plate itself. Extinction is inclined, Z′∧c ≈ 52° (38° to X′); the conoscope shows an optic-normal flash figure. The stage starts with the length E–W.'
  },
  {
    id: 'olivine-oa', name: 'Olivine', section: 'section ⊥ optic axis, 30 µm', formula: '(Mg,Fe)₂SiO₄, Fo≈90', system: 'orthorhombic', group: 'Biaxial',
    ...B(1.654, 1.6715, 1.691), d: 30, view: 'oa', tilt: 0, tiltAz: 0, shape: 'hexagon', lengthDeg: 0, rim: 0, stage: 45,
    note: '2V is close to 90°, so the optic-axis figure is a single, nearly straight isogyre that swings through the field as the stage turns. The grain itself stays almost dark.'
  },
  {
    id: 'olivine-001', name: 'Olivine', section: 'section ∥ X and Z, 30 µm', formula: '(Mg,Fe)₂SiO₄, Fo≈90', system: 'orthorhombic', group: 'Biaxial',
    ...B(1.654, 1.6715, 1.691), d: 30, view: 'on', tilt: 0, tiltAz: 0, shape: 'hexagon', lengthDeg: 0, rim: 0, stage: 30,
    note: 'The section of maximum birefringence (it contains X and Z): Γ ≈ 1110 nm, at the boundary of the second and third orders, and an optic-normal flash figure. Measure Δn = nγ − nα on grains like this one.'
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
