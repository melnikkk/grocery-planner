import { describe, expect, it } from 'vitest';
import { noAmounts, type Need } from '../need';
import { coveredBy } from '../covered';
import { recalculatedLines } from '../recalculation';
import type { Quantity } from '../units';
import { amounts, atHomeLine, openLine, takenLine, type TestLine } from './product-lines';

const kilo: Quantity = { amount: 1, unit: 'kg' };

const taken500 = takenLine(500);
const takenPack = takenLine(500, kilo);

const recalculated = (need: Partial<Need> | null, lines: ReadonlyArray<TestLine>) =>
  recalculatedLines(need === null ? null : amounts(need), lines);

const unchanged = (...lines: Array<TestLine>) => ({ kept: lines, removed: [], added: null });

describe('the worked examples of a changed plan', () => {
  it('keeps 500 g taken and adds 300 g when 800 g are needed', () => {
    expect(recalculated({ g: 800 }, [taken500])).toEqual({
      ...unchanged(taken500),
      added: amounts({ g: 300 }),
    });
  });

  it('stays taken without a new line when the pack covers 800 g', () => {
    expect(recalculated({ g: 800 }, [takenPack])).toEqual(
      unchanged({ ...takenPack, need: amounts({ g: 800 }) }),
    );
  });

  it('adds 200 g, in one more pack, when 1.2 kg are needed', () => {
    expect(recalculated({ g: 1200 }, [takenPack])).toEqual({
      ...unchanged({ ...takenPack, need: amounts({ g: 1000 }) }),
      added: amounts({ g: 200 }),
    });
  });

  it('keeps 500 g at home and adds 300 g', () => {
    const atHome = atHomeLine(500);

    expect(recalculated({ g: 800 }, [atHome])).toEqual({
      ...unchanged(atHome),
      added: amounts({ g: 300 }),
    });
  });

  it('removes a line that was not taken when nothing is needed', () => {
    const open = openLine({ g: 500 });

    expect(recalculated(null, [open])).toEqual({ kept: [], removed: [open], added: null });
  });
});

describe('a needed product', () => {
  it('gets an open line when it has none', () => {
    expect(recalculated({ g: 500 }, [])).toEqual({ ...unchanged(), added: amounts({ g: 500 }) });
  });

  it('updates its open line in place', () => {
    const open = openLine({ g: 500 });

    expect(recalculated({ g: 800 }, [open])).toEqual(
      unchanged({ ...open, need: amounts({ g: 800 }) }),
    );
  });

  it('gets an open line "to taste"', () => {
    expect(recalculated({}, [])).toEqual({ ...unchanged(), added: noAmounts });
  });

  it('loses its open line when everything is covered', () => {
    const open = openLine({ g: 300 });

    expect(recalculated({ g: 500 }, [taken500, open])).toEqual({
      kept: [taken500],
      removed: [open],
      added: null,
    });
  });

  it('hands the need to the oldest covering line first', () => {
    const older = atHomeLine(500);
    const newer = takenLine(300);

    expect(recalculated({ g: 600 }, [older, newer])).toEqual(
      unchanged(older, { ...newer, need: amounts({ g: 100 }) }),
    );
  });

  it('remembers what was bought while the need falls and rises again', () => {
    const lines = [takenLine(500), takenLine(300)];
    const [older, newer] = lines;

    const fallen = recalculated({ g: 200 }, lines);
    expect(fallen).toEqual(
      unchanged(
        { ...older!, need: amounts({ g: 200 }) },
        { ...newer!, need: amounts({ g: 300 }), isNeeded: false },
      ),
    );
    expect(recalculated({ g: 800 }, fallen.kept)).toEqual(unchanged(older!, newer!));
    expect(recalculated({ g: 900 }, fallen.kept)).toEqual({
      ...unchanged(older!, newer!),
      added: amounts({ g: 100 }),
    });
  });

  it('covers each dimension on its own', () => {
    const taken = takenLine(500);

    expect(recalculated({ g: 400, pcs: 2 }, [taken])).toEqual({
      ...unchanged({ ...taken, need: amounts({ g: 400 }) }),
      added: amounts({ pcs: 2 }),
    });
  });

  it('marks a line as no longer needed when the need changes its dimension', () => {
    expect(recalculated({ pcs: 2 }, [taken500])).toEqual({
      ...unchanged({ ...taken500, isNeeded: false }),
      added: amounts({ pcs: 2 }),
    });
  });

  it('counts the rounded up pieces of a taken line', () => {
    const open = openLine({ pcs: 2.5 });
    const taken: TestLine = {
      ...open,
      status: 'taken',
      covered: coveredBy('taken', {
        need: open.need,
        covered: noAmounts,
        customQuantity: null,
        isNeeded: true,
        extra: null,
        pack: null,
      }),
    };

    expect(recalculated({ pcs: 3 }, [taken]).added).toBeNull();
    expect(recalculated({ pcs: 3.5 }, [taken]).added).toEqual(amounts({ pcs: 0.5 }));
  });

  it('adds nothing for floating point noise', () => {
    const lines = [takenLine(0.1), takenLine(0.2)];

    expect(recalculated({ g: 0.3 }, lines)).toEqual(unchanged(...lines));
  });

  it('rounds the missing amount to 3 decimals', () => {
    expect(recalculated({ g: 0.3 }, [takenLine(0.1)]).added).toEqual(amounts({ g: 0.2 }));
  });

  it('keeps a line taken "to taste" and adds the amount that is needed now', () => {
    const taken = takenLine(null);

    expect(recalculated({ g: 200 }, [taken])).toEqual({
      ...unchanged(taken),
      added: amounts({ g: 200 }),
    });
  });

  it('shows no amounts on covering lines when it is only needed "to taste"', () => {
    expect(recalculated({}, [taken500, openLine({ g: 300 })])).toMatchObject({
      kept: [{ ...taken500, need: noAmounts }],
      added: null,
    });
  });

  it('shows the amounts again after "to taste"', () => {
    const { kept } = recalculated({}, [taken500]);

    expect(recalculated({ g: 500 }, kept)).toEqual(unchanged(taken500));
  });
});

describe('a product that is no longer needed', () => {
  it('keeps only the taken lines, with what they showed, and needs them again later', () => {
    const atHome = atHomeLine(200);
    const open = openLine({ g: 100 });

    const removed = recalculated(null, [taken500, atHome, open]);

    expect(removed).toEqual({
      kept: [{ ...taken500, isNeeded: false }],
      removed: [atHome, open],
      added: null,
    });
    expect(recalculated({ g: 500 }, removed.kept)).toEqual(unchanged(taken500));
  });

  it('needs a line taken "to taste" again as it is', () => {
    const taken = takenLine(null);
    const { kept } = recalculated(null, [taken]);

    expect(recalculated({ g: 200 }, kept).kept).toEqual([taken]);
  });
});
