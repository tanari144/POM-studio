/**
 * First-Principles Michel-Lévy & Banded Spherulite POM Studio — v2.3.0
 * Designed, developed and maintained by Shyam Sundar Pratap Tanari.
 *
 * SPDX-License-Identifier: CC0-1.0
 * To the extent possible under law, Shyam Sundar Pratap Tanari has waived all copyright and related or
 * neighbouring rights to this tool: its source code, documentation, and every chart, image,
 * table and script it generates. https://creativecommons.org/publicdomain/zero/1.0/
 * Anyone may use, copy, modify and publish it for any purpose without asking permission.
 * Citation is not legally required but is appreciated (see citationText() in data/meta.ts).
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
 * The interface needs no CSS framework: its stylesheet is in ui/style.ts.
 */
// Entry point: renders the app into #root (the static preamble in index.html is replaced).
// Source layout: engine/ (colour science), crystal/ and spherulite/ (optics models), data/,
// render/ (canvas figures and exports), codegen/ (Python and MATLAB scripts) and ui/.
import React from 'react'; import { createRoot } from 'react-dom/client'; import App from './ui/App';
const el = document.getElementById('root') as HTMLElement; el.innerHTML = ''; createRoot(el).render(<App />);
