import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { CodeParams } from '../codegen/common';
import { generateMatlab } from '../codegen/matlab';
import { generatePython } from '../codegen/python';
import { interpretXtal } from '../crystal/interpret';
import { buildCompLUT, COMP_LUT_CAP, compLin, conoMaxGamma, conoPoint, extinctionInfo, figureKind, oapTraceAz, opticInfo, orthoState, plateU, principalIndices, XtalParams, xtalRotation } from '../crystal/optics';
import { presetParams, XTAL_PRESETS, XtalPreset } from '../crystal/presets';
import { APP_META, citationText, creditLine } from '../data/meta';
import { MINERAL_DN, SPHERULITE_PRESETS } from '../data/minerals';
import { Specimen, specimenGamma, SPECIMENS } from '../data/specimens';
import { Vec3 } from '../engine/colorspace';
import { colourName } from '../engine/colourName';
import { buildEncoder, buildLUT, encodeColor, toHex } from '../engine/encode';
import { matchRetardation } from '../engine/matcher';
import { getInterferenceOrder } from '../engine/order';
import { buildSpectralBasis, compensatedLinRGB, EngineSettings, ILLUMINANTS, SORENSEN_DEFAULTS } from '../engine/spectral';
import { FigFooter, FigTheme, font, footerHeight, THEMES } from '../render/canvas';
import { AidSwatch, chartLayout, ChartParams, drawChart, drawRgbCurves } from '../render/chart';
import { drawRotation, drawXtalThumb, drawXtalViews, rotationCurve, rotationLayout, RotationParams, XtalDrawParams, xtalFigureHeight, xtalLayout } from '../render/crystal';
import { buildChartSVG, copyText, DrawFn, figureMetadata, renderOffscreen, triggerDownload } from '../render/export';
import { drawMatchCurve } from '../render/matchCurve';
import { drawRadialProfile, drawSpherulite, SphDrawParams, sphLayout } from '../render/spherulite';
import { drawSphThumb, drawWedge } from '../render/wedge';
import { SpheruliteParams, spheruliteRadialState } from '../spherulite/model';
import { CHART_H, CHART_W, ExportDialogState, NO_AID, PLATE_OPTIONS, PlateMode, plateValue, SPH_H, SPH_W, Tab } from './constants';

// All state of the app: settings, derived colour engines, figure callbacks and handlers.
// Moved verbatim from the original App component; the tabs read it through Studio.

