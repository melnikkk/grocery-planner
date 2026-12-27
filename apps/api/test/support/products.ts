import { productSchema, type Product } from '@grocery-planner/shared';
import type { Database } from '../../src/db/client';
import { products } from '../../src/db/schema';
import type { Agent } from './household-session';

export const productInput = (overrides: Record<string, unknown> = {}) => ({
  name: 'Pizza flour',
  unit: 'g',
  storeId: null,
  buyFresh: false,
  buyOften: false,
  pack: null,
  brandNote: null,
  ...overrides,
});

export const addProduct = (agent: Agent, overrides?: Record<string, unknown>) =>
  agent.post('/api/products').send(productInput(overrides));

export const addedProduct = async (
  agent: Agent,
  overrides?: Record<string, unknown>,
): Promise<Product> => productSchema.parse((await addProduct(agent, overrides)).body);

export const productsOf = async (agent: Agent): Promise<Array<Product>> =>
  productSchema.array().parse((await agent.get('/api/products')).body);

export const removeStarterProducts = async (database: Database): Promise<void> => {
  await database.delete(products);
};
