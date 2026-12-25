import React from 'react';
import { Sun, Upload, X } from 'lucide-react';
import { colourName } from '../../engine/colourName';
import { toHex } from '../../engine/encode';
import { getInterferenceOrder } from '../../engine/order';
import { Btn, Choice, Info, Lab, Pick, PlotCanvas, Section, Slider } from '../components';
import { CHART_W, SAMPLE_GAMMAS } from '../constants';
import { Studio } from '../useStudio';

// Colour → Γ tab. Plain functions of the app state, so the rendered tree is unchanged.

/** Colour → Γ tab: settings in the left rail. */
export function matcherRail(s: Studio) {
  const { flip, kL, knownD, knownDn, knownMode, matchMax, matchPlateMode, open, plateOptions, sampleRad, setEng, setKL, setKnownD, setKnownDn, setKnownMode, setMatchMax, setMatchPlateMode, setSampleRad } = s;
  return (
    <Section title="Matching" open={open.match} onToggle={() => flip('match')}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
        <Btn onClick={() => setEng((s) => ({ ...s, colorSpace: 'srgb', transfer: 'srgb', adapt: true }))}>
          <Sun size={14} aria-hidden /> Use camera-matching engine settings
        </Btn>
        <Info id="camera" />
      </span>
      <Slider label="Sample radius" info="sampleR" value={sampleRad} min={0} max={20} step={1} unit="px" onChange={setSampleRad} />
      <Slider label="Search up to Γ" info="searchMax" value={matchMax} min={600} max={4000} step={50} unit="nm" onChange={setMatchMax} />
      <Slider label="Lightness tolerance k_L" info="kL" value={kL} min={1} max={4} step={0.1} digits={1} onChange={setKL} />
      <Pick label="Plate used for observation B" info="plateB" value={matchPlateMode} onChange={setMatchPlateMode} options={plateOptions.filter((o) => o.id !== 'none')} />
      <Choice
        label="Known quantity"
        info="known"
        value={knownMode}
        onChange={setKnownMode}
        options={[
          { id: 'd', label: 'Thickness d', sub: 'solve for Δn' },
          { id: 'dn', label: 'Birefringence Δn', sub: 'solve for d' }
        ]}
      />
      {knownMode === 'd' ? (
        <Slider label="Thickness d" value={knownD} min={0.5} max={100} step={0.5} digits={1} unit="µm" onChange={setKnownD} />
      ) : (
        <Slider label="Birefringence Δn" value={knownDn} min={0.001} max={0.2} step={0.001} digits={3} onChange={setKnownDn} hint="Quartz is 0.009, the usual check of thin-section thickness" />
      )}
    </Section>
  );
}

