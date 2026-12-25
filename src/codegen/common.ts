import { XtalParams } from '../crystal/optics';
import { EngineSettings } from '../engine/spectral';
import { SpheruliteParams } from '../spherulite/model';

// ============================================================================
// 17. STANDALONE PYTHON / MATLAB GENERATORS (synchronised with the current settings)
// ============================================================================
export interface CodeParams {
  eng: EngineSettings;
  maxG: number;
  maxD: number;
  maxDn: number;
  sph: SpheruliteParams;
  plateNm: number;
  plateSign: 1 | -1;
  xtal?: { p: XtalParams; stage: number; NA: number; plateNm: number; plateSign: 1 | -1 };
}

export const fmtArr = (a: number[], perLine = 8, indent = '    ') => {
  const lines: string[] = [];
  for (let i = 0; i < a.length; i += perLine) lines.push(indent + a.slice(i, i + perLine).map((v) => String(v)).join(', '));
  return lines.join(',\n');
};
export const matArr = (a: number[], perLine = 8, indent = '    ') => {
  const lines: string[] = [];
  for (let i = 0; i < a.length; i += perLine) lines.push(indent + a.slice(i, i + perLine).map((v) => String(v)).join(' '));
  return lines.join(' ...\n');
};
