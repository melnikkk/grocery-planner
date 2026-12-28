import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import {
  demoUser,
  memberSchema,
  type EaterRef,
  type Person,
  type Product,
} from '@grocery-planner/shared';
import { seedDevelopmentData } from '../../src/db/seed';
import { createEventBus } from '../../src/platform/event-bus';
import { resetAuthTables } from '../support/auth-flow';
import {
  benEmail,
  changedFrame,
  cleoEmail,
  codeOf,
  deleteThrough,
  signInAs,
  unknownId,
  watchEvents,
  type Agent,
} from '../support/household-session';
import { addedRecipe } from '../support/menus';
import { addedProduct, productInput, productsOf, removeStarterProducts } from '../support/products';
import {
  addedPerson,
  addedRestriction,
  addPerson,
  eaterNamed,
  eatersOf,
  restrict,
} from '../support/restrictions';
import { createTestApp } from '../support/test-app';

const events = createEventBus();
const { app, database, close } = createTestApp({
  databaseUrl: inject('testDatabaseUrl'),
  events,
});

const asEater = ({ id }: Person): EaterRef => ({ kind: 'person', id });

const rename = (agent: Agent, id: string, name: string) =>
  agent.put(`/api/people/${id}`).send({ name });

const removePerson = (agent: Agent, id: string) => deleteThrough(agent, `/api/people/${id}`);

const changeType = (agent: Agent, id: string, type: string) =>
  agent.patch(`/api/restrictions/${id}`).send({ type });

const removeRestriction = (agent: Agent, id: string) =>
  deleteThrough(agent, `/api/restrictions/${id}`);

let ana: Agent;
let peanuts: Product;

beforeEach(async () => {
  events.closeAll();
  await resetAuthTables(database);
  await seedDevelopmentData(database);
  await removeStarterProducts(database);
  ana = await signInAs(app, demoUser.email);
  peanuts = await addedProduct(ana, { name: 'Peanuts' });
});
afterAll(async () => {
  events.closeAll();
  await close();
});

describe('GET /api/people', () => {
  it('lists every member, then the people who do not use the app', async () => {
    const mia = await addedPerson(ana, 'Mia');
    const leo = await addedPerson(ana, 'Leo');

    expect(await eatersOf(ana)).toEqual([
      expect.objectContaining({ kind: 'member', name: 'Ana Alder', restrictions: [] }),
      expect.objectContaining({ kind: 'member', name: 'Ben Alder', restrictions: [] }),
      { kind: 'person', ...mia, restrictions: [] },
      { kind: 'person', ...leo, restrictions: [] },
    ]);
  });

  it('names a member who has not signed in yet by the email', async () => {
    await ana.post('/api/members').send({ email: 'new@example.com' }).expect(201);

    expect((await eatersOf(ana)).map(({ name }) => name)).toContain('new@example.com');
  });

  it('shows the same to every member and nothing of it to another household', async () => {
    const mia = await addedPerson(ana, 'Mia');
    await restrict(ana, asEater(mia), peanuts);

    expect(await eatersOf(await signInAs(app, benEmail))).toEqual(await eatersOf(ana));
    expect((await eatersOf(await signInAs(app, cleoEmail))).map(({ name }) => name)).toEqual([
      'Cleo Birch',
      'Dan Birch',
    ]);
  });
});

describe('people who do not use the app', () => {
  it('need only a name, and do not become members', async () => {
    const response = await addPerson(ana, ' Mia ');

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ id: expect.any(String), name: 'Mia' });
    expect((await ana.get('/api/me')).body.members).toHaveLength(2);
  });

  it.each(['', '  ', 'x'.repeat(101)])('refuses the name “%s”', async (name) => {
    const mia = await addedPerson(ana, 'Mia');

    const responses = [await addPerson(ana, name), await rename(ana, mia.id, name)];

    expect(responses.map(codeOf)).toEqual(['VALIDATION_ERROR', 'VALIDATION_ERROR']);
  });

  it('can be renamed, keeping their restrictions', async () => {
    const mia = await addedPerson(ana, 'Mia');
    const restriction = await addedRestriction(ana, asEater(mia), peanuts);

    const response = await rename(ana, mia.id, 'Mia Rose');

    expect(response.body).toEqual({ id: mia.id, name: 'Mia Rose' });
    expect((await eaterNamed(ana, 'Mia Rose')).restrictions).toEqual([restriction]);
  });
});