/** Colour → Γ tab: figures and readouts. */
export function matcherMain(s: Studio) {
  const { drawMatchFn, fit220, hexToRgb, img, imgCanvasRef, imgError, imgName, knownD, knownDn, knownMode, loadImageFile, match, matchColorAt, matchPlate, obsA, obsB, onImagePointer, setObsA, setObsB, setSelD, setSelG, setSlot, setTab, slot } = s;
  return {
    observed: (
      <>
      <div className="pom-row" style={{ marginTop: 16 }}>
        <div className="pom-h">
          <h3>Observed colours</h3> <Info id="slots" />
        </div>
      </div>
      <p className="pom-p">
        Load a crossed-polar micrograph and click a uniform area of a grain. Record A without a plate. If you can, record B on the same spot with the plate inserted so that it adds (the colour moves up the chart): a second observation usually settles the order.
      </p>
      <div className="pom-tools" style={{ marginBottom: 12 }}>
        <label className="pom-btn" data-primary="true" style={{ cursor: 'pointer' }}>
          <Upload size={14} aria-hidden /> Load image
          <input type="file" accept="image/*" style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }} onChange={(e) => loadImageFile((e.target as HTMLInputElement).files && (e.target as HTMLInputElement).files![0])} />
        </label>
        <Info id="loadImg" />
        {imgName && <span className="pom-ash" style={{ fontSize: 13, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{imgName}</span>}
        <span className="pom-ash" style={{ fontSize: 13 }}>
          Clicks set
        </span>
        <Choice
          value={slot}
          onChange={setSlot}
          options={[
            { id: 'A', label: 'A: no plate' },
            { id: 'B', label: 'B: + plate' }
          ]}
        />
      </div>
      {imgError && (
        <p className="pom-alert" role="alert">
          {imgError}
        </p>
      )}
      <div
        className="pom-drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          loadImageFile(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]);
        }}
      >
        {img ? (
          <canvas ref={imgCanvasRef} onPointerDown={onImagePointer} style={{ display: 'block', maxWidth: '100%', height: 'auto', cursor: 'crosshair', touchAction: 'pan-y' }} />
        ) : (
          <span style={{ padding: 24 }}>Drop a micrograph here, or try a sample colour below</span>
        )}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, margin: '12px 0' }}>
        <Lab info="samples">Sample colours</Lab>
        {SAMPLE_GAMMAS.map((g) => {
          const c = matchColorAt(g);
          return (
            <button
              key={g}
              type="button"
              className="pom-chip"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              onClick={() => {
                setObsA(c);
                setObsB(null);
              }}
            >
              <i style={{ width: 12, height: 12, borderRadius: '50%', background: toHex(...c), border: '1px solid var(--rule)' }} />
              {colourName(c, g).replace('-order', '')}
            </button>
          );
        })}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
        {(['A', 'B'] as const).map((k) => {
          const v = k === 'A' ? obsA : obsB;
          const set = k === 'A' ? setObsA : setObsB;
          const hex = v ? toHex(v[0], v[1], v[2]) : '#808080';
          return (
            <div key={k} className="pom-card" style={{ display: 'flex', alignItems: 'center', gap: 12, margin: 0 }}>
              <input type="color" aria-label={`Observation ${k} colour`} value={hex.toLowerCase()} onChange={(e) => set(hexToRgb((e.target as HTMLInputElement).value))} style={{ width: 42, height: 42, border: 0, padding: 0, background: 'none', cursor: 'pointer', flex: 'none' }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13.5 }}>{k === 'A' ? 'A: crossed polars' : `B: with the ${matchPlate} nm plate, adding`}</div>
                <span className="pom-numbox" style={{ marginTop: 3 }}>
                  <input
                    key={hex + String(!!v)}
                    type="text"
                    aria-label={`Observation ${k} hex colour`}
                    defaultValue={v ? hex : ''}
                    placeholder="#RRGGBB"
                    style={{ width: 96, textAlign: 'left' }}
                    onBlur={(e) => {
                      const c = hexToRgb((e.target as HTMLInputElement).value);
                      if (c) set(c);
                    }}
                  />
                </span>
              </div>
              {v && (
                <button type="button" className="pom-icon" style={{ width: 30, height: 30 }} onClick={() => set(null)} aria-label={`Clear observation ${k}`}>
                  <X size={15} aria-hidden />
                </button>
              )}
            </div>
          );
        })}
      </div>

      </>
    ),
    candidates: (
      <>
      <div className="pom-row">
        <div className="pom-h">
          <h3>Candidate retardations</h3> <Info id="cands" />
        </div>
      </div>
      {!match ? (
        <p className="pom-p">No observation yet. Click a grain in a micrograph or pick a sample colour to set A, and the candidate path differences appear here.</p>
      ) : (
        <>
          <PlotCanvas draw={drawMatchFn} width={CHART_W} height={220} label="Colour difference versus path difference" fit={fit220} />
          <div style={{ overflowX: 'auto', marginTop: 8 }}>
            <table className="pom-table">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Γ (nm)</th>
                  <th>Order</th>
                  <th>ΔE₀₀</th>
                  <th>Predicted A{obsB ? ' and B' : ''}</th>
                  <th>{knownMode === 'd' ? `Δn at d = ${knownD} µm` : `d at Δn = ${knownDn}`}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {match.candidates.map((c, i) => (
                  <tr key={c.gamma}>
                    <td>{i + 1}</td>
                    <td>
                      <b>{c.gamma}</b>
                    </td>
                    <td className="pom-serif">{getInterferenceOrder(c.gamma).roman}</td>
                    <td>
                      {c.dE.toFixed(1)} <span className="pom-ash">{c.dE < 5 ? 'close' : c.dE < 12 ? 'fair' : 'poor'}</span>
                    </td>
                    <td>
                      <span style={{ display: 'inline-flex', gap: 4 }}>
                        <i style={{ width: 26, height: 16, borderRadius: 3, background: toHex(...matchColorAt(c.gamma)), border: '1px solid var(--rule)' }} />
                        {obsB && <i style={{ width: 26, height: 16, borderRadius: 3, background: toHex(...matchColorAt(c.gamma + matchPlate)), border: '1px solid var(--rule)' }} />}
                      </span>
                    </td>
                    <td>{knownMode === 'd' ? (c.gamma / (1000 * knownD)).toFixed(4) : `${(c.gamma / (1000 * knownDn)).toFixed(1)} µm`}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="pom-link"
                        onClick={() => {
                          setSelG(c.gamma);
                          setSelD(knownMode === 'd' ? knownD : Math.round((c.gamma / (1000 * knownDn)) * 10) / 10);
                          setTab('chart');
                        }}
                      >
                        Show on chart
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="pom-p" style={{ marginTop: 10 }}>
            Camera white balance, exposure and lens tint all shift colours. Calibrate on a known grain, such as quartz at 30 µm, before measuring unknowns.
          </p>
        </>
      )}
      </>
    )
  };
}
