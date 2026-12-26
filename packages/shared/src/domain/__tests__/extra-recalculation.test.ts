import { describe, expect, it } from 'vitest';
import { withAddedExtra } from '../added-extra';
import { noAmounts, type Need } from '../need';
import { recalculatedLines } from '../recalculation';
import { amounts, atHomeLine, extraOnlyLine, openLine, takenLine, ticked } from './product-lines';
import type { TestLine } from './product-lines';

const recalculated = (need: Partial<Need> | null, lines: ReadonlyArray<TestLine>) =>
  recalculatedLines(need === null ? null : amounts(need), lines);

const unchanged = (...lines: Array<TestLine>) => ({ kept: lines, removed: [], added: null });

const extra250 = extraOnlyLine({ g: 250 });
const openBoth: TestLine = { ...openLine({ g: 20 }), extra: amounts({ g: 250 }) };
const onlyExtra: TestLine = { ...openBoth, need: noAmounts, isNeeded: false };

describe('a line with an extra', () => {
  it('has only its menu part recalculated', () => {
    expect(recalculated({ g: 50 }, [openBoth])).toEqual(
      unchanged({ ...openBoth, need: amounts({ g: 50 }) }),
    );
  });

  it('keeps the extra when the menu no longer needs the product', () => {
    expect(recalculated(null, [openBoth])).toEqual(unchanged(onlyExtra));
  });

  it.each(['taken', 'at_home'] as const)(
    'adds what a %s line lacks beside the open extra, and leaves the extra when not needed',
    (status) => {
      const covering = ticked(openLine({ g: 20 }), status);

      expect(recalculated({ g: 50 }, [covering, extra250]).kept).toEqual([
        covering,
        { ...extra250, need: amounts({ g: 30 }), isNeeded: true },
      ]);
      // As before, only a taken line outlives the need without an extra.
      expect(recalculated(null, [covering, extra250]).kept).toEqual(
        status === 'taken' ? [{ ...covering, isNeeded: false }, extra250] : [extra250],
      );
    },
  );

  it('recalculates each dimension of the menu part beside the extra', () => {
    const mixed = { ...openBoth, extra: amounts({ pcs: 2 }) };

    expect(recalculated({ g: 50 }, [mixed])).toEqual(
      unchanged({ ...mixed, need: amounts({ g: 50 }) }),
    );
  });

  it('is needed "to taste" beside its extra', () => {
    expect(recalculated({}, [extra250])).toEqual(unchanged({ ...extra250, isNeeded: true }));
  });

  it('keeps an extra at home when the menu no longer needs the product', () => {
    const atHome = ticked(openBoth, 'at_home');

    expect(recalculated(null, [atHome])).toEqual(
      unchanged({ ...atHome, need: noAmounts, isNeeded: false }),
    );
  });

  it('is needed by the menu again', () => {
    expect(recalculated({ g: 20 }, [onlyExtra])).toEqual(unchanged(openBoth));
  });

  it('stays open when what was bought covers the menu', () => {
    expect(recalculated({ g: 20 }, [takenLine(20), openBoth])).toEqual(
      unchanged(takenLine(20), onlyExtra),
    );
  });

  it('covers the menu only with what its extra leaves', () => {
    const taken = ticked(openBoth, 'taken');

    expect(recalculated({ g: 50 }, [taken])).toEqual({
      ...unchanged(taken),
      added: amounts({ g: 30 }),
    });
  });

  it('never covers the menu with an extra that was bought for itself', () => {
    const taken = ticked(extra250, 'taken');

    expect(recalculated({ g: 100 }, [taken])).toEqual({
      ...unchanged(taken),
      added: amounts({ g: 100 }),
    });
  });

  it('adds no open line to taste beside a covering one', () => {
    expect(recalculated({}, [ticked(extra250, 'taken')]).added).toBeNull();
  });

  it('stays needed to taste after an extra without an amount', () => {
    const { changed } = withAddedExtra(null, [takenLine(null)]);

    expect(recalculated({ g: 200 }, changed).kept).toEqual(changed);
  });

  it('absorbs an extra into the pack, and asks for more when the menu rises', () => {
    const kilo = { amount: 1, unit: 'kg' } as const;
    const { changed } = withAddedExtra({ amount: 250, unit: 'g' }, [takenLine(500, kilo)]);

    expect(recalculated({ g: 900 }, changed).added).toEqual(amounts({ g: 150 }));
  });

  it('adds nothing for an extra without an amount at home', () => {
    const atHome: TestLine = { ...atHomeLine(100), extra: noAmounts };

    expect(recalculated({ g: 100 }, [atHome])).toEqual(unchanged(atHome));
  });
});
