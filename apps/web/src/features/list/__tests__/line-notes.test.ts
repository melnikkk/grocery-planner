import { noAmounts } from '@grocery-planner/shared';
import { describe, expect, it } from 'vitest';
import { oneOffLine, productLine, storeA } from '@/test-support/shopping-list';
import { lineNotes } from '../line-notes';

const extra = { ...noAmounts, g: 250 };

describe('the notes of a line', () => {
  it('are in the order they are shown', () => {
    const line = productLine(
      1,
      'Butter',
      { g: 20 },
      { extra, brandNote: 'Salted', customQuantity: { amount: 30, unit: 'g' }, movedFrom: storeA },
    );

    expect(lineNotes(line)).toEqual([
      '30 g menu + 250 g extra',
      'Salted',
      'Edited · the menu needs 20 g',
      'Moved from Store A',
    ]);
  });

  it.each([
    ['is no longer needed', { isNeeded: false }, ['No longer needed']],
    ['only holds an extra', { isNeeded: false, extra }, []],
    [
      'only holds an extra, with a manual amount left over',
      { isNeeded: false, extra, customQuantity: { amount: 30, unit: 'g' as const } },
      [],
    ],
  ])('say what is true of a line that %s', (_case, overrides, expected) => {
    expect(lineNotes(productLine(1, 'Butter', {}, overrides))).toEqual(expected);
  });

  it('say only where a one-off item was moved from', () => {
    expect(lineNotes(oneOffLine(1, 'Napkins'))).toEqual([]);
    expect(lineNotes(oneOffLine(1, 'Napkins', { movedFrom: storeA }))).toEqual([
      'Moved from Store A',
    ]);
  });
});