describe('restrictions', () => {
  it('link a member or a person to a product as an allergy or a dislike', async () => {
    const mia = await addedPerson(ana, 'Mia');
    const milk = await addedProduct(ana, { name: 'Milk' });

    const allergy = await restrict(ana, await eaterNamed(ana, 'Ben Alder'), peanuts, 'allergy');
    const dislike = await restrict(ana, asEater(mia), milk, 'dislike');

    expect([allergy.status, dislike.status]).toEqual([201, 201]);
    expect((await eaterNamed(ana, 'Ben Alder')).restrictions).toEqual([
      {
        id: expect.any(String),
        product: { id: peanuts.id, name: 'Peanuts' },
        type: 'allergy',
      },
    ]);
    expect((await eaterNamed(ana, 'Mia')).restrictions).toEqual([dislike.body]);
  });

  it('can be many for one person, alphabetically, but only one for each product', async () => {
    const mia = asEater(await addedPerson(ana, 'Mia'));
    const ben = await eaterNamed(ana, 'Ben Alder');
    const milk = await addedProduct(ana, { name: 'milk' });
    await restrict(ana, mia, peanuts);
    await restrict(ana, mia, milk);
    await restrict(ana, ben, peanuts);

    const again = [
      await restrict(ana, mia, peanuts, 'dislike'),
      await restrict(ana, ben, peanuts, 'dislike'),
    ];

    expect(again.map((response) => response.status)).toEqual([409, 409]);
    expect(again.map(codeOf)).toEqual(['RESTRICTION_EXISTS', 'RESTRICTION_EXISTS']);
    expect(
      (await eaterNamed(ana, 'Mia')).restrictions.map(({ product, type }) => [product.name, type]),
    ).toEqual([
      ['milk', 'allergy'],
      ['Peanuts', 'allergy'],
    ]);
  });

  it('can be changed and removed', async () => {
    const restriction = await addedRestriction(ana, await eaterNamed(ana, 'Ben Alder'), peanuts);

    const changed = await changeType(ana, restriction.id, 'dislike');

    expect(changed.body).toEqual({ ...restriction, type: 'dislike' });
    expect((await eaterNamed(ana, 'Ben Alder')).restrictions).toEqual([changed.body]);

    expect((await removeRestriction(ana, restriction.id)).status).toBe(204);
    expect((await eaterNamed(ana, 'Ben Alder')).restrictions).toEqual([]);
  });

  it('refuses a type that does not exist', async () => {
    const ben = await eaterNamed(ana, 'Ben Alder');
    const restriction = await addedRestriction(ana, ben, peanuts);

    const added = await ana
      .post('/api/restrictions')
      .send({ eater: { kind: ben.kind, id: ben.id }, productId: peanuts.id, type: 'severe' });

    expect(codeOf(added)).toBe('VALIDATION_ERROR');
    expect(codeOf(await changeType(ana, restriction.id, 'severe'))).toBe('VALIDATION_ERROR');
  });

  it('cannot be for a deleted product or for someone who was removed', async () => {
    const mia = await addedPerson(ana, 'Mia');
    const milk = await addedProduct(ana, { name: 'Milk' });
    await deleteThrough(ana, `/api/products/${milk.id}`).expect(204);
    const forDeleted = await restrict(ana, asEater(mia), milk);
    await removePerson(ana, mia.id);
    const forRemoved = await restrict(ana, asEater(mia), peanuts);

    expect([forDeleted.status, codeOf(forDeleted)]).toEqual([409, 'PRODUCT_NOT_FOUND']);
    expect([forRemoved.status, codeOf(forRemoved)]).toEqual([409, 'EATER_NOT_FOUND']);
  });
});

describe('removing someone', () => {
  it('removes a person with their restrictions', async () => {
    const mia = await addedPerson(ana, 'Mia');
    const restriction = await addedRestriction(ana, asEater(mia), peanuts);

    expect((await removePerson(ana, mia.id)).status).toBe(204);

    expect((await eatersOf(ana)).map(({ name }) => name)).toEqual(['Ana Alder', 'Ben Alder']);
    expect((await changeType(ana, restriction.id, 'dislike')).status).toBe(404);
  });

  it('removes the restrictions of a member, also when they are added again', async () => {
    const ben = await eaterNamed(ana, 'Ben Alder');
    const restriction = await addedRestriction(ana, ben, peanuts);

    await deleteThrough(ana, `/api/members/${ben.id}`).expect(204);

    expect((await changeType(ana, restriction.id, 'dislike')).status).toBe(404);
    const again = await ana.post('/api/members').send({ email: benEmail });
    const { id } = memberSchema.parse(again.body);
    expect((await eatersOf(ana)).find((eater) => eater.id === id)?.restrictions).toEqual([]);
  });
});

