import { describe, expect, it } from 'vitest';
import { withAddedExtra } from '../added-extra';
import { quantityNeed } from '../counted-need';
import { coveredForMenu } from '../covered';
import { eachDimension, noAmounts, summedNeed, type Need } from '../need';
import { recalculatedLines } from '../recalculation';
import { reopenedNeed } from '../reopening';
import type { Quantity } from '../units';
import { extraOnlyLine, openLine, ticked, type TestLine } from './product-lines';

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

const randomQuantity = (random: Random): Quantity | null => {
  const amount = randomAmount(random);
  return amount === null
    ? null
    : { amount, unit: (['g', 'ml', 'pcs', 'pack'] as const)[random(4)]! };
};

const totalExtra = (lines: ReadonlyArray<TestLine>): Need =>
  summedNeed(lines.flatMap(({ extra }) => extra ?? []));

const recalculated = (need: Need | null, lines: ReadonlyArray<TestLine>): Array<TestLine> => {
  const { kept, removed, added } = recalculatedLines(need, lines);
  expect(kept.length + removed.length).toBe(lines.length);
  expect(removed.filter(({ extra }) => extra !== null)).toEqual([]);
  expect(totalExtra(kept)).toEqual(totalExtra(lines));
  return added === null ? kept : [...kept, openLine(added)];
};

const withExtraOf = (
  quantity: Quantity | null,
  lines: ReadonlyArray<TestLine>,
): Array<TestLine> => {
  const covering = lines.filter(({ status }) => status !== 'open');
  const open = lines.find(({ status }) => status === 'open');
  const originals = open === undefined ? covering : [...covering, open];
  const { changed, added } = withAddedExtra(
    quantity,
    originals.map((line, index) => ({ ...line, index })),
  );
  const saved = lines.map((line) => {
    const change = changed.find(({ index }) => originals[index] === line);
    if (change === undefined) {
      return line;
    }
    const { index: _index, ...changedLine } = change;
    return changedLine;
  });
  const result = added === null ? saved : [...saved, extraOnlyLine(added)];
  expect(totalExtra(result)).toEqual(summedNeed([totalExtra(lines), quantityNeed(quantity)]));
  expect(result.some(({ extra }) => extra !== null)).toBe(true);
  return result;
};

// Only an open line lets its extra be changed or removed.
const withChangedExtra = (
  quantity: Quantity | null | undefined,
  lines: ReadonlyArray<TestLine>,
  line: TestLine,
): Array<TestLine> => {
  if (quantity !== undefined) {
    return lines.map((other) =>
      other === line ? { ...line, extra: quantityNeed(quantity) } : other,
    );
  }
  return lines.flatMap((other) => {
    if (other !== line) {
      return other;
    }
    return line.isNeeded ? { ...line, extra: null } : [];
  });
};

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
  for (const line of lines) {
    if (!line.isNeeded && line.extra !== null) {
      expect(line.need).toEqual(noAmounts);
    }
  }
  if (need === null) {
    expect(lines.filter((line) => line.isNeeded)).toEqual([]);
    expect(lines.filter((line) => line.status !== 'taken' && line.extra === null)).toEqual([]);
    return;
  }
  const covered = summedNeed(lines.map(coveredForMenu));
  const openNeed = summedNeed(open.map((line) => line.need));
  for (const unit of ['g', 'ml', 'pcs', 'pack'] as const) {
    const needed = need[unit] ?? 0;
    const held = covered[unit] ?? 0;
    expect(held + (openNeed[unit] ?? 0)).toBeGreaterThanOrEqual(needed - 1e-9);
    if (held >= needed) {
      expect(openNeed[unit]).toBeNull();
    }
  }
};

const seeds = Array.from({ length: 300 }, (_, index) => index + 1);

describe('any sequence of need changes, extras, ticks and reopenings', () => {
  it.each(seeds)('stays consistent with seed %i', (seed) => {
    const random = randomFrom(seed);
    const pack = packs[random(packs.length)]!;
    let need: Need | null = null;
    let lines: Array<TestLine> = [];

    for (let step = 0; step < 40; step += 1) {
      const index = random(Math.max(lines.length, 1));
      const line = lines[index];
      const action = random(5);
      if (action === 0) {
        lines = withExtraOf(randomQuantity(random), lines);
        expect(recalculated(need, lines)).toEqual(lines);
      } else if (action === 1 || line === undefined) {
        need = randomNeed(random);
        lines = recalculated(need, lines);
      } else if (line.status === 'open' && action === 2 && line.extra !== null) {
        const quantity = random(2) === 0 ? undefined : randomQuantity(random);
        lines = recalculated(need, withChangedExtra(quantity, lines, line));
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
