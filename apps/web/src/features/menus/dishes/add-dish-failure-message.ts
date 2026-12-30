import { saveFailureMessage } from '@/shared/api/save-failure-message';

export const addDishFailureMessage = (error: unknown): string =>
  saveFailureMessage(error, {
    NOT_FOUND: 'Not saved. This menu was deleted.',
    RECIPE_NOT_FOUND: 'Not saved. This recipe was deleted.',
    DAY_OUTSIDE_MENU: 'Not saved. That day is no longer in the menu.',
  });
