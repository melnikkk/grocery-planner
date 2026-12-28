import { and, asc, eq, type SQL } from 'drizzle-orm';
import type {
  Eater,
  EaterRef,
  Person,
  PersonInput,
  Restriction,
  RestrictionChange,
  RestrictionInput,
} from '@grocery-planner/shared';
import { alphabetical } from '../../db/alphabetical';
import { assertOwnProducts } from '../../db/assert-own-products';
import { changeHousehold, type ChangeDependencies } from '../../db/change-household';
import type { Database, Transaction } from '../../db/client';
import { members, people, products, restrictions } from '../../db/schema';
import { selectMembers } from '../../db/select-members';
import { isUniqueViolation } from '../../db/unique-violation';
import { DomainError, notFound } from '../../platform/domain-error';

const personColumns = { id: people.id, name: people.name };

const ownPerson = (householdId: string, personId: string) =>
  and(eq(people.id, personId), eq(people.householdId, householdId));

const ownRestriction = (householdId: string, restrictionId: string) =>
  and(eq(restrictions.id, restrictionId), eq(restrictions.householdId, householdId));

const selectRestrictions = (reader: Database | Transaction, condition: SQL | undefined) =>
  reader
    .select({
      id: restrictions.id,
      memberId: restrictions.memberId,
      personId: restrictions.personId,
      product: { id: products.id, name: products.name },
      type: restrictions.type,
    })
    .from(restrictions)
    .innerJoin(products, eq(products.id, restrictions.productId))
    .where(condition)
    .orderBy(alphabetical(products.name));

type RestrictionRow = Awaited<ReturnType<typeof selectRestrictions>>[number];

const toRestriction = ({ id, product, type }: RestrictionRow): Restriction => ({
  id,
  product,
  type,
});

// The members first, then the people who do not use the app, each in the order they were added.
export const listEaters = async (
  reader: Database | Transaction,
  householdId: string,
): Promise<Array<Eater>> => {
  const memberRows = await selectMembers(reader, householdId);
  const personRows = await reader
    .select(personColumns)
    .from(people)
    .where(eq(people.householdId, householdId))
    .orderBy(asc(people.createdAt), asc(people.id));
  const byEater = Map.groupBy(
    await selectRestrictions(reader, eq(restrictions.householdId, householdId)),
    ({ memberId, personId }) => memberId ?? personId,
  );
  const toEater = (kind: Eater['kind'], id: string, name: string): Eater => ({
    kind,
    id,
    name,
    restrictions: (byEater.get(id) ?? []).map(toRestriction),
  });
  return [
    ...memberRows.map((member) => toEater('member', member.id, member.displayName)),
    ...personRows.map((person) => toEater('person', person.id, person.name)),
  ];
};

export const addPerson = (
  dependencies: ChangeDependencies,
  householdId: string,
  { name }: PersonInput,
): Promise<Person> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const [person] = await transaction
      .insert(people)
      .values({ householdId, name })
      .returning(personColumns);
    if (person === undefined) {
      throw new Error('Person insert returned no row');
    }
    afterCommit.publish({ topic: 'restrictions' });
    return person;
  });

export const updatePerson = (
  dependencies: ChangeDependencies,
  householdId: string,
  personId: string,
  { name }: PersonInput,
): Promise<Person> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const [person] = await transaction
      .update(people)
      .set({ name })
      .where(ownPerson(householdId, personId))
      .returning(personColumns);
    if (person === undefined) {
      throw notFound();
    }
    afterCommit.publish({ topic: 'restrictions' });
    return person;
  });

export const deletePerson = (
  dependencies: ChangeDependencies,
  householdId: string,
  personId: string,
): Promise<void> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const deleted = await transaction
      .delete(people)
      .where(ownPerson(householdId, personId))
      .returning({ id: people.id });
    if (deleted.length === 0) {
      throw notFound();
    }
    afterCommit.publish({ topic: 'restrictions' });
  });

const assertOwnEater = async (
  transaction: Transaction,
  householdId: string,
  { kind, id }: EaterRef,
): Promise<void> => {
  const table = kind === 'member' ? members : people;
  const own = await transaction.$count(
    table,
    and(eq(table.id, id), eq(table.householdId, householdId)),
  );
  if (own === 0) {
    throw new DomainError('conflict', 'EATER_NOT_FOUND', 'This person does not exist');
  }
};

const refuseSecond = (error: unknown): never => {
  throw isUniqueViolation(error, 'restrictions_member_product_unique') ||
    isUniqueViolation(error, 'restrictions_person_product_unique')
    ? new DomainError(
        'conflict',
        'RESTRICTION_EXISTS',
        'This person already has a restriction for this product',
      )
    : error;
};

const findRestriction = async (
  transaction: Transaction,
  householdId: string,
  restrictionId: string,
): Promise<Restriction> => {
  const [row] = await selectRestrictions(transaction, ownRestriction(householdId, restrictionId));
  if (row === undefined) {
    throw notFound();
  }
  return toRestriction(row);
};

export const addRestriction = (
  dependencies: ChangeDependencies,
  householdId: string,
  { eater, productId, type }: RestrictionInput,
): Promise<Restriction> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    await assertOwnEater(transaction, householdId, eater);
    await assertOwnProducts(transaction, householdId, [productId]);
    const [added] = await transaction
      .insert(restrictions)
      .values({
        householdId,
        memberId: eater.kind === 'member' ? eater.id : null,
        personId: eater.kind === 'person' ? eater.id : null,
        productId,
        type,
      })
      .returning({ id: restrictions.id })
      .catch(refuseSecond);
    if (added === undefined) {
      throw new Error('Restriction insert returned no row');
    }
    afterCommit.publish({ topic: 'restrictions' });
    return findRestriction(transaction, householdId, added.id);
  });

export const changeRestriction = (
  dependencies: ChangeDependencies,
  householdId: string,
  restrictionId: string,
  { type }: RestrictionChange,
): Promise<Restriction> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    await transaction
      .update(restrictions)
      .set({ type })
      .where(ownRestriction(householdId, restrictionId));
    const changed = await findRestriction(transaction, householdId, restrictionId);
    afterCommit.publish({ topic: 'restrictions' });
    return changed;
  });

export const deleteRestriction = (
  dependencies: ChangeDependencies,
  householdId: string,
  restrictionId: string,
): Promise<void> =>
  changeHousehold(dependencies, householdId, async (transaction, afterCommit) => {
    const deleted = await transaction
      .delete(restrictions)
      .where(ownRestriction(householdId, restrictionId))
      .returning({ id: restrictions.id });
    if (deleted.length === 0) {
      throw notFound();
    }
    afterCommit.publish({ topic: 'restrictions' });
  });