describe('a product with a restriction', () => {
  it('cannot be deleted, and the answer names the people concerned', async () => {
    const mia = await addedPerson(ana, 'Mia');
    await restrict(ana, await eaterNamed(ana, 'Ben Alder'), peanuts);
    const ofMia = await addedRestriction(ana, asEater(mia), peanuts, 'dislike');
    const remove = () => deleteThrough(ana, `/api/products/${peanuts.id}`);

    const response = await remove();

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({
      error: { code: 'PRODUCT_IN_USE', details: { recipes: [], people: ['Ben Alder', 'Mia'] } },
    });
    expect(await productsOf(ana)).toEqual([peanuts]);

    await removeRestriction(ana, ofMia.id);
    await removeRestriction(ana, (await eaterNamed(ana, 'Ben Alder')).restrictions[0]?.id ?? '');
    expect((await remove()).status).toBe(204);
  });

  it('names the recipes too', async () => {
    await restrict(ana, await eaterNamed(ana, 'Ben Alder'), peanuts);
    await addedRecipe(ana, 'Satay', 2, [[peanuts]]);

    expect((await deleteThrough(ana, `/api/products/${peanuts.id}`)).body).toMatchObject({
      error: { details: { recipes: ['Satay'], people: ['Ben Alder'] } },
    });
  });

  it('shows its new name after it is renamed', async () => {
    await restrict(ana, await eaterNamed(ana, 'Ben Alder'), peanuts);

    await ana
      .put(`/api/products/${peanuts.id}`)
      .send(productInput({ name: 'Salted peanuts' }))
      .expect(200);

    expect((await eaterNamed(ana, 'Ben Alder')).restrictions[0]?.product.name).toBe(
      'Salted peanuts',
    );
  });
});

describe('another household', () => {
  it('keeps its people and restrictions out of reach, as if they were unknown', async () => {
    const cleo = await signInAs(app, cleoEmail);
    const theirs = await addedPerson(cleo, 'Max');
    const milk = await addedProduct(cleo, { name: 'Milk' });
    const restriction = await addedRestriction(cleo, asEater(theirs), milk);
    const before = await eatersOf(cleo);

    const responses = await Promise.all(
      [theirs.id, unknownId].flatMap((id) => [rename(ana, id, 'Mine'), removePerson(ana, id)]),
    );
    const onRestrictions = await Promise.all(
      [restriction.id, unknownId].flatMap((id) => [
        changeType(ana, id, 'dislike'),
        removeRestriction(ana, id),
      ]),
    );

    expect([...responses, ...onRestrictions].map((response) => response.status)).toEqual(
      Array.from({ length: 8 }, () => 404),
    );
    expect(await eatersOf(cleo)).toEqual(before);
  });

  it('cannot lend its people, members or products', async () => {
    const cleo = await signInAs(app, cleoEmail);
    const milk = await addedProduct(cleo, { name: 'Milk' });

    const responses = [
      await restrict(ana, asEater(await addedPerson(cleo, 'Max')), peanuts),
      await restrict(ana, await eaterNamed(cleo, 'Dan Birch'), peanuts),
      await restrict(ana, await eaterNamed(ana, 'Ben Alder'), milk),
    ];

    expect(responses.map(codeOf)).toEqual([
      'EATER_NOT_FOUND',
      'EATER_NOT_FOUND',
      'PRODUCT_NOT_FOUND',
    ]);
  });

  it('answers 400 for an ID that is not a UUID', async () => {
    const responses = await Promise.all([
      rename(ana, 'nope', 'Mia'),
      removePerson(ana, 'nope'),
      changeType(ana, 'nope', 'dislike'),
      removeRestriction(ana, 'nope'),
    ]);

    expect(responses.map((response) => response.status)).toEqual([400, 400, 400, 400]);
  });
});

describe('live updates', () => {
  it('tell only the same household about every change', async () => {
    const ben = await watchEvents(app, events, benEmail);
    const cleo = await watchEvents(app, events, cleoEmail);

    const mia = await addedPerson(ana, 'Mia');
    await rename(ana, mia.id, 'Mia Rose');
    const { id } = await addedRestriction(ana, asEater(mia), peanuts);
    await changeType(ana, id, 'dislike');
    await removeRestriction(ana, id);
    await removePerson(ana, mia.id);

    expect(ben.frames).toEqual(Array.from({ length: 6 }, () => changedFrame('restrictions')));
    expect(cleo.frames).toEqual([]);
  });
});
