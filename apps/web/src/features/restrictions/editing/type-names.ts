import type { RestrictionType } from '@grocery-planner/shared';

export const typeNames: Readonly<Record<RestrictionType, string>> = {
  allergy: 'Allergy',
  dislike: 'Dislike',
};
