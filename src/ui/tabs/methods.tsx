import React from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { APP_META, citationText } from '../../data/meta';
import { Btn, Choice, Info } from '../components';
import { Studio } from '../useStudio';

// Methods & code tab. Plain functions of the app state, so the rendered tree is unchanged.

/** Methods & code tab: figures and readouts. */
export function methodsMain(s: Studio) {
  const { code, codeLang, copied, onCopy, onDownloadCode, setCodeLang } = s;
  return (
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
        <li>Specimen constants are nominal handbook values near 589 nm; natural minerals vary with composition. Crystal presets follow the Handbook of Mineralogy (Anthony et al.) and USGS Bulletin 1627 (Fleischer et al. 1984); where rounded indices disagree with the measured 2V (barite, olivine), nβ is set within rounding to reproduce it.</li>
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
        <div className="pom-h" style={{ margin: 0 }}>
          <h3>Reproduce offline</h3> <Info id="code" />
        </div>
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
            {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />} <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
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
  );
}
