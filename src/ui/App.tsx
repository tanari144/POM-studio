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

export default function App() {
  const s = useStudio();
  const { dialog, drawWedgeFn, inspDn, inspected, maxG, selD, selG, selName, setDialog, setSelG, setTab, setUiTheme, tab, tabs, uiTheme } = s;
  const enginePanel = renderEnginePanel(s);
  const figurePanel = renderFigurePanel(s);

  return (
    <div className="pom" data-theme={uiTheme}>
      <style>{STYLE}</style>
      <header className="pom-top">
        <div style={{ minWidth: 0 }}>
          <h1 className="pom-title">{APP_META.title}</h1>
          <p className="pom-by">
            Interference colours computed from first principles, by {APP_META.author}. Colour model after Sørensen (2013).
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

      <main className={tab === 'methods' ? 'pom-main one' : 'pom-main'}>
        {tab !== 'methods' && (
          <aside className="pom-rail" aria-label="Settings">
            {tab === 'chart' && chartRail(s)}

            {tab === 'spherulite' && spheruliteRail(s)}

            {tab === 'crystal' && crystalRail(s)}

            {tab === 'matcher' && matcherRail(s)}
            {enginePanel}
            {tab !== 'matcher' && figurePanel}
          </aside>
        )}

        <section className="pom-stage">
          {/* ------------------------------ CHARTS ------------------------------ */}
          {tab === 'chart' && chartMain(s)}

          {/* ------------------------------ SPHERULITE ------------------------------ */}
          {tab === 'spherulite' && spheruliteMain(s)}

          {/* ------------------------------ SINGLE CRYSTAL ------------------------------ */}
          {tab === 'crystal' && crystalMain(s)}

          {/* ------------------------------ MATCHER ------------------------------ */}
          {tab === 'matcher' && matcherMain(s)}

          {/* ------------------------------ METHODS & CODE ------------------------------ */}
          {tab === 'methods' && methodsMain(s)}
        </section>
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
