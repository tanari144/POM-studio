import React from 'react';
import { Crosshair, Download } from 'lucide-react';
import { SPHERULITE_PRESETS } from '../../data/minerals';
import { getInterferenceOrder } from '../../engine/order';
import { footerHeight } from '../../render/canvas';
import { Btn, Choice, Info, Pick, PlotCanvas, Section, Slider, Thumb } from '../components';
import { SPH_H, SPH_W } from '../constants';
import { Studio } from '../useStudio';

// Spherulite POM tab. Plain functions of the app state, so the rendered tree is unchanged.

/** Spherulite POM tab: settings in the left rail. */
export function spheruliteRail(s: Studio) {
  const { flip, open, plateOptions, plateSign, setPlateSign, setSphCustomPlate, setSphPlateMode, sph, sphCustomPlate, sphPlate, sphPlateMode, updSph } = s;
  return {
    sph: (
      <>
      <Section title="Spherulite" open={open.sph} onToggle={() => flip('sph')} summary={`${sph.sign > 0 ? 'Positive' : 'Negative'}, |Δn| ${sph.dnMax}, P ${sph.pitch} µm`}>
        <Choice
          label="Optical sign"
          info="sign"
          value={sph.sign}
          onChange={(v) => updSph('sign', v)}
          options={[
            { id: 1, label: 'Positive', sub: 'n radial > n tangential' },
            { id: -1, label: 'Negative', sub: 'n tangential > n radial' }
          ]}
        />
        <Slider label="|Δn| edge-on" info="dnEdge" value={sph.dnMax} min={0.001} max={0.1} step={0.001} digits={3} onChange={(v) => updSph('dnMax', v)} />
        <Slider label="Δn flat-on" info="dnFlat" value={sph.dnMin} min={-0.05} max={0.05} step={0.001} digits={3} onChange={(v) => updSph('dnMin', v)} />
        <Slider label="Band spacing P" info="pitch" value={sph.pitch} min={1} max={80} step={0.5} digits={1} unit="µm" onChange={(v) => updSph('pitch', v)} />
        <Slider label="Thickness d" info="sphD" value={sph.d} min={1} max={80} step={0.5} digits={1} unit="µm" onChange={(v) => updSph('d', v)} />
        <Slider label="Radius R" info="radius" value={sph.R} min={10} max={500} step={5} unit="µm" onChange={(v) => updSph('R', v)} />
        <Slider label="Phase ψ₀" info="phase" value={sph.phaseDeg} min={0} max={180} step={1} unit="°" onChange={(v) => updSph('phaseDeg', v)} />
        <Choice
          label="Thickness profile"
          info="profile"
          value={sph.profile}
          onChange={(v) => updSph('profile', v)}
          cols={2}
          options={[
            { id: 'flat', label: 'Flat' },
            { id: 'wedge', label: 'Wedge rim' },
            { id: 'dome', label: 'Dome' },
            { id: 'stepped', label: 'Terraced' }
          ]}
        />
      </Section>
      </>
    ),
    plate: (
      <>
      <Section title="Compensator plate" info="plate" open={open.plate} onToggle={() => flip('plate')} summary={sphPlate ? `${sphPlate} nm, γ′ ${plateSign > 0 ? 'NE–SW' : 'NW–SE'}` : 'None'}>
        <Pick label="Plate" value={sphPlateMode} onChange={setSphPlateMode} options={plateOptions} />
        {sphPlateMode === 'custom' && <Slider label="Plate retardation" value={sphCustomPlate} min={10} max={1500} step={1} unit="nm" onChange={setSphCustomPlate} />}
        <Choice
          label="Slow axis γ′"
          info="plateAxis"
          value={plateSign}
          onChange={setPlateSign}
          options={[
            { id: 1, label: 'NE–SW' },
            { id: -1, label: 'NW–SE' }
          ]}
        />
      </Section>
      </>
    )
  };
}

