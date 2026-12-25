import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { APP_META } from '../data/meta';
import { ILLUMINANTS, SORENSEN_DEFAULTS } from '../engine/spectral';
import { Btn, Choice, Info, Pick, Section, Slider, Toggle } from './components';
import { Studio } from './useStudio';

// Settings panels shared by several tabs: the colour engine and figure output.

/** Colour engine settings (left rail, every tab except Methods). */
export function enginePanel(s: Studio) {
  const { eng, engineSummary, flip, nonStandard, open, setEng, upd } = s;
  return (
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
}

/** Figure export settings (left rail). */
export function figurePanel(s: Studio) {
  const { exportBg, exportCursor, exportScale, figureSummary, flip, open, setExportBg, setExportCursor, setExportScale, setShowCredit, setShowFooter, showCredit, showFooter, tab } = s;
  return (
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
}
