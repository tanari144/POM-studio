/**
 * Bit-for-bit regression against the verified v2.2.0 engine.
 * tests/fixtures/golden-v2.2.0.json holds the output of computeGolden() on the original
 * v2.2.0 source. Refactoring must not change a single number, colour or text it contains.
 */
import { describe, expect, it } from 'vitest';
import golden from './fixtures/golden-v2.2.0.json';
import { computeGolden } from './golden/compute';
import * as engine from '../first_principles_michel_levy_spherulite_pom_studio';

const current = JSON.parse(JSON.stringify(computeGolden(engine)));

describe('engine output is identical to verified v2.2.0', () => {
  for (const key of Object.keys(golden)) {
    it(key, () => {
      expect(current[key]).toEqual((golden as Record<string, unknown>)[key]);
    });
  }
});
