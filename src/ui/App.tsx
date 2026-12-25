import React from 'react';
import { Moon, Sun, X } from 'lucide-react';
import { APP_META } from '../data/meta';
import { getInterferenceOrder } from '../engine/order';
import { Info, Wedge } from './components';
import { enginePanel as renderEnginePanel, figurePanel as renderFigurePanel } from './panels';
import { STYLE } from './style';
import { chartMain, chartRail } from './tabs/chart';
import { crystalMain, crystalRail } from './tabs/crystal';
import { matcherMain, matcherRail } from './tabs/matcher';
import { methodsMain } from './tabs/methods';
import { spheruliteMain, spheruliteRail } from './tabs/spherulite';
import { useStudio } from './useStudio';

// The page layout: header, tabs, wedge and readout, left rail, tab content, footer, dialogs.

/** Groups the narrow-screen order into runs of figure blocks and runs of settings blocks. */
function flowRuns(phone: string[], general: Record<string, React.ReactNode>) {
  const runs: { rail: boolean; keys: string[] }[] = [];
  for (const item of [...phone, ...Object.keys(general).map((k) => '@' + k)]) {
    const rail = item.startsWith('@');
    const key = rail ? item.slice(1) : item;
    const last = runs[runs.length - 1];
    if (last && last.rail === rail) last.keys.push(key);
    else runs.push({ rail, keys: [key] });
  }
  return runs;
}

