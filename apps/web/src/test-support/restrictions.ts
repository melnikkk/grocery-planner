import type { Eater, Product, Restriction } from '@grocery-planner/shared';

export const restrictionTo = (
  { id, name }: Pick<Product, 'id' | 'name'>,
  type: Restriction['type'],
): Restriction => ({
  id: id.replace(/^.{8}/, type === 'allergy' ? 'aaaaaaaa' : 'dddddddd'),
  product: { id, name },
  type,
});

export const eater = (
  number: number,
  name: string,
  restrictions: Array<Restriction> = [],
): Eater => ({
  kind: 'person',
  id: `77777777-7777-4777-8777-77777777777${number}`,
  name,
  restrictions,
});
