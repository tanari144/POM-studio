import React from 'react';
import { Download, Table } from 'lucide-react';
import { MINERAL_DN } from '../../data/minerals';
import { specimenGamma, SPECIMENS } from '../../data/specimens';
import { colourName } from '../../engine/colourName';
import { toHex } from '../../engine/encode';
import { Btn, Choice, Info, Lab, Pick, PlotCanvas, Section, Slider, Toggle } from '../components';
import { CHART_H, CHART_W } from '../constants';
import { Studio } from '../useStudio';

// Charts tab. Plain functions of the app state, so the rendered tree is unchanged.

/** Charts tab: settings in the left rail. */
export function chartRail(s: Studio) {
  const { compMode, customPlate, flip, isML, maxD, maxDn, maxG, minerals, open, plateOptions, setCompMode, setCustomPlate, setMaxD, setMaxDn, setMaxG, setMinerals, setShow30, setShowIso, setShowOrders, show30, showIso, showOrders } = s;
  return (
    <Section title="Chart" open={open.chart} onToggle={() => flip('chart')} summary={isML ? `Michel-Lévy, to ${maxG} nm` : `Raith–Sørensen, to Δn ${maxDn}`}>
      {isML ? (
        <Slider label="Largest path difference" info="maxG" value={maxG} min={600} max={6000} step={50} unit="nm" onChange={setMaxG} />
      ) : (
        <Slider label="Largest birefringence" info="maxDn" value={maxDn} min={0.005} max={0.35} step={0.001} digits={3} onChange={setMaxDn} />
      )}
      <Slider label="Largest thickness" info="maxD" value={maxD} min={5} max={1000} step={1} unit="µm" onChange={setMaxD} />
      <div style={{ display: 'grid', gap: 9 }}>
        {isML && <Toggle label="Δn lines" info="dnLines" checked={showIso} onChange={setShowIso} />}
        {isML && <Toggle label="Order markers" info="orderMarks" checked={showOrders} onChange={setShowOrders} />}
        <Toggle label="30 µm line" info="line30" checked={show30} onChange={setShow30} />
      </div>
      <Pick label="Compensator aid" info="compAid" value={compMode} onChange={setCompMode} options={plateOptions} />
      {compMode === 'custom' && <Slider label="Plate retardation" value={customPlate} min={10} max={1500} step={1} unit="nm" onChange={setCustomPlate} />}
      <div>
        <div style={{ marginBottom: 8 }}>
          <Lab info="overlays">Mineral Δn ranges</Lab>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {MINERAL_DN.map((m) => {
            const on = minerals.includes(m.name);
            return (
              <button key={m.name} type="button" className="pom-chip" aria-pressed={on} title={`Δn ${m.lo}${m.hi !== m.lo ? '–' + m.hi : ''}${m.note ? ' (' + m.note + ')' : ''}`} onClick={() => setMinerals((s) => (on ? s.filter((x) => x !== m.name) : [...s, m.name]))}>
                {m.name}
              </button>
            );
          })}
        </div>
      </div>
    </Section>
  );
}