/** Spherulite POM tab: figures and readouts. */
export function spheruliteMain(s: Studio) {
  const { activePreset, drawRadialFn, drawRadialTopFn, drawSphFn, drawSphTopFn, exportRadialPNG, exportSphPNG, fitRadial, footer, hoverSph, onSphPointer, probe, probeAz, probeColor, probeR, probeU, setSelD, setSelG, setSph, setTab, setTriplet, sphFit, sphPlate, thumbDraws, triplet } = s;
  return {
    presets: (
      <>
      <div className="pom-row" style={{ marginTop: 16 }}>
        <div className="pom-h">
          <h3>Presets</h3> <Info id="preset" />
        </div>
      </div>
      <div className="pom-strip">
        {SPHERULITE_PRESETS.map((p, i) => (
          <button
            key={p.name}
            type="button"
            className="pom-spec"
            aria-pressed={activePreset === p}
            onClick={() => setSph((s) => ({ ...s, sign: p.sign, dnMax: p.dnMax, dnMin: p.dnMin, d: p.d, pitch: p.pitch, R: p.R }))}
          >
            <Thumb draw={thumbDraws[i]} />
            <span className="nm">{p.name}</span>
            <span className="dn">{p.sign > 0 ? 'positive' : 'negative'}</span>
          </button>
        ))}
      </div>

      </>
    ),
    image: (
      <>
      <div className="pom-row">
        <div className="pom-h">
          <h3>Simulated image</h3> <Info id="probe" />
        </div>
        <div className="pom-tools">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <Choice
              value={triplet ? 't' : 's'}
              onChange={(v) => setTriplet(v === 't')}
              options={[
                { id: 's', label: 'Single view' },
                { id: 't', label: 'Plate comparison' }
              ]}
            />
            <Info id="view" />
          </span>
          <Btn
            onClick={() => {
              setSelG(Math.round(Math.abs(probe.gamma)));
              setSelD(Math.round(probe.d * 10) / 10);
              setTab('chart');
            }}
          >
            <Crosshair size={14} aria-hidden /> Show probe on chart
          </Btn>
          <Btn onClick={exportSphPNG} primary>
            <Download size={14} aria-hidden /> PNG
          </Btn>
        </div>
      </div>
      <PlotCanvas draw={drawSphFn} width={SPH_W} height={SPH_H} label="Simulated banded spherulite between crossed polars" onPointer={onSphPointer} hover={hoverSph} fit={sphFit} overlay={drawSphTopFn} />
      <div className="pom-cells">
        {[
          ['Probe r, θ', `${probeR.toFixed(1)} µm, ${probeAz}°`],
          ['Lamella tilt ψ', `${probe.psiDeg.toFixed(1)}°`],
          ['Local thickness', `${probe.d.toFixed(2)} µm`],
          ['Local Δn, signed', probe.dn.toFixed(4)],
          ['Sample Γ', `${Math.round(probe.gamma)} nm, order ${getInterferenceOrder(probe.gamma).roman}`],
          ['Effective Γ here', sphPlate ? `${Math.round(Math.abs(sphPlate + Math.sign(probeU || 1) * probe.gamma))} nm` : `${Math.round(Math.abs(probe.gamma))} nm`]
        ].map(([k, v]) => (
          <div key={k} className="pom-cell">
            <span>{k}</span>
            <b>{v}</b>
          </div>
        ))}
        <div className="pom-cell">
          <span>Colour at the probe</span>
          <b style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <i style={{ width: 16, height: 16, borderRadius: '50%', background: probeColor.hex, border: '1px solid var(--rule)' }} />
            {probeColor.hex}
          </b>
        </div>
      </div>

      </>
    ),
    radial: (
      <>
      <div className="pom-row">
        <div className="pom-h">
          <h3>Radial profile</h3> <Info id="radial" />
        </div>
        <div className="pom-tools">
          <Btn onClick={exportRadialPNG}>
            <Download size={14} aria-hidden /> PNG
          </Btn>
        </div>
      </div>
      <PlotCanvas draw={drawRadialFn} width={SPH_W} height={300 + footerHeight(footer)} label="Radial path-difference profile and colour strips" fit={fitRadial} overlay={drawRadialTopFn} />
      </>
    )
  };
}
