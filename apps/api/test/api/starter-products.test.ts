import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { demoUser } from '@grocery-planner/shared';
import { seedDevelopmentData } from '../../src/db/seed';
import { starterProducts } from '../../src/db/starter-products';
import { resetAuthTables } from '../support/auth-flow';
import { cleoEmail, deleteThrough, signInAs, type Agent } from '../support/household-session';
import { productInput, productsOf } from '../support/products';
import { createTestApp } from '../support/test-app';

const { app, database, close } = createTestApp({ databaseUrl: inject('testDatabaseUrl') });

let ana: Agent;

beforeEach(async () => {
  await resetAuthTables(database);
  await seedDevelopmentData(database);
  ana = await signInAs(app, demoUser.email);
});
afterAll(close);

const byName = (first: { name: string }, second: { name: string }): number =>
  first.name < second.name ? -1 : 1;

describe('the products of a new household', () => {
  it('are the starter products, with only a name and a unit', async () => {
    const products = await productsOf(ana);

    expect(products.map(({ id: _id, ...fields }) => fields).toSorted(byName)).toEqual(
      starterProducts.map((product) => productInput(product)).toSorted(byName),
    );
  });

  it('belong to that household alone', async () => {
    const [first, second] = await productsOf(ana);
    const cleo = await signInAs(app, cleoEmail);
    const theirs = await productsOf(cleo);

    await ana.put(`/api/products/${first?.id}`).send(productInput({ name: 'Renamed' }));
    await deleteThrough(ana, `/api/products/${second?.id}`);

    expect(await productsOf(ana)).toHaveLength(starterProducts.length - 1);
    expect(await productsOf(cleo)).toEqual(theirs);
  });

  it('do not come back after they are deleted', async () => {
    const [first] = await productsOf(ana);
    await deleteThrough(ana, `/api/products/${first?.id}`);

    await seedDevelopmentData(database);
    const again = await signInAs(app, demoUser.email);

    expect((await productsOf(again)).map((product) => product.id)).not.toContain(first?.id);
    expect(await productsOf(again)).toHaveLength(starterProducts.length - 1);
  });
});
