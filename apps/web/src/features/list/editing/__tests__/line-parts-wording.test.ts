import { noAmounts } from '@grocery-planner/shared';
import { describe, expect, it } from 'vitest';
import { productLine } from '@/test-support/shopping-list';
import { partsWording } from '../line-parts-wording';

const extra = { ...noAmounts, g: 250 };

describe('the wording for the parts of a line', () => {
  it('tells the parts apart when a line has both', () => {
    const { menu, extra: more, removes } = partsWording(productLine(1, 'Butter', {}, { extra }));

    expect([menu.label, menu.title, menu.saved]).toEqual([
      'Change menu amount',
      'Menu amount of Butter',
      'The amount of Butter was saved',
    ]);
    expect([more.label, more.title, more.saved]).toEqual([
      'Change extra amount',
      'Extra amount of Butter',
      'The extra amount of Butter was saved',
    ]);
    expect(removes).toBe('extra');
  });

  it.each([
    ['menu part', {}, [true, false], null],
    ['extra', { isNeeded: false, extra }, [false, true], 'line'],
  ])('speaks of the amount of a line with only a %s', (_case, overrides, present, removed) => {
    const { menu, extra: more, removes } = partsWording(productLine(1, 'Butter', {}, overrides));

    expect([menu.isPresent, more.isPresent]).toEqual(present);
    expect([menu.label, more.label]).toEqual(['Change amount', 'Change amount']);
    expect(more.saved).toBe('The amount of Butter was saved');
    expect(removes).toBe(removed);
  });
});
