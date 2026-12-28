import {
  eaterSchema,
  personSchema,
  restrictionSchema,
  type Eater,
  type EaterRef,
  type Person,
  type Product,
  type Restriction,
  type RestrictionType,
} from '@grocery-planner/shared';
import type { Agent } from './household-session';

export const eatersOf = async (agent: Agent): Promise<Array<Eater>> =>
  eaterSchema.array().parse((await agent.get('/api/people')).body);

export const eaterNamed = async (agent: Agent, name: string): Promise<Eater> => {
  const eater = (await eatersOf(agent)).find((other) => other.name === name);
  if (eater === undefined) {
    throw new Error(`Nobody is called ${name}`);
  }
  return eater;
};

export const addPerson = (agent: Agent, name: string) => agent.post('/api/people').send({ name });

export const addedPerson = async (agent: Agent, name: string): Promise<Person> =>
  personSchema.parse((await addPerson(agent, name)).body);

export const restrict = (
  agent: Agent,
  { kind, id }: EaterRef,
  product: Pick<Product, 'id'>,
  type: RestrictionType = 'allergy',
) => agent.post('/api/restrictions').send({ eater: { kind, id }, productId: product.id, type });

export const addedRestriction = async (
  ...args: Parameters<typeof restrict>
): Promise<Restriction> => restrictionSchema.parse((await restrict(...args)).body);
