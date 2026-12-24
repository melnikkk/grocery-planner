import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { starterProducts } from '../starter-products';

const document = readFileSync(
  new URL('../../../../../docs/STARTER_PRODUCTS.md', import.meta.url),
  'utf8',
);

const documented = document
  .split('\n')
  .filter((line) => line.startsWith('|') && !/^\| (Product|-)/.test(line))
  .map((line) => {
    const [, name = '', unit = ''] = line.split('|').map((cell) => cell.trim());
    return { name, unit };
  });

describe('starterProducts', () => {
  it('matches the 120 products in docs/STARTER_PRODUCTS.md', () => {
    expect(documented).toHaveLength(120);
    expect(starterProducts).toEqual(documented);
  });

  it('has no name twice, whatever the case', () => {
    const names = new Set(starterProducts.map(({ name }) => name.toLowerCase()));
    expect(names.size).toBe(starterProducts.length);
  });
});
