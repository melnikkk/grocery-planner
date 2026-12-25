import { describe, expect, it } from 'vitest';
import { listPlacementOf } from '../list-placement';

describe('listPlacementOf', () => {
  it.each([
    [false, 'a-store', { group: 'store', storeId: 'a-store' }],
    [false, null, { group: 'any', storeId: null }],
    [true, 'a-store', { group: 'fresh', storeId: null }],
    [true, null, { group: 'fresh', storeId: null }],
  ])('places buy fresh %s with store %s', (buyFresh, storeId, placement) => {
    expect(listPlacementOf({ buyFresh, storeId })).toEqual(placement);
  });
});
