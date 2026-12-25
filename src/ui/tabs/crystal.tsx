import React from 'react';
import { Crosshair, Download, Pause, Play, Table } from 'lucide-react';
import { nBetaForVz, validView, XTAL_N_MAX, XTAL_N_MIN } from '../../crystal/optics';
import { XTAL_PRESETS } from '../../crystal/presets';
import { getInterferenceOrder } from '../../engine/order';
import { footerHeight } from '../../render/canvas';
import { Btn, Choice, Info, Lab, Pick, PlotCanvas, Section, Slider, Thumb, Toggle } from '../components';
import { CHART_W, SPH_H, SPH_W } from '../constants';
import { Studio } from '../useStudio';

// Single crystal tab. Plain functions of the app state, so the rendered tree is unchanged.

/** Single crystal tab: settings in the left rail. */
export function crystalRail(s: Studio) {
  const { flip, gammaSign, NA, nearestExtinction, open, plateOptions, playing, setNA, setPlaying, setShowMela, setShowVib, setXCustomPlate, setXPlateMode, setXPlateSign, setXtal, showMela, showVib, stage, stageTo, updX, xCustomPlate, xEquant, xExt, xInfo, xOrtho, xPlate, xPlateMode, xPlateSign, xtal, xTrace } = s;
  return {
    xtal: (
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

      </>
    ),
    xsec: (
      <>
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

      </>
    ),
    xplate: (
      <>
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

      </>
    ),
    cono: (
      <>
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
    )
  };
}

/** Single crystal tab: figures and readouts. */
export function crystalMain(s: Studio) {
  const { activeXtal, drawRotFn, drawXtalFn, exportRotCSV, exportRotPNG, exportXtalPNG, footer, hoverXtal, loadXtal, onRotPointer, onXtalKey, onXtalPointer, rotFit, stage, xEquant, xExt, xFig, xInfo, xItems, xOrtho, xtal, xtalFitF, xtalShowOnChart, xThumbs } = s;
  return {
    presets: (
      <>
      <div className="pom-row" style={{ marginTop: 16 }}>
        <div className="pom-h">
          <h3>Crystals</h3> <Info id="xPresets" />
        </div>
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

      </>
    ),
    views: (
      <>
      <div className="pom-row">
        <div className="pom-h">
          <h3>Microscope views</h3> <Info id="xViews" />
        </div>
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

      </>
    ),
    interp: (
      <>
      <div className="pom-row">
        <div className="pom-h">
          <h3>What the views tell you</h3> <Info id="xInterp" />
        </div>
      </div>
      <dl className="pom-dl">
        {xItems.map((it) => (
          <React.Fragment key={it.k}>
            <dt>{it.k}</dt>
            <dd>{it.v}</dd>
          </React.Fragment>
        ))}
      </dl>

      </>
    ),
    rotation: (
      <>
      <div className="pom-row">
        <div className="pom-h">
          <h3>Stage rotation</h3> <Info id="xRot" />
        </div>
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
    )
  };
}
