import {
  restrictionTypes,
  type Eater,
  type Restriction,
  type RestrictionType,
} from '@grocery-planner/shared';

export interface FoodWarning {
  id: string;
  type: RestrictionType;
  text: string;
}

const textOf = (name: string, { type, product }: Restriction): string =>
  type === 'allergy' ? `${name}: allergy to ${product.name}` : `${name}: dislikes ${product.name}`;

// The allergies of everyone come before the dislikes.
export const foodWarningsFor = (
  eaters: ReadonlyArray<Eater>,
  productIds: ReadonlyArray<string>,
): Array<FoodWarning> =>
  restrictionTypes.flatMap((type) =>
    eaters.flatMap(({ name, restrictions }) =>
      restrictions
        .filter(
          (restriction) => restriction.type === type && productIds.includes(restriction.product.id),
        )
        .map((restriction) => ({ id: restriction.id, type, text: textOf(name, restriction) })),
    ),
  );
