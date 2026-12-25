/**
 * Regression against the verified v2.2.0 engine.
 * tests/fixtures/golden-v2.2.0.json holds the output of computeGolden() on the original
 * v2.2.0 source. Every colour (hex), name and other text must be identical, and every number
 * must agree to 10 significant digits.
 *
 * Why not bit for bit: Math.sin, Math.cos and friends may differ in the last binary digit
 * between processors (for example Apple silicon and the Intel/AMD machines GitHub uses), so
 * angles can differ around the 16th significant digit. That is a billion times smaller than
 * anything that could change a displayed colour, value or figure, which this test still catches.
 */
import { describe, expect, it } from 'vitest';
import golden from './fixtures/golden-v2.2.0.json';
import { computeGolden } from './golden/compute';
import * as spectral from '../src/engine/spectral';
import * as encode from '../src/engine/encode';
import * as order from '../src/engine/order';
import * as matcher from '../src/engine/matcher';
import * as colourName from '../src/engine/colourName';
import * as minerals from '../src/data/minerals';
import * as specimens from '../src/data/specimens';
import * as spherulite from '../src/spherulite/model';
import * as optics from '../src/crystal/optics';
import * as presets from '../src/crystal/presets';
import * as interpret from '../src/crystal/interpret';

const engine = { ...spectral, ...encode, ...order, ...matcher, ...colourName, ...minerals, ...specimens, ...spherulite, ...optics, ...presets, ...interpret };

const current = JSON.parse(JSON.stringify(computeGolden(engine)));

/** Numbers agree if they differ by at most 1e-10 of their size (at least 1e-10 absolute). */
const REL_TOL = 1e-10;

/** Lists every place where `actual` differs from `expected` (paths like crystals[3].cono[12].hex). */
function differences(actual: unknown, expected: unknown, path: string, out: string[]) {
  if (out.length >= 20) return;
  if (typeof expected === 'number' && typeof actual === 'number') {
    if (Math.abs(actual - expected) > REL_TOL * Math.max(1, Math.abs(actual), Math.abs(expected)))
      out.push(`${path}: expected ${expected}, got ${actual}`);
    return;
  }
  if (Array.isArray(expected)) {
    if (!Array.isArray(actual) || actual.length !== expected.length) {
      out.push(`${path}: expected an array of ${expected.length}, got ${Array.isArray(actual) ? actual.length : typeof actual}`);
      return;
    }
    expected.forEach((e, i) => differences(actual[i], e, `${path}[${i}]`, out));
    return;
  }
  if (expected && typeof expected === 'object') {
    if (!actual || typeof actual !== 'object' || Array.isArray(actual)) {
      out.push(`${path}: expected an object, got ${JSON.stringify(actual)}`);
      return;
    }
    const a = actual as Record<string, unknown>;
    const e = expected as Record<string, unknown>;
    const keys = new Set([...Object.keys(a), ...Object.keys(e)]);
    for (const k of keys) differences(a[k], e[k], `${path}.${k}`, out);
    return;
  }
  // strings (colours, names, labels), booleans and null must be identical
  if (actual !== expected) out.push(`${path}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}

describe('engine output is identical to verified v2.2.0', () => {
  for (const key of Object.keys(golden)) {
    it(key, () => {
      const diffs: string[] = [];
      differences(current[key], (golden as Record<string, unknown>)[key], key, diffs);
      expect(diffs).toEqual([]);
    });
  }

  it('the comparison itself catches a one-level colour change and a small numeric change', () => {
    const d: string[] = [];
    differences({ hex: '#5600A4', g: 551.0000001 }, { hex: '#5600A3', g: 551 }, 'x', d);
    expect(d).toHaveLength(2);
    const ok: string[] = [];
    differences({ a: 0.6427876096865391 }, { a: 0.6427876096865393 }, 'x', ok);
    expect(ok).toEqual([]);
  });
});
