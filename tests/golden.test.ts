/**
 * Bit-for-bit regression against the verified v2.2.0 engine.
 * tests/fixtures/golden-v2.2.0.json holds the output of computeGolden() on the original
 * v2.2.0 source. Refactoring must not change a single number, colour or text it contains.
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

describe('engine output is identical to verified v2.2.0', () => {
  for (const key of Object.keys(golden)) {
    it(key, () => {
      expect(current[key]).toEqual((golden as Record<string, unknown>)[key]);
    });
  }
});
