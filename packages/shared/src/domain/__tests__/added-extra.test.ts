import { describe, expect, it } from 'vitest';
import { withAddedExtra } from '../added-extra';
import { noAmounts } from '../need';
import type { Quantity } from '../units';
import {
  amounts,
  atHomeLine,
  extraOnlyLine,
  openLine,
  takenLine,
  ticked,
  type TestLine,
} from './product-lines';

const grams = (amount: number): Quantity => ({ amount, unit: 'g' });
const kilo: Quantity = { amount: 1, unit: 'kg' };

const newLine = (extra: Partial<TestLine['need']>) => ({ changed: [], added: amounts(extra) });

describe('adding an extra', () => {
  it('gets a new line for a product that is not on the list', () => {
    expect(withAddedExtra(grams(250), [])).toEqual(newLine({ g: 250 }));
    expect(withAddedExtra(null, [])).toEqual(newLine({}));
  });

  it('joins the open line', () => {
    const open = openLine({ g: 20 });

    expect(withAddedExtra(grams(250), [open])).toEqual({
      changed: [{ ...open, extra: amounts({ g: 250 }) }],
      added: null,
    });
  });

  it('adds up with the extra the line already has', () => {
    const open = extraOnlyLine({ g: 250 });

    expect(withAddedExtra({ amount: 1, unit: 'kg' }, [open]).changed).toEqual([
      { ...open, extra: amounts({ g: 1250 }) },
    ]);
    expect(withAddedExtra(null, [open]).changed).toEqual([open]);
  });

  it('keeps another unit beside the menu amount', () => {
    const open = openLine({ g: 20 });

    expect(withAddedExtra({ amount: 2, unit: 'pcs' }, [open]).changed).toEqual([
      { ...open, extra: amounts({ pcs: 2 }) },
    ]);
  });

  it.each([takenLine(20), atHomeLine(20)])('gets a new line beside a covering one', (line) => {
    expect(withAddedExtra(grams(250), [line])).toEqual(newLine({ g: 250 }));
  });

  it('is absorbed by what was bought to spare', () => {
    const taken = takenLine(500, kilo);

    expect(withAddedExtra(grams(250), [taken])).toEqual({
      changed: [{ ...taken, extra: amounts({ g: 250 }) }],
      added: null,
    });
  });

  it('fills the covering lines oldest first and puts the rest on the open line', () => {
    const older = takenLine(500, kilo);
    const newer = takenLine(900, kilo);
    const open = openLine({ g: 100 });

    expect(withAddedExtra(grams(700), [older, newer, open])).toEqual({
      changed: [
        { ...older, extra: amounts({ g: 500 }) },
        { ...newer, extra: amounts({ g: 100 }) },
        { ...open, extra: amounts({ g: 100 }) },
      ],
      added: null,
    });
  });

  it('has to spare only what neither the menu nor the extra uses', () => {
    const taken = { ...takenLine(500, kilo), extra: amounts({ g: 200 }) };

    expect(withAddedExtra(grams(400), [taken])).toEqual({
      changed: [{ ...taken, extra: amounts({ g: 500 }) }],
      added: amounts({ g: 100 }),
    });
  });

  it.each([
    [500, 800],
    [800, 500],
  ])('has nothing to spare when %i g were needed and %i g entered by hand', (need, custom) => {
    const taken = {
      ...takenLine(need),
      customQuantity: grams(custom),
      covered: amounts({ g: 800 }),
    };

    expect(withAddedExtra(grams(250), [taken])).toEqual(newLine({ g: 250 }));
  });

  it('spares everything on a line the menu no longer needs, which then shows no menu amount', () => {
    const unneeded = { ...takenLine(500), isNeeded: false };

    expect(withAddedExtra(grams(200), [unneeded]).changed).toEqual([
      { ...unneeded, need: noAmounts, extra: amounts({ g: 200 }) },
    ]);
  });

  it('without an amount goes to the open line, else to the oldest covering one', () => {
    const older = takenLine(500);
    const newer = atHomeLine(200);
    const open = openLine({ g: 100 });

    expect(withAddedExtra(null, [older, newer, open])).toEqual({
      changed: [{ ...open, extra: noAmounts }],
      added: null,
    });
    expect(withAddedExtra(null, [older, newer])).toEqual({
      changed: [{ ...older, extra: noAmounts }],
      added: null,
    });
  });

  it('gets a new line beside one taken "to taste"', () => {
    expect(withAddedExtra(grams(250), [takenLine(null)])).toEqual(newLine({ g: 250 }));
  });

  it('covers only itself when ticked', () => {
    expect(ticked(extraOnlyLine({ g: 250 }), 'at_home').covered).toEqual(amounts({ g: 250 }));
  });
});
