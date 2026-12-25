import { AidSwatch } from '../render/chart';

/** Path differences offered as sample colours in the matcher. */
export const SAMPLE_GAMMAS = [150, 280, 450, 650, 800, 1000, 1201, 1728];

// ============================================================================
// 21. MAIN APPLICATION
// ============================================================================
export type Tab = 'chart' | 'spherulite' | 'crystal' | 'matcher' | 'methods';
export type PlateMode = 'none' | 'lambda530' | 'lambda551' | 'quarter147' | 'custom';
export const PLATE_OPTIONS: { id: PlateMode; label: string }[] = [
  { id: 'lambda530', label: 'Full-wave (first-order red / gypsum), 530 nm' },
  { id: 'lambda551', label: 'Full-wave, 551 nm (order-boundary value)' },
  { id: 'quarter147', label: 'Quarter-wave (mica), 147 nm' },
  { id: 'custom', label: 'Custom retardation' },
  { id: 'none', label: 'No compensator' }
];
export const plateValue = (m: PlateMode, custom: number) =>
  m === 'none' ? 0 : m === 'lambda530' ? 530 : m === 'lambda551' ? 551 : m === 'quarter147' ? 147 : custom;

export const NO_AID: AidSwatch[] = []; // stable placeholder: reserves the compensator-aid space in the base layer
export const CHART_W = 980;
export const CHART_H = 520;
export const SPH_W = 960;
export const SPH_H = 480;

export interface ExportDialogState {
  kind: 'image' | 'text';
  url?: string;
  text?: string;
  filename: string;
  note?: string;
}
