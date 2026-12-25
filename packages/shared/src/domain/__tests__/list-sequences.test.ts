import { describe, expect, it } from 'vitest';
import { coveredBy } from '../covered';
import { eachDimension, noAmounts, summedNeed, type Need } from '../need';
import { recalculatedLines } from '../recalculation';
import { reopenedNeed } from '../reopening';
import type { Quantity } from '../units';
import { openLine, type TestLine } from './product-lines';

type Random = (below: number) => number;

// A small fixed generator, so that a failing sequence can be run again.
const randomFrom = (seed: number): Random => {
  let state = seed;
  return (below) => {
    state = (state * 48_271) % 2_147_483_647;
    return state % below;
  };
};

const packs: ReadonlyArray<Quantity | null> = [
  null,
  { amount: 1, unit: 'kg' },
  { amount: 6, unit: 'pcs' },
];

const randomAmount = (random: Random): number | null =>
  random(2) === 0 ? null : (random(12) + 1) * [0.1, 1 / 3, 100, 250][random(4)]!;

const randomNeed = (random: Random): Need | null =>
  random(6) === 0 ? null : summedNeed([eachDimension(() => randomAmount(random))]);

const recalculated = (need: Need | null, lines: ReadonlyArray<TestLine>): Array<TestLine> => {
  const { kept, removed, added } = recalculatedLines(need, lines);
  expect(kept.length + removed.length).toBe(lines.length);
  return added === null ? kept : [...kept, openLine(added)];
};

const ticked = (line: TestLine, status: 'taken' | 'at_home', pack: Quantity | null): TestLine => ({
  ...line,
  status,
  covered: coveredBy(status, { need: line.need, customQuantity: null, pack }),
});

const reopened = (lines: ReadonlyArray<TestLine>, index: number): Array<TestLine> => {
  const line = lines[index]!;
  const open = lines.find(({ status }) => status === 'open');
  const combined: TestLine = {
    ...line,
    ...reopenedNeed(line, open),
    status: 'open',
    covered: noAmounts,
  };
  return lines
    .filter((other) => other !== open)
    .map((other) => (other === line ? combined : other));
};

const assertCovers = (need: Need | null, lines: ReadonlyArray<TestLine>): void => {
  const open = lines.filter(({ status }) => status === 'open');
  expect(open.length).toBeLessThanOrEqual(1);
  if (need === null) {
    expect(open).toEqual([]);
    expect(lines.filter((line) => line.status !== 'taken' || line.isNeeded)).toEqual([]);
    return;
  }
  const covered = summedNeed(lines.map((line) => line.covered));
  const openNeed = summedNeed(open.map((line) => line.need));
  for (const unit of ['g', 'ml', 'pcs'] as const) {
    const needed = need[unit] ?? 0;
    const held = covered[unit] ?? 0;
    expect(held + (openNeed[unit] ?? 0)).toBeGreaterThanOrEqual(needed - 1e-9);
    if (held >= needed) {
      expect(openNeed[unit]).toBeNull();
    }
  }
};

const seeds = Array.from({ length: 300 }, (_, index) => index + 1);

describe('any sequence of need changes, ticks and reopenings', () => {
  it.each(seeds)('stays consistent with seed %i', (seed) => {
    const random = randomFrom(seed);
    const pack = packs[random(packs.length)]!;
    let need: Need | null = null;
    let lines: Array<TestLine> = [];

    for (let step = 0; step < 40; step += 1) {
      const index = random(Math.max(lines.length, 1));
      const line = lines[index];
      const action = random(3);
      if (action === 0 || line === undefined) {
        need = randomNeed(random);
        lines = recalculated(need, lines);
      } else if (line.status === 'open') {
        lines[index] = ticked(line, random(2) === 0 ? 'taken' : 'at_home', pack);
      } else {
        lines = recalculated(need, reopened(lines, index));
      }

      assertCovers(need, lines);
      expect(recalculated(need, lines)).toEqual(lines);
    }
  });
});
