import { describe, expect, it } from 'vitest';
import type { MenuSummary } from '@grocery-planner/shared';
import { menuToShop } from '../menu-to-shop';

const menuOf = (id: string, ended = false): MenuSummary => ({
  id,
  startDate: '2026-12-24',
  endDate: '2026-12-31',
  ended,
  current: false,
});

// Newest first by start date, as the server lists them.
const menus = [menuOf('later'), menuOf('sooner'), menuOf('past', true)];

describe('the menu to shop for', () => {
  it('is the one used last until it ends', () => {
    expect(menuToShop(menus, 'later')?.id).toBe('later');
  });

  it.each([null, 'past', 'deleted'])(
    'is the one not ended that starts first when the last used is %s',
    (lastUsedId) => {
      expect(menuToShop(menus, lastUsedId)?.id).toBe('sooner');
    },
  );

  it('is the newest one when every menu has ended', () => {
    const ended = [menuOf('newest', true), menuOf('oldest', true)];

    expect(menuToShop(ended, 'oldest')?.id).toBe('newest');
  });

  it('is none without menus', () => {
    expect(menuToShop([], 'deleted')).toBeUndefined();
  });
});
