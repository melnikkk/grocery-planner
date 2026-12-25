export const listGroups = ['store', 'fresh', 'any'] as const;

type ListPlacement =
  | { group: 'store'; storeId: string }
  | { group: 'fresh' | 'any'; storeId: null };

export const listPlacementOf = ({
  buyFresh,
  storeId,
}: {
  buyFresh: boolean;
  storeId: string | null;
}): ListPlacement => {
  if (buyFresh) {
    return { group: 'fresh', storeId: null };
  }
  return storeId === null ? { group: 'any', storeId } : { group: 'store', storeId };
};
