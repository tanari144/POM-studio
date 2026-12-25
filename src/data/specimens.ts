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