export default function App() {
  const s = useStudio();
  const { dialog, drawWedgeFn, inspDn, inspected, maxG, selD, selG, selName, setDialog, setSelG, setTab, setUiTheme, tab, tabs, uiTheme, wide } = s;
  const enginePanel = renderEnginePanel(s);
  const figurePanel = renderFigurePanel(s);

  // Each tab is split into figure blocks (stage) and settings blocks (rail). Wide screens show the
  // settings in a column beside the figures. Narrow screens show one column in which each figure is
  // followed by the settings that change it ('@' marks a settings block), so a phone never has to
  // scroll past every figure to reach a control.
  type Layout = { rail: Record<string, React.ReactNode>; stage: Record<string, React.ReactNode>; phone: string[] };
  const layout: Layout | null =
    tab === 'chart'
      ? { rail: { chart: chartRail(s) }, stage: chartMain(s), phone: ['specimens', 'chart', '@chart', 'selected'] }
      : tab === 'spherulite'
        ? { rail: spheruliteRail(s), stage: spheruliteMain(s), phone: ['presets', 'image', '@sph', '@plate', 'radial'] }
        : tab === 'crystal'
          ? { rail: crystalRail(s), stage: crystalMain(s), phone: ['presets', 'views', '@xsec', '@xplate', '@cono', '@xtal', 'interp', 'rotation'] }
          : tab === 'matcher'
            ? { rail: { match: matcherRail(s) }, stage: matcherMain(s), phone: ['observed', '@match', 'candidates'] }
            : null;
  // settings that apply to the whole tab come last
  const general: Record<string, React.ReactNode> = tab === 'matcher' ? { engine: enginePanel } : { engine: enginePanel, figure: figurePanel };

  return (
    <div className="pom" data-theme={uiTheme}>
      <style>{STYLE}</style>
      <header className="pom-top">
        <div className="pom-head">
          <h1 className="pom-title">{APP_META.title}</h1>
          {/* phones get a one-line version that keeps the credit and the colour-model reference */}
          <p className="pom-by">
            <span className="pom-wide-only">Interference colours computed from first principles, by {APP_META.author}. Colour model after Sørensen (2013).</span>
            <span className="pom-narrow-only">By {APP_META.author}, after Sørensen (2013)</span>
          </p>
        </div>
        <button type="button" className="pom-icon" aria-label={uiTheme === 'dark' ? 'Switch to the light theme' : 'Switch to the dark theme'} title={uiTheme === 'dark' ? 'Light theme' : 'Dark theme'} onClick={() => setUiTheme(uiTheme === 'dark' ? 'light' : 'dark')}>
          {uiTheme === 'dark' ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
        </button>
      </header>

      <nav
        className="pom-tabs"
        role="tablist"
        aria-label="Sections"
        onKeyDown={(e) => {
          // Standard tab-bar keys: arrows move between tabs, Home and End jump to the ends.
          const i = tabs.findIndex((t) => t.id === tab);
          const j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
          if (j === undefined) return;
          e.preventDefault();
          const next = tabs[(j + tabs.length) % tabs.length];
          setTab(next.id);
          (e.currentTarget.querySelector(`[data-tab="${next.id}"]`) as HTMLElement | null)?.focus();
        }}
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            className="pom-tab"
            data-tab={t.id}
            aria-selected={tab === t.id}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <Wedge
        draw={drawWedgeFn}
        maxG={maxG}
        selG={selG}
        hex={inspected.hex}
        animate
        onPick={(g) => {
          setSelG(g);
        }}
      />
      <div className="pom-read">
        <h2 aria-live="polite">{selName}</h2>
        <div className="pom-stats">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            Drag the lens along the wedge <Info id="wedge" />
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            Γ <b>{Math.round(selG)} nm</b> <Info id="gamma" />
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            d <b>{selD.toFixed(1)} µm</b> <Info id="thickness" />
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            Δn <b>{inspDn.toFixed(4)}</b> <Info id="dn" />
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            order <b className="pom-serif">{getInterferenceOrder(selG).roman}</b> <Info id="order" />
          </span>
        </div>
      </div>

      <main className={layout ? 'pom-main' : 'pom-main one'}>
        {!layout ? (
          <section className="pom-stage">{methodsMain(s)}</section>
        ) : wide ? (
          <>
            <aside className="pom-rail" aria-label="Settings">
              {Object.entries({ ...layout.rail, ...general }).map(([k, node]) => (
                <React.Fragment key={k}>{node}</React.Fragment>
              ))}
            </aside>
            <section className="pom-stage">
              {Object.entries(layout.stage).map(([k, node]) => (
                <React.Fragment key={k}>{node}</React.Fragment>
              ))}
            </section>
          </>
        ) : (
          <div className="pom-flow">
            {flowRuns(layout.phone, general).map((run) =>
              run.rail ? (
                <div key={run.keys.join()} className="pom-rail">
                  {run.keys.map((k) => (
                    <React.Fragment key={k}>{({ ...layout.rail, ...general } as Record<string, React.ReactNode>)[k]}</React.Fragment>
                  ))}
                </div>
              ) : (
                <div key={run.keys.join()} className="pom-stage">
                  {run.keys.map((k) => (
                    <React.Fragment key={k}>{(layout.stage as Record<string, React.ReactNode>)[k]}</React.Fragment>
                  ))}
                </div>
              )
            )}
          </div>
        )}
      </main>

      <footer className="pom-foot">
        <span>
          {APP_META.title}, version {APP_META.version}. {APP_META.role}.
        </span>
        <span>
          <a href={APP_META.licenseUrl} target="_blank" rel="noopener noreferrer">
            {APP_META.license}
          </a>
          : free to use, adapt and publish.
        </span>
      </footer>

      {dialog && (
        <div className="pom-shade" role="dialog" aria-modal="true" aria-label={`Export ${dialog.filename}`} onClick={() => setDialog(null)}>
          <div className="pom-dialog" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <div className="pom-serif" style={{ fontSize: 19, fontWeight: 700 }}>
                  {dialog.filename}
                </div>
                {dialog.note && <div className="pom-ash" style={{ fontSize: 13 }}>{dialog.note}</div>}
              </div>
              <button type="button" className="pom-icon" style={{ width: 32, height: 32 }} onClick={() => setDialog(null)} aria-label="Close">
                <X size={16} aria-hidden />
              </button>
            </div>
            <p className="pom-p" style={{ margin: '10px 0' }}>
              Your download should have started. If it didn’t (some browsers and embedded pages block downloads), {dialog.kind === 'image' ? 'right-click the image, or press and hold it on a phone, and save it' : 'select the text below and copy it'}.
            </p>
            {dialog.kind === 'image' ? (
              <img src={dialog.url} alt={dialog.filename} style={{ display: 'block', maxWidth: '100%', height: 'auto', borderRadius: 8, background: '#fff' }} />
            ) : (
              <textarea readOnly value={dialog.text} className="pom-code" style={{ width: '100%', height: 300, border: 0, resize: 'vertical' }} onFocus={(e) => (e.target as HTMLTextAreaElement).select()} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