export function useStudio() {
  const [tab, setTab] = useState<Tab>('chart');

  // ---- colour engine
  const [eng, setEng] = useState<EngineSettings>(SORENSEN_DEFAULTS);
  const upd = <K extends keyof EngineSettings>(k: K, v: EngineSettings[K]) => setEng((s) => ({ ...s, [k]: v }));

  // ---- figure output
  const [uiTheme, setUiTheme] = useState<'dark' | 'light'>('dark');
  const [exportBg, setExportBg] = useState<'screen' | 'light' | 'dark'>('screen');
  const [showFooter, setShowFooter] = useState(true);
  const [showCredit, setShowCredit] = useState(true);
  const [exportScale, setExportScale] = useState(3);
  const [exportCursor, setExportCursor] = useState(true);
  const theme = THEMES[uiTheme];
  const exportTheme = THEMES[exportBg === 'screen' ? uiTheme : exportBg];

  // ---- interface
  const [specimenId, setSpecimenId] = useState<string | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({ chart: true, sph: true, plate: true, match: true, xtal: true, xsec: true, xplate: true, cono: true, engine: false, figure: false });
  const flip = (k: string) => setOpen((o) => ({ ...o, [k]: !o[k] }));
  // Wide screens (1024 px and up) show the settings column beside the figures; see App.tsx.
  const WIDE = '(min-width: 1024px)';
  const [wide, setWide] = useState(() => typeof window === 'undefined' || window.matchMedia(WIDE).matches);
  useEffect(() => {
    const m = window.matchMedia(WIDE);
    const f = () => setWide(m.matches);
    if (m.addEventListener) m.addEventListener('change', f);
    else m.addListener(f);
    f();
    return () => (m.removeEventListener ? m.removeEventListener('change', f) : m.removeListener(f));
  }, []);
  const [fontTick, setFontTick] = useState(0); // redraw canvases once the display face has loaded
  useEffect(() => {
    const f = (document as any).fonts;
    if (!f || !f.load) return;
    let alive = true;
    f.load('700 16px "Old Standard TT"').then(() => alive && setFontTick((t) => t + 1)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  // ---- chart
  const [chartType, setChartType] = useState<'michel-levy' | 'raith-sorensen'>('michel-levy');
  const [maxG, setMaxG] = useState(2500);
  const [maxD, setMaxD] = useState(50);
  const [maxDn, setMaxDn] = useState(0.06);
  const [selG, setSelG] = useState(650);
  const [selD, setSelD] = useState(30);
  const [compMode, setCompMode] = useState<PlateMode>('lambda551');
  const [customPlate, setCustomPlate] = useState(530);
  const [showIso, setShowIso] = useState(true);
  const [showOrders, setShowOrders] = useState(true);
  const [show30, setShow30] = useState(true);
  const [minerals, setMinerals] = useState<string[]>([]);

  // ---- spherulite
  const [sph, setSph] = useState<SpheruliteParams>({
    sign: 1,
    dnMax: 0.042,
    dnMin: 0,
    d: 12,
    profile: 'flat',
    pitch: 14,
    phaseDeg: 15,
    R: 100
  });
  const updSph = <K extends keyof SpheruliteParams>(k: K, v: SpheruliteParams[K]) => setSph((s) => ({ ...s, [k]: v }));
  const [sphPlateMode, setSphPlateMode] = useState<PlateMode>('lambda530');
  const [sphCustomPlate, setSphCustomPlate] = useState(530);
  const [plateSign, setPlateSign] = useState<1 | -1>(1);
  const [triplet, setTriplet] = useState(false);
  const [probeR, setProbeR] = useState(42);
  const [probeAz, setProbeAz] = useState(45);

  // ---- matcher
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [imgName, setImgName] = useState('');
  const [imgError, setImgError] = useState('');
  const [obsA, setObsA] = useState<Vec3 | null>(null);
  const [obsB, setObsB] = useState<Vec3 | null>(null);
  const [slot, setSlot] = useState<'A' | 'B'>('A');
  const [sampleRad, setSampleRad] = useState(3);
  const [marks, setMarks] = useState<{ A?: [number, number]; B?: [number, number] }>({});
  const [matchPlateMode, setMatchPlateMode] = useState<PlateMode>('lambda530');
  const [matchMax, setMatchMax] = useState(2000);
  const [kL, setKL] = useState(1.5);
  const [knownMode, setKnownMode] = useState<'d' | 'dn'>('d');
  const [knownD, setKnownD] = useState(30);
  const [knownDn, setKnownDn] = useState(0.009);
  const imgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgDataRef = useRef<HTMLCanvasElement | null>(null);

  // ---- single crystal
  const [xtal, setXtal] = useState<XtalParams>(() => presetParams(XTAL_PRESETS[0]));
  const updX = <K extends keyof XtalParams>(k: K, v: XtalParams[K]) => setXtal((s) => ({ ...s, [k]: v }));
  const [stage, setStageRaw] = useState(XTAL_PRESETS[0].stage);
  const setStage = useCallback((v: number | ((s: number) => number)) => setStageRaw((s) => {
    const n = typeof v === 'function' ? v(s) : v;
    return Math.round((((n % 360) + 360) % 360) * 10) / 10;
  }), []);
  const [NA, setNA] = useState(0.85);
  const [xPlateMode, setXPlateMode] = useState<PlateMode>('none');
  const [xCustomPlate, setXCustomPlate] = useState(530);
  const [xPlateSign, setXPlateSign] = useState<1 | -1>(1);
  const [showVib, setShowVib] = useState(true);
  const [showMela, setShowMela] = useState(true);
  const [playing, setPlaying] = useState(false);
  const xPlate = plateValue(xPlateMode, xCustomPlate);

  // ---- misc
  const [codeLang, setCodeLang] = useState<'python' | 'matlab'>('python');
  const [copied, setCopied] = useState(false);
  const [dialog, setDialog] = useState<ExportDialogState | null>(null);

  // ==========================================================================
  // DERIVED ENGINES
  // ==========================================================================
  const basis = useMemo(
    () => buildSpectralBasis(eng),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [eng.illuminant, eng.cct, eng.adapt, eng.colorSpace, eng.exposure, eng.dispersion]
  );
  const enc = useMemo(() => buildEncoder(eng.transfer, eng.gamma), [eng.transfer, eng.gamma]);
  const chartPlate = plateValue(compMode, customPlate);
  const sphPlate = plateValue(sphPlateMode, sphCustomPlate);
  const matchPlate = plateValue(matchPlateMode, customPlate);
  // Table size follows the largest path difference in use, capped at 20 000 nm (beyond that colours are a steady high-order white)
  const lutMax = Math.min(20000, Math.ceil(Math.max(maxG + 1300, 1000 * maxD * maxDn + 10, matchMax + 1300, selG + 1300, 3000)));
  const lut = useMemo(() => buildLUT(basis, eng.phiDeg, eng.tauDeg, lutMax), [basis, eng.phiDeg, eng.tauDeg, lutMax]);
  // Standard geometry (crossed polars, sample at 45°) for compensator aids and the matcher
  const stdLut = useMemo(
    () => (eng.phiDeg === 90 && eng.tauDeg === 45 ? lut : buildLUT(basis, 90, 45, lutMax)),
    [lut, basis, eng.phiDeg, eng.tauDeg, lutMax]
  );
  const nonStandard = eng.phiDeg !== 90 || eng.tauDeg !== 45;

  const colorAt = useCallback((g: number) => encodeColor(lut.lin(g), enc), [lut, enc]);
  const compColor = useCallback(
    (gs: number, gp: number, u: -1 | 0 | 1) => encodeColor(compensatedLinRGB(basis, gs, gp, u), enc),
    [basis, enc]
  );

  const encLabel = eng.transfer === 'power' ? `power transfer R′ = R^${eng.gamma.toFixed(2)}` : 'sRGB transfer curve';
  const settingsText = useMemo(() => {
    const il = eng.illuminant === 'BB' ? `blackbody ${eng.cct} K` : ILLUMINANTS.find((i) => i.id === eng.illuminant)?.label;
    return [
      `v${APP_META.version}`,
      'CIE 1931 2°',
      `illuminant ${il}${eng.adapt ? ' (Bradford → D65)' : ''}`,
      eng.colorSpace === 'adobe' ? 'Adobe RGB (1998)' : 'sRGB',
      eng.transfer === 'power' ? `γ = ${eng.gamma.toFixed(2)}` : 'sRGB curve',
      `k = ${eng.exposure.toFixed(2)}`,
      `φ = ${eng.phiDeg}°, τ = ${eng.tauDeg}°`,
      `D = ${eng.dispersion.toFixed(2)}`
    ].join('; ');
  }, [eng]);
  const footer: FigFooter | null = useMemo(
    () => (showFooter || showCredit ? { settings: showFooter ? settingsText : null, credit: showCredit ? creditLine() : null } : null),
    [showFooter, showCredit, settingsText]
  );

  // ==========================================================================
  // CHART
  // ==========================================================================
  const aid: AidSwatch[] | null = useMemo(() => {
    if (chartPlate <= 0) return null;
    const list: AidSwatch[] = [{ delta: -chartPlate, label: `−${chartPlate}`, hex: compColor(selG, chartPlate, -1).hex }];
    if (chartPlate !== 147) list.push({ delta: -147, label: '−¼λ', hex: compColor(selG, 147, -1).hex });
    list.push({ delta: 0, label: 'observed', hex: compColor(selG, 0, 1).hex });
    if (chartPlate !== 147) list.push({ delta: 147, label: '+¼λ', hex: compColor(selG, 147, 1).hex });
    list.push({ delta: chartPlate, label: `+${chartPlate}`, hex: compColor(selG, chartPlate, 1).hex });
    return list;
  }, [chartPlate, selG, compColor]);

  const specimen = useMemo(() => SPECIMENS.find((x) => x.id === specimenId) || null, [specimenId]);
  const mineralObjs = useMemo(() => {
    const list: { name: string; lo: number; hi: number }[] = MINERAL_DN.filter((m) => minerals.includes(m.name));
    if (specimen && specimen.dn > 0 && !list.some((m) => m.name === specimen.name)) list.push({ name: specimen.name, lo: specimen.lo, hi: specimen.hi });
    return list;
  }, [minerals, specimen]);

  const chartParams = useCallback(
    (cursor: boolean, t: FigTheme = theme): ChartParams => ({
      chartType,
      lut,
      enc,
      maxG,
      maxD,
      maxDn,
      showIso,
      showOrders,
      show30,
      minerals: mineralObjs,
      selG,
      selD,
      aid,
      theme: t,
      footer,
      showCursor: cursor
    }),
    [chartType, lut, enc, maxG, maxD, maxDn, showIso, showOrders, show30, mineralObjs, selG, selD, aid, theme, footer]
  );
  // Base layer: everything except the cursor and compensator aid, so it is not repainted while dragging
  const hasPlate = chartPlate > 0;
  const chartBase: ChartParams = useMemo(
    () => ({ chartType, lut, enc, maxG, maxD, maxDn, showIso, showOrders, show30, minerals: mineralObjs, selG: 0, selD: 1, aid: hasPlate ? NO_AID : null, theme, footer, showCursor: true, layer: 'base' }),
    [chartType, lut, enc, maxG, maxD, maxDn, showIso, showOrders, show30, mineralObjs, hasPlate, theme, footer]
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const drawChartFn: DrawFn = useCallback((ctx, W, H, s) => drawChart(ctx, W, H, s, chartBase), [chartBase, fontTick]);
  const drawChartTopFn: DrawFn = useCallback((ctx, W, H, s) => drawChart(ctx, W, H, s, { ...chartParams(true), layer: 'overlay' }), [chartParams]);
  const drawWedgeFn: DrawFn = useCallback((ctx, W, H, s) => drawWedge(ctx, W, H, s, { lut, enc, maxG }), [lut, enc, maxG]);
  const drawCurvesFn: DrawFn = useCallback(
    (ctx, W, H, s) => drawRgbCurves(ctx, W, H, s, { lut, enc, maxG, selG, theme, encLabel }),
    [lut, enc, maxG, selG, theme, encLabel]
  );

  const onChartPointer = (x: number, y: number, W: number, H: number) => {
    const L = chartLayout(W, H, chartType === 'michel-levy' && !!aid, footerHeight(footer), chartType === 'michel-levy');
    if (x < L.padL || x > L.padL + L.plotW || y < L.padT || y > L.padT + L.plotH) return;
    const nx = (x - L.padL) / L.plotW;
    const d = Math.max(0.5, (1 - (y - L.padT) / L.plotH) * maxD);
    setSelD(Math.round(d * 10) / 10);
    if (chartType === 'michel-levy') setSelG(Math.round(nx * maxG));
    else setSelG(Math.round(1000 * d * nx * maxDn));
  };
  const onChartKey = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    const big = e.shiftKey ? 10 : 1;
    if (e.key === 'ArrowRight') setSelG((g) => Math.min(maxG, g + big));
    else if (e.key === 'ArrowLeft') setSelG((g) => Math.max(0, g - big));
    else if (e.key === 'ArrowUp') setSelD((d) => Math.min(maxD, Math.round((d + 0.5 * big) * 10) / 10));
    else if (e.key === 'ArrowDown') setSelD((d) => Math.max(0.5, Math.round((d - 0.5 * big) * 10) / 10));
    else return;
    e.preventDefault();
  };

  // ==========================================================================
  // SPHERULITE
  // ==========================================================================
  const sphParams = useCallback(
    (annotate: boolean, t: FigTheme = theme): SphDrawParams => ({
      basis,
      enc,
      sph,
      plateNm: sphPlate,
      plateSign,
      triplet,
      probeR,
      probeAz,
      theme: t,
      footer,
      annotate
    }),
    [basis, enc, sph, sphPlate, plateSign, triplet, probeR, probeAz, theme, footer]
  );
  const sphBase: SphDrawParams = useMemo(
    () => ({ basis, enc, sph, plateNm: sphPlate, plateSign, triplet, probeR: 0, probeAz: 0, theme, footer, annotate: true, layer: 'base' }),
    [basis, enc, sph, sphPlate, plateSign, triplet, theme, footer]
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const drawSphFn: DrawFn = useCallback((ctx, W, H, s) => drawSpherulite(ctx, W, H, s, sphBase), [sphBase, fontTick]);
  const drawSphTopFn: DrawFn = useCallback((ctx, W, H, s) => drawSpherulite(ctx, W, H, s, { ...sphParams(true), layer: 'overlay' }), [sphParams]);
  const radialParams = useCallback((t: FigTheme = theme) => ({ basis, enc, sph, plateNm: sphPlate, probeR, theme: t, footer }), [basis, enc, sph, sphPlate, probeR, theme, footer]);
  const radialBase = useMemo(() => ({ basis, enc, sph, plateNm: sphPlate, probeR: 0, theme, footer, layer: 'base' as const }), [basis, enc, sph, sphPlate, theme, footer]);
  const drawRadialFn: DrawFn = useCallback((ctx, W, H, s) => drawRadialProfile(ctx, W, H, s, radialBase), [radialBase]);
  const drawRadialTopFn: DrawFn = useCallback((ctx, W, H, s) => drawRadialProfile(ctx, W, H, s, { ...radialParams(), layer: 'overlay' }), [radialParams]);
  const onSphPointer = (x: number, y: number, W: number, H: number) => {
    if (triplet) return;
    const { cx, cy, rad } = sphLayout(W, H, false, footerHeight(footer))[0];
    const dx = x - cx;
    const dy = cy - y;
    const r = Math.hypot(dx, dy);
    if (r > rad) return;
    let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (deg < 0) deg += 360;
    setProbeR(Math.round((r / rad) * sph.R * 10) / 10);
    setProbeAz(Math.round(deg));
  };
  const probe = useMemo(() => spheruliteRadialState(Math.min(probeR, sph.R), sph), [probeR, sph]);
  const probeU = useMemo(() => Math.sin((2 * probeAz * Math.PI) / 180) * plateSign, [probeAz, plateSign]);
  const probeColor = useMemo(() => {
    const c0 = compensatedLinRGB(basis, 0, sphPlate, 0);
    const ca = compensatedLinRGB(basis, probe.gamma, sphPlate, 1);
    const cs = compensatedLinRGB(basis, probe.gamma, sphPlate, -1);
    const u = probeU;
    const lin = [0, 1, 2].map((k) => (1 - u * u) * c0[k] + 0.5 * u * (u + 1) * ca[k] + 0.5 * u * (u - 1) * cs[k]) as Vec3;
    return encodeColor(lin, enc);
  }, [basis, enc, probe, sphPlate, probeU]);

  // ==========================================================================
  // MATCHER
  // ==========================================================================
  const matchColorAt = useCallback((g: number) => encodeColor(stdLut.lin(g), enc).rgb, [stdLut, enc]);
  const match = useMemo(() => {
    if (!obsA) return null;
    return matchRetardation(matchColorAt, obsA, obsB, matchPlate, matchMax, kL);
  }, [obsA, obsB, matchPlate, matchMax, kL, matchColorAt]);
  const drawMatchFn: DrawFn = useCallback(
    (ctx, W, H, s) =>
      drawMatchCurve(ctx, W, H, s, {
        curve: match ? match.curve : null,
        candidates: match ? match.candidates : [],
        colorAt: matchColorAt,
        maxG: matchMax,
        theme
      }),
    [match, matchColorAt, matchMax, theme]
  );

  const loadImageFile = (file: File | undefined | null) => {
    if (!file) return;
    const cannotOpen = `Couldn’t open “${file.name}”: this browser can’t read that file as an image. Save the micrograph as JPEG or PNG and load it again.`;
    if (!file.type.startsWith('image/')) {
      setImgError(cannotOpen);
      return;
    }
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onerror = () => {
      URL.revokeObjectURL(url);
      setImgError(cannotOpen);
    };
    im.onload = () => {
      setImgError('');
      const off = document.createElement('canvas');
      off.width = im.naturalWidth;
      off.height = im.naturalHeight;
      (off.getContext('2d') as CanvasRenderingContext2D).drawImage(im, 0, 0);
      imgDataRef.current = off;
      setImg(im);
      setImgName(file.name);
      setMarks({});
    };
    im.src = url;
  };

  useEffect(() => {
    const c = imgCanvasRef.current;
    if (!c || !img) return;
    const maxW = 900;
    const s = Math.min(1, maxW / img.naturalWidth);
    c.width = Math.round(img.naturalWidth * s);
    c.height = Math.round(img.naturalHeight * s);
    const ctx = c.getContext('2d') as CanvasRenderingContext2D;
    ctx.drawImage(img, 0, 0, c.width, c.height);
    (['A', 'B'] as const).forEach((k) => {
      const m = marks[k];
      if (!m) return;
      const x = m[0] * s;
      const y = m[1] * s;
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#000';
      ctx.beginPath();
      ctx.arc(x, y, Math.max(5, sampleRad * s + 2), 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = font(700, 12);
      ctx.fillText(k, x + 8, y - 8);
    });
  }, [img, marks, sampleRad, wide]); // wide: the canvas is a new element after a layout switch

  const onImagePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = imgCanvasRef.current;
    const off = imgDataRef.current;
    if (!c || !off || !img) return;
    const r = c.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * img.naturalWidth;
    const ny = ((e.clientY - r.top) / r.height) * img.naturalHeight;
    const x0 = Math.max(0, Math.round(nx) - sampleRad);
    const y0 = Math.max(0, Math.round(ny) - sampleRad);
    const w = Math.min(off.width - x0, 2 * sampleRad + 1);
    const h = Math.min(off.height - y0, 2 * sampleRad + 1);
    if (w <= 0 || h <= 0) return;
    const d = (off.getContext('2d') as CanvasRenderingContext2D).getImageData(x0, y0, w, h).data;
    let R = 0;
    let G = 0;
    let B = 0;
    const n = d.length / 4;
    for (let i = 0; i < d.length; i += 4) {
      R += d[i];
      G += d[i + 1];
      B += d[i + 2];
    }
    const v: Vec3 = [Math.round(R / n), Math.round(G / n), Math.round(B / n)];
    if (slot === 'A') setObsA(v);
    else setObsB(v);
    setMarks((m) => ({ ...m, [slot]: [nx, ny] }));
  };

  const hexToRgb = (h: string): Vec3 | null => {
    const m = /^#?([0-9a-f]{6})$/i.exec(h.trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };

  // ==========================================================================
  // EXPORTS
  // ==========================================================================
  const exportPNG = (draw: DrawFn, W: number, H: number, filename: string, title: string) => {
    const url = renderOffscreen(draw, W, H, exportScale, figureMetadata(title, settingsText));
    triggerDownload(url, filename);
    setDialog({
      kind: 'image',
      url,
      filename,
      note: `${Math.round(W * exportScale)} × ${Math.round(H * exportScale)} px PNG`
    });
  };
  const exportChartPNG = () =>
    exportPNG(
      (ctx, W, H, s) => drawChart(ctx, W, H, s, chartParams(exportCursor, exportTheme)),
      CHART_W,
      CHART_H,
      `${chartType}_chart_${chartType === 'michel-levy' ? maxG + 'nm' : 'dn' + maxDn}.png`,
      chartType === 'michel-levy' ? 'Calculated Michel-Lévy interference colour chart' : 'Raith–Sørensen interference colour chart'
    );
  const exportChartSVG = () => {
    let rsField: string | null = null;
    if (chartType === 'raith-sorensen') {
      const c = document.createElement('canvas');
      c.width = 1600;
      c.height = 1000;
      const ctx = c.getContext('2d') as CanvasRenderingContext2D;
      const im = ctx.createImageData(c.width, c.height);
      for (let y = 0; y < c.height; y++) {
        const d = (1 - (y + 0.5) / c.height) * maxD;
        for (let x = 0; x < c.width; x++) {
          const col = lut.lin(1000 * d * ((x + 0.5) / c.width) * maxDn);
          const k = (y * c.width + x) * 4;
          im.data[k] = enc.enc8(col[0]);
          im.data[k + 1] = enc.enc8(col[1]);
          im.data[k + 2] = enc.enc8(col[2]);
          im.data[k + 3] = 255;
        }
      }
      ctx.putImageData(im, 0, 0);
      rsField = c.toDataURL('image/png');
    }
    const svg = buildChartSVG(chartParams(false, exportTheme), rsField);
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    const filename = `${chartType}_chart.svg`;
    triggerDownload(url, filename);
    setDialog({ kind: 'image', url, filename, note: 'Vector SVG (axes, lines and text are editable in Inkscape / Illustrator)' });
  };
  const exportCSV = () => {
    const lines = [
      `# ${APP_META.title} v${APP_META.version}`,
      `# ${APP_META.role}`,
      `# Licence: ${APP_META.license} (${APP_META.licenseUrl}). ${APP_META.licenseNote}`,
      `# Suggested citation: ${citationText()}`,
      `# Engine settings: ${settingsText}`,
      '# gamma_nm = path difference at 589.3 nm; lin_* = linear RGB before clipping; R,G,B = encoded 8-bit display values',
      'gamma_nm,order,lin_R,lin_G,lin_B,R,G,B,hex'
    ];
    for (let g = 0; g <= maxG; g++) {
      const c = colorAt(g);
      lines.push([g, getInterferenceOrder(g).number, c.lin[0].toFixed(5), c.lin[1].toFixed(5), c.lin[2].toFixed(5), ...c.rgb, c.hex].join(','));
    }
    const text = lines.join('\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    triggerDownload(url, 'interference_colour_table.csv');
    setDialog({ kind: 'text', text: lines.slice(0, 60).join('\n') + '\n…', filename: 'interference_colour_table.csv', note: `${maxG + 1} rows, 1 nm steps` });
  };

  // ==========================================================================
  // CODE
  // ==========================================================================
  const code = useMemo(() => {
    const p: CodeParams = { eng, maxG, maxD, maxDn, sph, plateNm: sphPlate, plateSign, xtal: { p: xtal, stage, NA, plateNm: xPlate, plateSign: xPlateSign } };
    return codeLang === 'python' ? generatePython(p) : generateMatlab(p);
  }, [codeLang, eng, maxG, maxD, maxDn, sph, sphPlate, plateSign, xtal, stage, NA, xPlate, xPlateSign]);

  const onCopy = async () => {
    const ok = await copyText(code);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } else {
      setDialog({ kind: 'text', text: code, filename: codeLang === 'python' ? 'interference_colours.py' : 'interference_colours.m', note: 'Copying is blocked here; select the text and copy it manually.' });
    }
  };
  const onDownloadCode = () => {
    const filename = codeLang === 'python' ? 'interference_colours.py' : 'interference_colours.m';
    const url = URL.createObjectURL(new Blob([code], { type: 'text/plain' }));
    triggerDownload(url, filename);
    setDialog({ kind: 'text', text: code, filename });
  };

  // ==========================================================================
  // SELECTION, SPECIMENS AND HOVER READOUTS
  // ==========================================================================
  const inspected = colorAt(selG);
  const inspDn = selD > 0 ? selG / (1000 * selD) : 0;
  const selName = colourName(inspected.rgb, selG);
  const isML = chartType === 'michel-levy';

  const loadSpecimen = (s: Specimen) => {
    const g = specimenGamma(s);
    setSpecimenId(s.id);
    setSelD(s.d);
    setSelG(g);
    // fit the axes to the specimen, and return to the standard ranges when it fits inside them
    setMaxG(g <= 2500 ? 2500 : Math.min(6000, Math.ceil((g * 1.12) / 500) * 500));
    setMaxD(s.d <= 50 ? 50 : Math.min(1000, Math.ceil((s.d * 1.2) / 100) * 100));
    setMaxDn(s.dn <= 0.06 ? 0.06 : Math.min(0.35, Math.ceil(s.dn * 1.15 * 100) / 100));
    setTab('chart');
  };
  const setSpecimenThickness = (d: number) => {
    if (!specimen) return;
    setSelD(d);
    setSelG(Math.min(maxG, specimenGamma(specimen, d)));
  };

  const hoverChart = (x: number, y: number, W: number, H: number) => {
    const L = chartLayout(W, H, isML && !!aid, footerHeight(footer), isML);
    if (x < L.padL || x > L.padL + L.plotW || y < L.padT || y > L.padT + L.plotH) return null;
    const nx = (x - L.padL) / L.plotW;
    const d = Math.max(0.1, (1 - (y - L.padT) / L.plotH) * maxD);
    const g = isML ? nx * maxG : 1000 * d * nx * maxDn;
    const c = colorAt(g);
    return { hex: c.hex, lines: [colourName(c.rgb, g), `Γ ${Math.round(g)} nm at d ${d.toFixed(1)} µm`, `Δn ${(g / (1000 * d)).toFixed(4)}`] };
  };
  const hoverSph = (x: number, y: number, W: number, H: number) => {
    if (triplet) return null;
    const { cx, cy, rad } = sphLayout(W, H, false, footerHeight(footer))[0];
    const r = Math.hypot(x - cx, cy - y);
    if (r > rad) return null;
    const st = spheruliteRadialState((r / rad) * sph.R, sph);
    return { lines: [`r ${st.rUm.toFixed(1)} µm`, `Γ ${Math.round(st.gamma)} nm, Δn ${st.dn.toFixed(4)}`] };
  };

  const exportSphPNG = () =>
    exportPNG((ctx, W, H, s) => drawSpherulite(ctx, W, H, s, sphParams(true, exportTheme)), SPH_W, SPH_H, `spherulite_${sph.sign > 0 ? 'pos' : 'neg'}_plate${sphPlate}nm.png`, 'Simulated banded spherulite, crossed polars');
  const exportRadialPNG = () =>
    exportPNG((ctx, W, H, s) => drawRadialProfile(ctx, W, H, s, radialParams(exportTheme)), SPH_W, 300 + footerHeight(footer), 'spherulite_radial_profile.png', 'Banded spherulite radial retardation profile');

  const thumbDraws: DrawFn[] = useMemo(
    () =>
      SPHERULITE_PRESETS.map(
        (p): DrawFn =>
          (ctx, W, H, s) =>
            drawSphThumb(ctx, W, H, s, { basis, enc, sph: { sign: p.sign, dnMax: p.dnMax, dnMin: p.dnMin, d: p.d, pitch: p.pitch, R: p.R, profile: 'flat', phaseDeg: 15 }, plateNm: sphPlate, plateSign, theme })
      ),
    [basis, enc, sphPlate, plateSign, theme]
  );
  const activePreset = SPHERULITE_PRESETS.find((p) => p.sign === sph.sign && p.dnMax === sph.dnMax && p.dnMin === sph.dnMin && p.d === sph.d && p.pitch === sph.pitch && p.R === sph.R);

  // Figures are redrawn at the width of their container, so labels stay legible on phones
  const chartFit = useCallback((cw: number): [number, number] => {
    const W = Math.round(Math.max(440, Math.min(CHART_W, cw)));
    return [W, Math.max(440, Math.round(W * (CHART_H / CHART_W)))];
  }, []);
  const sphFit = useCallback(
    (cw: number): [number, number] => {
      const W = Math.round(Math.max(420, Math.min(SPH_W, cw)));
      return [W, triplet ? Math.max(300, Math.round(W * 0.5)) : W < 720 ? Math.round(W * 0.98) : SPH_H];
    },
    [triplet]
  );
  const wideFit = useCallback((h: number) => (cw: number): [number, number] => [Math.round(Math.max(520, Math.min(CHART_W, cw))), h], []);
  const fit300 = useMemo(() => wideFit(300), [wideFit]);
  const fit220 = useMemo(() => wideFit(220), [wideFit]);
  const fitRadial = useMemo(() => wideFit(300 + footerHeight(footer)), [wideFit, footer]);

  // ==========================================================================
  // SINGLE CRYSTAL
  // ==========================================================================
  // one table covers the current crystal and every preset preview; rounded up so small edits do not rebuild it
  const xNeed = useMemo(() => Math.max(conoMaxGamma(xtal, NA), ...XTAL_PRESETS.map((pr) => conoMaxGamma(pr, NA))), [xtal, NA]);
  const xLutMax = Math.min(COMP_LUT_CAP, Math.ceil(xNeed / 1000) * 1000);
  const clut = useMemo(() => buildCompLUT(basis, xPlate, xLutMax), [basis, xPlate, xLutMax]);
  const xOrtho = useMemo(() => orthoState(xtal), [xtal]);
  const xExt = useMemo(() => extinctionInfo(xtal, xOrtho), [xtal, xOrtho]);
  const xInfo = useMemo(() => opticInfo(xtal), [xtal]);
  const xFig = useMemo(() => figureKind(xtal, NA), [xtal, NA]);
  const xTrace = useMemo(() => oapTraceAz(xtal), [xtal]);
  const xEquant = xtal.shape === 'hexagon' || xtal.shape === 'square';
  const xParams = useCallback(
    (t: FigTheme = theme): XtalDrawParams => ({ xtal, stage, NA, clut, enc, plateNm: xPlate, plateSign: xPlateSign, theme: t, footer, showVib, showMela }),
    [xtal, stage, NA, clut, enc, xPlate, xPlateSign, theme, footer, showVib, showMela]
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const drawXtalFn: DrawFn = useCallback((ctx, W, H, s) => drawXtalViews(ctx, W, H, s, xParams()), [xParams, fontTick]);
  const rotParams = useCallback(
    (t: FigTheme = theme): RotationParams => ({ xtal, stage, basis, clut, enc, plateNm: xPlate, plateSign: xPlateSign, theme: t, footer }),
    [xtal, stage, basis, clut, enc, xPlate, xPlateSign, theme, footer]
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const drawRotFn: DrawFn = useCallback((ctx, W, H, s) => drawRotation(ctx, W, H, s, rotParams()), [rotParams, fontTick]);
  const xThumbs: DrawFn[] = useMemo(
    () =>
      XTAL_PRESETS.map(
        (pr): DrawFn =>
          (ctx, W, H, s) =>
            drawXtalThumb(ctx, W, H, s, { xtal: presetParams(pr), stage: pr.stage, NA, clut, enc, plateNm: xPlate, plateSign: xPlateSign, theme, footer: null, showVib: false, showMela: false })
      ),
    [NA, clut, enc, xPlate, xPlateSign, theme]
  );
  const activeXtal = XTAL_PRESETS.find((pr) => (Object.keys(xtal) as (keyof XtalParams)[]).every((k) => pr[k] === xtal[k]));
  const loadXtal = (pr: XtalPreset) => {
    setXtal(presetParams(pr));
    setStage(pr.stage);
    setPlaying(false);
  };
  const xNameAt = useCallback((g: number) => colourName(matchColorAt(g), g), [matchColorAt]);
  const xItems = useMemo(() => interpretXtal(xtal, stage, NA, xPlate, xPlateSign, xNameAt), [xtal, stage, NA, xPlate, xPlateSign, xNameAt]);
  const gammaSign = xPlateSign > 0 ? 45 : 135;
  const stageTo = (az: number) => {
    setPlaying(false);
    setStage(az);
  };
  const nearestExtinction = () => {
    if (xExt.extinct) return;
    let best = xExt.extStages[0];
    xExt.extStages.forEach((s) => {
      const d = (a: number) => Math.min(Math.abs(a - stage), 360 - Math.abs(a - stage));
      if (d(s) < d(best)) best = s;
    });
    stageTo(best);
  };
  useEffect(() => {
    if (!playing || tab !== 'crystal') return;
    let raf = 0;
    let last = performance.now();
    const tick = (t: number) => {
      if (t - last > 45) {
        last = t;
        setStage((s) => s + 1);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, tab, setStage]);
  const xtalFit = useCallback((cw: number): [number, number] => {
    const W = Math.round(Math.max(340, Math.min(SPH_W, cw)));
    return [W, xtalFigureHeight(W, 0)];
  }, []);
  const xtalFitF = useCallback((cw: number): [number, number] => {
    const [W, H] = xtalFit(cw);
    return [W, H + footerHeight(footer)];
  }, [xtalFit, footer]);
  const onXtalPointer = (x: number, y: number, W: number, H: number) => {
    const { cx, cy, rad } = xtalLayout(W, H, footerHeight(footer)).ortho;
    const dx = x - cx;
    const dy = cy - y;
    const r = Math.hypot(dx, dy);
    if (r > rad * 1.12 || r < 4) return;
    const az = (Math.atan2(dy, dx) * 180) / Math.PI;
    stageTo(Math.round(az - (xEquant ? xOrtho.slowAz : xOrtho.lengthAz)));
  };
  const onXtalKey = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    const big = e.shiftKey ? 10 : 1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') stageTo(stage + big);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') stageTo(stage - big);
    else return;
    e.preventDefault();
  };
  const hoverXtal = (x: number, y: number, W: number, H: number) => {
    const lay = xtalLayout(W, H, footerHeight(footer));
    const c = lay.cono;
    const dx = x - c.cx;
    const dy = c.cy - y;
    const r = Math.hypot(dx, dy);
    if (r <= c.rad && xtal.cls !== 'isotropic') {
      const q = conoPoint(xtal, xtalRotation(xtal, stage), NA, r / c.rad, Math.atan2(dy, dx));
      const lin = [0, 0, 0];
      compLin(clut, q.gamma, plateU(q.slowAz, xPlateSign), lin);
      const hex = toHex(enc.enc8(lin[0]), enc.enc8(lin[1]), enc.enc8(lin[2]));
      const z = (((q.slowAz % 180) + 180) % 180).toFixed(0);
      return { hex, lines: [`Γ ${Math.round(q.gamma)} nm, order ${getInterferenceOrder(q.gamma).roman}`, `Z′ at ${z}° from E`, `${q.thetaAirDeg.toFixed(1)}° from the microscope axis (in air)`] };
    }
    const o = lay.ortho;
    if (Math.hypot(x - o.cx, o.cy - y) <= o.rad) return { lines: ['Drag to turn the stage', `Stage ${Math.round(stage)}°`] };
    return null;
  };
  const rotFit = useMemo(() => wideFit(260 + footerHeight(footer)), [wideFit, footer]);
  const onRotPointer = (x: number, y: number, W: number, H: number) => {
    const L = rotationLayout(W, H, footerHeight(footer));
    if (x < L.padL - 6 || x > L.padL + L.plotW + 6) return;
    stageTo(Math.round(Math.min(359, Math.max(0, ((x - L.padL) / L.plotW) * 360))));
  };
  const xtalShowOnChart = () => {
    const g = Math.round(xOrtho.gamma);
    if (g > maxG) setMaxG(Math.min(6000, Math.ceil((g * 1.12) / 500) * 500));
    if (xtal.d > maxD) setMaxD(Math.min(1000, Math.ceil((xtal.d * 1.2) / 10) * 10));
    setSelG(Math.min(6000, g));
    setSelD(xtal.d);
    setSpecimenId(null);
    setTab('chart');
  };

  const exportXtalPNG = () =>
    exportPNG(
      (ctx, W, H, s) => drawXtalViews(ctx, W, H, s, xParams(exportTheme)),
      SPH_W,
      xtalFigureHeight(SPH_W, 0) + footerHeight(footer),
      `single_crystal_${activeXtal ? activeXtal.id : 'custom'}_stage${Math.round(stage)}.png`,
      'Single crystal: orthoscopic view and conoscopic interference figure'
    );
  const exportRotPNG = () =>
    exportPNG((ctx, W, H, s) => drawRotation(ctx, W, H, s, rotParams(exportTheme)), CHART_W, 260 + footerHeight(footer), 'stage_rotation.png', 'Grain colour and brightness over one turn of the stage');
  const exportRotCSV = () => {
    const Yof = rotationCurve(rotParams(), xOrtho);
    const n = principalIndices(xtal);
    const lines = [
      `# ${APP_META.title} v${APP_META.version}`,
      `# ${APP_META.role}`,
      `# Licence: ${APP_META.license} (${APP_META.licenseUrl}). ${APP_META.licenseNote}`,
      `# Suggested citation: ${citationText()}`,
      `# Engine settings: ${settingsText}`,
      `# Crystal: ${xInfo.label}; principal indices ${n.map((v) => v.toFixed(4)).join(', ')}; thickness ${xtal.d} µm`,
      `# Section: Δn′ = ${xOrtho.dn.toFixed(5)}, Γ = ${xOrtho.gamma.toFixed(1)} nm; Z′ at ${xOrtho.slowAz.toFixed(1)}° from E at stage 0`,
      `# Plate: ${xPlate ? `${xPlate} nm, slow axis ${xPlateSign > 0 ? 'NE–SW' : 'NW–SE'}` : 'none'}; crossed polars`,
      '# brightness_Y = luminance relative to the white field under parallel polars',
      'stage_deg,brightness_Y,plate_effect,R,G,B,hex'
    ];
    const lin = [0, 0, 0];
    for (let s = 0; s < 360; s++) {
      const u = plateU(xOrtho.slowAz + s, xPlateSign);
      compLin(clut, xOrtho.gamma, u, lin);
      const rgb = lin.map((v) => enc.enc8(v));
      const eff = !xPlate || xExt.extinct ? '' : u > 0.05 ? 'adds' : u < -0.05 ? 'subtracts' : 'neutral';
      lines.push([s, Yof(s).toFixed(5), eff, ...rgb, toHex(rgb[0], rgb[1], rgb[2])].join(','));
    }
    const text = lines.join('\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    triggerDownload(url, 'stage_rotation.csv');
    setDialog({ kind: 'text', text, filename: 'stage_rotation.csv', note: '360 rows, 1° steps' });
  };

  const il = ILLUMINANTS.find((i) => i.id === eng.illuminant);
  const engineSummary = `${eng.illuminant === 'E' ? 'Equal-energy light' : il ? il.label : ''}, ${eng.colorSpace === 'adobe' ? 'Adobe RGB' : 'sRGB'}, ${eng.transfer === 'power' ? 'γ ' + eng.gamma.toFixed(2) : 'sRGB curve'}${nonStandard ? `, φ ${eng.phiDeg}°, τ ${eng.tauDeg}°` : ''}`;
  const figureSummary = `${exportBg === 'screen' ? 'Matches screen' : exportBg === 'light' ? 'White background' : 'Dark surround'}, ${exportScale}× PNG`;

  const tabs: { id: Tab; label: string }[] = [
    { id: 'chart', label: 'Charts' },
    { id: 'spherulite', label: 'Spherulite POM' },
    { id: 'crystal', label: 'Single crystal' },
    { id: 'matcher', label: 'Colour → Γ' },
    { id: 'methods', label: 'Methods & code' }
  ];
  const plateOptions = PLATE_OPTIONS.map((o) => ({ id: o.id, label: o.label }));
  const groups = ['Reference crystals', 'Minerals in thin section', 'Compensator plates'] as const;

  return {
    tab, setTab, wide, eng, setEng, upd, uiTheme, setUiTheme, exportBg, setExportBg, showFooter, setShowFooter,
    showCredit, setShowCredit, exportScale, setExportScale, exportCursor, setExportCursor, theme, exportTheme,
    specimenId, setSpecimenId, open, setOpen, flip, fontTick, setFontTick, chartType, setChartType, maxG,
    setMaxG, maxD, setMaxD, maxDn, setMaxDn, selG, setSelG, selD, setSelD, compMode, setCompMode, customPlate,
    setCustomPlate, showIso, setShowIso, showOrders, setShowOrders, show30, setShow30, minerals, setMinerals,
    sph, setSph, updSph, sphPlateMode, setSphPlateMode, sphCustomPlate, setSphCustomPlate, plateSign,
    setPlateSign, triplet, setTriplet, probeR, setProbeR, probeAz, setProbeAz, img, setImg, imgName, imgError,
    setImgName, obsA, setObsA, obsB, setObsB, slot, setSlot, sampleRad, setSampleRad, marks, setMarks,
    matchPlateMode, setMatchPlateMode, matchMax, setMatchMax, kL, setKL, knownMode, setKnownMode, knownD,
    setKnownD, knownDn, setKnownDn, imgCanvasRef, imgDataRef, xtal, setXtal, updX, stage, setStageRaw,
    setStage, NA, setNA, xPlateMode, setXPlateMode, xCustomPlate, setXCustomPlate, xPlateSign, setXPlateSign,
    showVib, setShowVib, showMela, setShowMela, playing, setPlaying, xPlate, codeLang, setCodeLang, copied,
    setCopied, dialog, setDialog, basis, enc, chartPlate, sphPlate, matchPlate, lutMax, lut, stdLut,
    nonStandard, colorAt, compColor, encLabel, settingsText, footer, aid, specimen, mineralObjs, chartParams,
    hasPlate, chartBase, drawChartFn, drawChartTopFn, drawWedgeFn, drawCurvesFn, onChartPointer, onChartKey,
    sphParams, sphBase, drawSphFn, drawSphTopFn, radialParams, radialBase, drawRadialFn, drawRadialTopFn,
    onSphPointer, probe, probeU, probeColor, matchColorAt, match, drawMatchFn, loadImageFile, onImagePointer,
    hexToRgb, exportPNG, exportChartPNG, exportChartSVG, exportCSV, code, onCopy, onDownloadCode, inspected,
    inspDn, selName, isML, loadSpecimen, setSpecimenThickness, hoverChart, hoverSph, exportSphPNG,
    exportRadialPNG, thumbDraws, activePreset, chartFit, sphFit, wideFit, fit300, fit220, fitRadial, xNeed,
    xLutMax, clut, xOrtho, xExt, xInfo, xFig, xTrace, xEquant, xParams, drawXtalFn, rotParams, drawRotFn,
    xThumbs, activeXtal, loadXtal, xNameAt, xItems, gammaSign, stageTo, nearestExtinction, xtalFit, xtalFitF,
    onXtalPointer, onXtalKey, hoverXtal, rotFit, onRotPointer, xtalShowOnChart, exportXtalPNG, exportRotPNG,
    exportRotCSV, il, engineSummary, figureSummary, tabs, plateOptions, groups
  };
}

export type Studio = ReturnType<typeof useStudio>;
