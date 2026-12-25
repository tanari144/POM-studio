// ============================================================================
// 18. INTERFACE STYLE — "crossed polars"
//     The chrome is strictly achromatic (neutral greys): between crossed polars the field is dark and
//     colour appears only where there is a crystal. Every colour on the page is computed interference
//     colour. Display face: Old Standard TT, modelled on 19th-century scientific printing (the
//     Michel-Lévy chart dates from 1888); everything else uses the device's system font.
//     The controls borrow the microscope’s own scales (the "Graduated" design, December 2026): sliders are engraved
//     scales with an index line, numbers sit in readout windows, the tabs are a turret switch and the
//     wedge carries an order scale with index marks at the lens.
// ============================================================================
export const DISPLAY = '"Old Standard TT","Century Schoolbook","Bodoni 72",Georgia,"Times New Roman",serif';
export const STYLE = `
@import url('https://fonts.googleapis.com/css2?family=Old+Standard+TT:ital,wght@0,400;0,700;1,400&display=swap');
.pom{--field:#141414;--bench:#1d1d1d;--bench2:#282828;--rule:#353535;--ink:#f2f2f2;--ash:#ababab;--dim:#939393;--inv:#141414;--engrave:var(--ash);--edge:#707070;--tabs-h:56px;
  background:var(--field);color:var(--ink);font:14px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
  min-height:100vh;display:flex;flex-direction:column;-webkit-font-smoothing:antialiased;-webkit-text-size-adjust:100%}
.pom[data-theme=light]{--field:#ffffff;--bench:#f5f5f5;--bench2:#ebebeb;--rule:#cfcfcf;--ink:#161616;--ash:#565656;--dim:#6b6b6b;--inv:#ffffff;--edge:#858585}
.pom *,.pom *::before,.pom *::after{box-sizing:border-box}
.pom-serif{font-family:${DISPLAY}}
.pom-num{font-variant-numeric:tabular-nums}
.pom-ash{color:var(--ash)}
.pom button,.pom select,.pom input{font:inherit}
.pom :focus-visible{outline:2px solid var(--ink);outline-offset:2px;border-radius:4px}
.pom a{color:inherit;text-underline-offset:3px}

.pom-top{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:16px 20px 0}
.pom-title{font-family:${DISPLAY};font-size:clamp(19px,2vw,24px);line-height:1.15;font-weight:700;margin:0}
.pom-by{font-size:12.5px;color:var(--ash);margin:4px 0 0}
.pom-head{min-width:0}
.pom-narrow-only{display:none}
/* phones: title beside the theme button, the short subtitle underneath at full width */
@media(max-width:620px){
  .pom-top{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 12px;align-items:start;padding-top:12px}
  .pom-head{display:contents}
  .pom-title{font-size:18px;line-height:1.2}
  .pom-by{grid-column:1/-1;grid-row:2;margin-top:5px}
  .pom-top>.pom-icon{grid-column:2;grid-row:1}
  .pom-wide-only{display:none}
  .pom-narrow-only{display:inline}
}
.pom-icon{appearance:none;display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;flex:none;border-radius:50%;border:1px solid var(--rule);background:none;color:var(--ink);cursor:pointer}
.pom-icon:hover{background:var(--bench2)}
.pom-tabs{position:sticky;top:0;z-index:20;display:flex;gap:0;overflow-x:auto;padding:10px 20px;background:var(--field);border-bottom:1px solid var(--rule);scrollbar-width:none}
.pom-tabs::-webkit-scrollbar{display:none}
.pom-tab{appearance:none;flex:none;background:none;border:1px solid var(--rule);border-left-width:0;color:var(--ash);font-size:14px;line-height:1.5;padding:6px 14px;cursor:pointer;white-space:nowrap}
.pom-tab:first-child{border-left-width:1px;border-radius:7px 0 0 7px}
.pom-tab:last-child{border-radius:0 7px 7px 0}
.pom-tab:hover{color:var(--ink);background:var(--bench)}
.pom-tab[aria-selected=true]{background:var(--ink);color:var(--inv);border-color:var(--ink);font-weight:600}
@media(max-width:700px){.pom-tabs{-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 36px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 36px),transparent);padding-right:36px}}

.pom-wedge{position:relative;margin:22px 20px 0;touch-action:none;cursor:ew-resize;user-select:none;-webkit-user-select:none;border-radius:3px}
.pom-wedge canvas{display:block;width:100%;height:60px;border-radius:3px}
.pom-wipe{animation:pom-wipe 1.2s cubic-bezier(.2,.7,.1,1) both}
@keyframes pom-wipe{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
.pom-lens{position:absolute;top:50%;width:76px;height:76px;margin:-38px 0 0 -38px;border-radius:50%;border:2px solid var(--ink);box-shadow:0 0 0 3px var(--field),0 10px 26px rgba(0,0,0,.5);pointer-events:none}
.pom-lens::before,.pom-lens::after{content:"";position:absolute;left:calc(50% - .5px);width:1px;height:11px;background:var(--ink)}
.pom-lens::before{top:-16px}
.pom-lens::after{bottom:-16px}
@media(max-width:560px){.pom-lens{width:58px;height:58px;margin:-29px 0 0 -29px}.pom-wedge canvas{height:48px}}
.pom-orders{position:relative;height:32px;margin:9px 20px 0;border-top:1px solid var(--engrave);font-family:${DISPLAY};font-size:16px;color:var(--ink)}
.pom-orders span{position:absolute;top:9px;transform:translateX(-50%)}
.pom-orders i{position:absolute;top:0;width:1px;height:10px;background:var(--engrave)}
.pom-read{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 28px;padding:2px 20px 14px;border-bottom:1px solid var(--rule)}
.pom-read h2{font-family:${DISPLAY};font-size:clamp(24px,2.8vw,32px);line-height:1.1;margin:0;font-weight:400;font-style:italic}
.pom-stats{display:flex;flex-wrap:wrap;align-items:center;gap:4px 22px;font-size:14px;color:var(--ash)}
.pom-stats b{color:var(--ink);font-family:${DISPLAY};font-size:17px;font-weight:400;font-variant-numeric:tabular-nums}

.pom-main{flex:1;display:grid;grid-template-columns:minmax(0,1fr)}
.pom-stage{order:1;padding:6px 20px 30px;min-width:0}
.pom-rail{order:2;border-top:1px solid var(--rule)}
.pom-main.one{grid-template-columns:minmax(0,1fr)}
/* narrow screens: figures and their settings alternate in one column (see App.tsx) */
.pom-flow{min-width:0}
.pom-flow>.pom-stage{padding-bottom:20px}
@media(min-width:1024px){
  .pom-main{grid-template-columns:330px minmax(0,1fr)}
  .pom-rail{order:0;border-top:0;position:sticky;top:var(--tabs-h);align-self:start;max-height:calc(100vh - var(--tabs-h));overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin}
  .pom-rail + .pom-stage{box-shadow:inset 1px 0 0 var(--rule)} /* a divider that takes no width: figures keep their size */
}
.pom-sec{border-bottom:1px solid var(--rule)}
.pom-sec-h{display:flex;align-items:center;gap:8px;padding:14px 20px}
.pom-sec-t{appearance:none;flex:1;display:flex;align-items:center;justify-content:space-between;gap:8px;background:none;border:0;padding:0;color:var(--ink);cursor:pointer;text-align:left}
.pom-sec-t span{font-family:${DISPLAY};font-size:17px;font-weight:700;line-height:1.2}
.pom-chev{transition:transform .18s;color:var(--ash)}
.pom-sec-t[aria-expanded=true] .pom-chev{transform:rotate(180deg)}
.pom-sec-sum{font-size:12.5px;color:var(--ash);padding:0 20px 14px;margin-top:-8px}
.pom-sec-b{padding:2px 20px 22px;display:grid;gap:15px}

.pom-lab{display:flex;align-items:center;gap:7px;font-size:13px;color:var(--ash)}
.pom-ftop{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:2px}
.pom-numbox{display:flex;align-items:baseline;gap:4px;font-size:13px;color:var(--ash)}
.pom-numbox input{width:78px;background:var(--bench);border:1px solid var(--edge);border-radius:4px;color:var(--ink);font-family:${DISPLAY};font-size:15px;font-variant-numeric:tabular-nums;text-align:right;padding:2px 7px;-moz-appearance:textfield}
.pom-numbox input::-webkit-outer-spin-button,.pom-numbox input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
.pom-numbox input:focus{outline:none;border-color:var(--ink)}
/* engraved scale: baseline, end mark, a major graduation every tenth and a minor one every fiftieth */
.pom-range{-webkit-appearance:none;appearance:none;display:block;width:100%;height:30px;background:none;cursor:pointer;margin:0}
.pom-range::-webkit-slider-runnable-track{height:14px;background:
  linear-gradient(var(--engrave),var(--engrave)) 0 100%/100% 1px no-repeat,
  linear-gradient(var(--engrave),var(--engrave)) 100% 100%/1px 10px no-repeat,
  repeating-linear-gradient(90deg,var(--engrave) 0 1px,transparent 1px 10%) 0 100%/100% 10px no-repeat,
  repeating-linear-gradient(90deg,var(--dim) 0 1px,transparent 1px 2%) 0 100%/100% 5px no-repeat}
.pom-range::-moz-range-track{height:14px;background:
  linear-gradient(var(--engrave),var(--engrave)) 0 100%/100% 1px no-repeat,
  linear-gradient(var(--engrave),var(--engrave)) 100% 100%/1px 10px no-repeat,
  repeating-linear-gradient(90deg,var(--engrave) 0 1px,transparent 1px 10%) 0 100%/100% 10px no-repeat,
  repeating-linear-gradient(90deg,var(--dim) 0 1px,transparent 1px 2%) 0 100%/100% 5px no-repeat}
/* index line with a knob */
.pom-range::-webkit-slider-thumb{-webkit-appearance:none;width:13px;height:24px;margin-top:-6px;border:0;border-radius:0;
  background:radial-gradient(circle at 50% 4.5px,var(--ink) 4.5px,transparent 5px),linear-gradient(90deg,transparent 5px,var(--ink) 5px 8px,transparent 8px)}
.pom-range::-moz-range-thumb{width:13px;height:24px;border:0;border-radius:0;
  background:radial-gradient(circle at 50% 4.5px,var(--ink) 4.5px,transparent 5px),linear-gradient(90deg,transparent 5px,var(--ink) 5px 8px,transparent 8px)}
.pom-hint{font-size:12px;color:var(--dim);margin-top:1px}
.pom-choice{display:grid;border:1px solid var(--rule);border-radius:6px;overflow:hidden}
.pom-choice button{appearance:none;background:none;border:0;border-left:1px solid var(--rule);color:var(--ash);font-size:13px;line-height:1.25;padding:7px 8px;cursor:pointer;text-align:center}
.pom-choice button:first-child{border-left:0}
.pom-choice button:hover{color:var(--ink);background:var(--bench)}
.pom-choice button[aria-checked=true]{background:var(--ink);color:var(--inv);font-weight:600;box-shadow:inset 0 -3px 0 var(--inv)}
.pom-choice small{display:block;font-size:11.5px;font-weight:400}
.pom-select{display:block;width:100%;background:var(--bench);border:1px solid var(--edge);border-radius:8px;color:var(--ink);font-size:13.5px;padding:8px 10px}
.pom-check{display:flex;align-items:center;gap:8px;font-size:13.5px;cursor:pointer}
.pom-check input{accent-color:var(--ink);width:15px;height:15px;flex:none;margin:0}
.pom-btn{appearance:none;display:inline-flex;align-items:center;gap:6px;border:1px solid var(--rule);background:none;color:var(--ink);border-radius:8px;font-size:13px;padding:7px 12px;cursor:pointer;white-space:nowrap}
.pom-btn:hover{background:var(--bench2)}
.pom-rail .pom-btn{white-space:normal;text-align:left}
.pom-btn[data-primary=true]{background:var(--ink);color:var(--inv);border-color:var(--ink);font-weight:600}
.pom-btn[data-primary=true]:hover{opacity:.88}
.pom-btn:disabled{opacity:.4;cursor:default}
.pom-chip{appearance:none;border:1px solid var(--rule);background:none;color:var(--ash);border-radius:999px;font-size:12.5px;padding:3px 10px;cursor:pointer}
.pom-chip:hover{color:var(--ink);border-color:var(--dim)}
.pom-chip[aria-pressed=true]{background:var(--ink);color:var(--inv);border-color:var(--ink)}

.pom-info{appearance:none;position:relative;display:inline-flex;align-items:center;justify-content:center;width:17px;height:17px;flex:none;padding:0;border-radius:50%;border:1px solid var(--rule);background:none;color:var(--ash);font-family:${DISPLAY};font-style:italic;font-weight:400;font-size:12.5px;line-height:1;cursor:pointer}
.pom-info::before{content:"";position:absolute;inset:-9px}
.pom-info:hover,.pom-info:focus-visible,.pom-info[aria-expanded=true]{background:var(--ink);border-color:var(--ink);color:var(--inv)}
.pom-pop{position:fixed;z-index:70;width:min(310px,calc(100vw - 20px));background:var(--bench);border:1px solid var(--rule);border-radius:10px;padding:13px 15px 9px;font-size:13px;line-height:1.5;color:var(--ink);box-shadow:0 14px 36px rgba(0,0,0,.4);animation:pom-fade .12s ease-out;text-align:left;font-style:normal;font-weight:400;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;letter-spacing:0;white-space:normal}
.pom-pop strong{display:block;font-family:${DISPLAY};font-size:17px;line-height:1.25;margin-bottom:5px}
.pom-pop p{margin:0 0 6px;color:var(--ash)}
@keyframes pom-fade{from{opacity:0;transform:translateY(-3px)}to{opacity:1;transform:none}}

.pom-alert{margin:0 0 12px;padding:8px 12px;border:1px solid var(--edge);border-left-width:3px;border-radius:4px;color:var(--ink);font-size:13.5px;line-height:1.5}
.pom-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 16px;margin:24px 0 10px}
.pom-h h3{font:inherit;margin:0}
.pom-h{display:flex;align-items:center;gap:9px;font-family:${DISPLAY};font-size:22px;line-height:1.2;font-weight:700;margin:0}
.pom-tools{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.pom-p{font-size:13.5px;color:var(--ash);margin:0 0 10px;max-width:74ch}
.pom-strip{display:flex;align-items:flex-start;gap:12px;overflow-x:auto;padding:3px 3px 12px}
.pom-strip::-webkit-scrollbar{height:6px}
.pom-strip::-webkit-scrollbar-thumb{background:var(--dim);border-radius:3px}
.pom-strip::-webkit-scrollbar-track{background:var(--bench2);border-radius:3px}
@supports not selector(::-webkit-scrollbar){.pom-strip{scrollbar-width:thin;scrollbar-color:var(--dim) var(--bench2)}}
.pom-grp{flex:none;align-self:flex-start;height:56px;writing-mode:vertical-rl;transform:rotate(180deg);text-align:center;font-size:11.5px;line-height:1.15;color:var(--ash);max-width:30px}
.pom-spec{appearance:none;flex:none;display:flex;flex-direction:column;align-items:stretch;width:112px;background:none;border:0;padding:0;color:var(--ink);text-align:left;cursor:pointer}
.pom-spec .sw{display:block;height:56px;border-radius:6px;border:1px solid var(--rule)}
.pom-spec canvas.sw{width:72px;height:72px;border:0;border-radius:50%;align-self:flex-start}
.pom-spec[aria-pressed=true] .sw{outline:2px solid var(--ink);outline-offset:2px}
.pom-spec .nm{display:block;font-size:13px;line-height:1.25;margin-top:7px}
.pom-spec .dn{display:block;font-size:12px;color:var(--ash);font-variant-numeric:tabular-nums}
.pom-card{background:var(--bench);border-radius:10px;padding:14px 16px;margin:4px 0 0}
.pom-card h4{font-family:${DISPLAY};font-size:19px;line-height:1.2;margin:0}
.pom-cells{display:grid;grid-template-columns:repeat(auto-fit,minmax(128px,1fr));column-gap:18px;border-top:1px solid var(--rule);margin-top:12px}
.pom-cell{padding:9px 0;border-bottom:1px solid var(--rule);font-size:14px;min-width:0}
.pom-cell span{display:block;font-size:12px;color:var(--ash)}
.pom-cell b{font-family:${DISPLAY};font-size:16.5px;font-weight:400;font-variant-numeric:tabular-nums}
.pom-sw3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.pom-sw3 .c{height:48px;border-radius:6px;border:1px solid var(--rule)}
.pom-sw3 span{display:block;font-size:12px;color:var(--ash);margin-top:5px}
.pom-sw3 b{display:block;font-family:${DISPLAY};font-size:16px;font-weight:400;font-variant-numeric:tabular-nums}
.pom-plot{position:relative}
.pom-plot canvas{display:block;width:100%;height:auto}
.pom-plot canvas.ov{position:absolute;left:0;top:0;pointer-events:none}
.pom-tip{position:absolute;z-index:5;pointer-events:none;background:var(--bench);border:1px solid var(--rule);border-radius:8px;padding:6px 9px;font-size:12px;line-height:1.4;white-space:nowrap;box-shadow:0 8px 20px rgba(0,0,0,.35);font-variant-numeric:tabular-nums}
.pom-tip i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px;vertical-align:-1px;border:1px solid var(--rule)}
.pom-note{display:flex;gap:8px;font-size:12.5px;color:var(--ash);background:var(--bench);border-radius:8px;padding:9px 11px}
.pom-drop{display:flex;align-items:center;justify-content:center;min-height:150px;border:1px dashed var(--dim);border-radius:10px;overflow:hidden;color:var(--ash);font-size:13.5px;text-align:center}
.pom-table{width:100%;border-collapse:collapse;font-size:13.5px}
.pom-table th{font-weight:500;color:var(--ash);text-align:left;padding:6px 12px 6px 0;border-bottom:1px solid var(--rule);white-space:nowrap}
.pom-table td{padding:9px 12px 9px 0;border-bottom:1px solid var(--rule);font-variant-numeric:tabular-nums}
.pom-link{appearance:none;background:none;border:0;padding:0;color:var(--ink);text-decoration:underline;text-underline-offset:3px;cursor:pointer;font-size:13px}
.pom-prose{max-width:70ch;font-size:15px;line-height:1.62}
.pom-prose h3{font-family:${DISPLAY};font-size:22px;line-height:1.25;margin:26px 0 8px}
.pom-prose p,.pom-prose li{color:var(--ash);margin:0 0 10px}
.pom-prose ul,.pom-prose ol{padding-left:20px;margin:0 0 10px}
.pom-prose em.eq{font-family:${DISPLAY};color:var(--ink);font-size:16px;white-space:nowrap}
@media(max-width:620px){.pom-prose em.eq-wrap{white-space:normal}.pom-prose em.eq-wrap>span{white-space:nowrap}}
.pom-code{background:var(--bench);border-radius:10px;padding:14px;font:12px/1.55 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;overflow:auto;max-height:440px;margin:0;color:var(--ink)}
.pom-shade{position:fixed;inset:0;z-index:80;background:rgba(0,0,0,.74);display:flex;align-items:center;justify-content:center;padding:16px}
.pom-dialog{background:var(--bench);border:1px solid var(--rule);border-radius:14px;width:100%;max-width:920px;max-height:90vh;overflow:auto;padding:18px}
.pom-foot{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px 20px;border-top:1px solid var(--rule);padding:14px 20px;font-size:12.5px;color:var(--ash)}
.pom-details summary{cursor:pointer;font-size:14px;color:var(--ash);padding:6px 0}
.pom-btnrow{display:flex;flex-wrap:wrap;gap:6px}
.pom-dl{display:grid;grid-template-columns:minmax(120px,max-content) minmax(0,1fr);gap:10px 22px;margin:0;max-width:92ch}
.pom-dl dt{font-family:${DISPLAY};font-size:16.5px;font-weight:700;line-height:1.35;color:var(--ink)}
.pom-dl dd{margin:0;font-size:14px;line-height:1.55;color:var(--ash);padding-bottom:10px;border-bottom:1px solid var(--rule)}
@media(max-width:620px){.pom-dl{grid-template-columns:minmax(0,1fr);gap:2px}.pom-dl dd{margin-bottom:10px}}
.pom-details summary:hover{color:var(--ink)}
@media(prefers-reduced-motion:reduce){.pom *{animation:none!important;transition:none!important}}
`;