/** Charts tab: figures and readouts. */
export function chartMain(s: Studio) {
  const { chartFit, chartPlate, chartType, compColor, drawChartFn, drawChartTopFn, drawCurvesFn, exportChartPNG, exportChartSVG, exportCSV, fit300, groups, hoverChart, inspected, isML, loadSpecimen, matchColorAt, maxD, maxG, onChartKey, onChartPointer, selD, selG, setChartType, setSelD, setSelG, setSpecimenId, setSpecimenThickness, specimen, specimenId } = s;
  return {
    specimens: (
      <>
      <div className="pom-row" style={{ marginTop: 16 }}>
        <div className="pom-h">
          <h3>Specimens</h3> <Info id="specimens" />
        </div>
      </div>
      <div className="pom-strip">
        {groups.map((grp) => (
          <React.Fragment key={grp}>
            <span className="pom-grp">{grp}</span>
            {SPECIMENS.filter((s) => s.group === grp).map((s) => (
              <button key={s.id} type="button" className="pom-spec" aria-pressed={specimenId === s.id} onClick={() => loadSpecimen(s)} title={`${s.name}: ${s.note}`}>
                <span className="sw" style={{ background: toHex(...matchColorAt(specimenGamma(s))) }} />
                <span className="nm">{s.name}</span>
                <span className="dn">{s.dn > 0 ? `Δn ${s.dn}` : 'isotropic'}</span>
              </button>
            ))}
          </React.Fragment>
        ))}
      </div>
      {specimen && (
        <div className="pom-card">
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <h4>
              {specimen.name} <span className="pom-ash" style={{ fontWeight: 400, fontSize: 15 }}>{specimen.formula}</span>
            </h4>
            <button type="button" className="pom-link" onClick={() => setSpecimenId(null)}>
              Clear specimen
            </button>
          </div>
          <p className="pom-p" style={{ margin: '6px 0 0' }}>
            {[specimen.system, specimen.optic, specimen.indices].filter(Boolean).join('; ')}. {specimen.note}
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '10px 28px', marginTop: 12, alignItems: 'end' }}>
            <Slider label="Thickness of this specimen" info="specD" value={Math.min(maxD, selD)} min={0.5} max={maxD} step={0.5} digits={1} unit="µm" onChange={setSpecimenThickness} />
            <p className="pom-p" style={{ margin: 0 }}>
              As a {specimen.prep}: Γ = {specimenGamma(specimen)} nm, {colourName(matchColorAt(specimenGamma(specimen)), specimenGamma(specimen)).toLowerCase()}.
            </p>
          </div>
        </div>
      )}

      </>
    ),
    chart: (
      <>
      <div className="pom-row">
        <div className="pom-h">
          <h3>{isML ? 'Michel-Lévy chart' : 'Raith–Sørensen chart'}</h3> <Info id="chart" />
        </div>
        <div className="pom-tools">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <Choice
              value={chartType}
              onChange={setChartType}
              options={[
                { id: 'michel-levy', label: 'Michel-Lévy' },
                { id: 'raith-sorensen', label: 'Raith–Sørensen' }
              ]}
            />
            <Info id="chartType" />
          </span>
          <Btn onClick={exportChartPNG} primary>
            <Download size={14} aria-hidden /> PNG
          </Btn>
          <Btn onClick={exportChartSVG}>
            <Download size={14} aria-hidden /> SVG
          </Btn>
          <Btn onClick={exportCSV}>
            <Table size={14} aria-hidden /> Colour table (CSV)
          </Btn>
          <Info id="exports" />
        </div>
      </div>
      <PlotCanvas draw={drawChartFn} width={CHART_W} height={CHART_H} label={`Interference colour chart; selected path difference ${selG} nm at ${selD} µm`} onPointer={onChartPointer} onKeyDown={onChartKey} hover={hoverChart} fit={chartFit} overlay={drawChartTopFn} />

      </>
    ),
    selected: (
      <>
      <div className="pom-row">
        <div className="pom-h">
          <h3>Selected point</h3> <Info id="selected" />
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '18px 32px' }}>
        <div>
          <div style={{ marginBottom: 8 }}>
            <Lab info="withPlate">{chartPlate ? `With the ${chartPlate} nm plate` : 'No compensator selected'}</Lab>
          </div>
          <div className="pom-sw3">
            {[
              { t: chartPlate ? 'plate subtracts' : 'no plate', g: Math.abs(selG - chartPlate), hex: chartPlate ? compColor(selG, chartPlate, -1).hex : inspected.hex },
              { t: 'observed', g: selG, hex: inspected.hex },
              { t: chartPlate ? 'plate adds' : 'no plate', g: selG + chartPlate, hex: chartPlate ? compColor(selG, chartPlate, 1).hex : inspected.hex }
            ].map((s, i) => (
              <div key={i}>
                <div className="c" style={{ background: s.hex }} />
                <span>{s.t}</span>
                <b>{Math.round(s.g)} nm</b>
              </div>
            ))}
          </div>
        </div>
        <div style={{ display: 'grid', gap: 14 }}>
          <Slider label="Path difference Γ" value={Math.min(maxG, selG)} min={0} max={maxG} step={1} unit="nm" onChange={setSelG} />
          <Slider label="Thickness d" value={Math.min(maxD, selD)} min={0.5} max={maxD} step={0.1} digits={1} unit="µm" onChange={setSelD} />
        </div>
      </div>

      <details className="pom-details" style={{ marginTop: 22 }}>
        <summary>
          Why clipping matters: linear and display RGB along the wedge <Info id="clipping" />
        </summary>
        <PlotCanvas draw={drawCurvesFn} width={CHART_W} height={300} label="Linear and display RGB versus path difference" fit={fit300} />
      </details>
      </>
    )
  };
}
