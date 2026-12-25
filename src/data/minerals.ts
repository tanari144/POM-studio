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
export const LABELLED_DN = new Set([
  0.005, 0.01, 0.015, 0.02, 0.025, 0.03, 0.035, 0.04, 0.045, 0.05, 0.06, 0.07, 0.08, 0.09, 0.1, 0.12, 0.14, 0.16, 0.2
]);
