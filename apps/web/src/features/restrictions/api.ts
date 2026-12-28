import {
  eaterSchema,
  personSchema,
  restrictionSchema,
  type Eater,
  type Person,
  type PersonInput,
  type Restriction,
  type RestrictionInput,
  type RestrictionType,
} from '@grocery-planner/shared';
import { z } from 'zod';
import { apiRequest } from '@/shared/api/client';

export const fetchEaters = (signal: AbortSignal): Promise<Array<Eater>> =>
  apiRequest({ path: '/people', schema: z.array(eaterSchema), signal });

export const addPerson = (body: PersonInput): Promise<Person> =>
  apiRequest({ path: '/people', method: 'POST', body, schema: personSchema });

export const updatePerson = ({ id, name }: Person): Promise<Person> =>
  apiRequest({ path: `/people/${id}`, method: 'PUT', body: { name }, schema: personSchema });

export const removePerson = (id: string): Promise<void> =>
  apiRequest({ path: `/people/${id}`, method: 'DELETE', schema: z.void() });

export const addRestriction = (body: RestrictionInput): Promise<Restriction> =>
  apiRequest({ path: '/restrictions', method: 'POST', body, schema: restrictionSchema });

export const changeRestriction = (id: string, type: RestrictionType): Promise<Restriction> =>
  apiRequest({
    path: `/restrictions/${id}`,
    method: 'PATCH',
    body: { type },
    schema: restrictionSchema,
  });

export const removeRestriction = (id: string): Promise<void> =>
  apiRequest({ path: `/restrictions/${id}`, method: 'DELETE', schema: z.void() });
