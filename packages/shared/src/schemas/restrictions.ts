import { z } from 'zod';
import { nameSchema } from './name';

// The most serious first, which is the order in which they are shown.
export const restrictionTypes = ['allergy', 'dislike'] as const;

const restrictionTypeSchema = z.enum(restrictionTypes);

export type RestrictionType = z.infer<typeof restrictionTypeSchema>;

export const personInputSchema = z.object({ name: nameSchema });

export type PersonInput = z.output<typeof personInputSchema>;

// Someone who does not use the app.
export const personSchema = z.object({ id: z.uuid(), name: z.string().min(1) });

export type Person = z.infer<typeof personSchema>;

const eaterRefSchema = z.object({ kind: z.enum(['member', 'person']), id: z.uuid() });

export type EaterRef = z.infer<typeof eaterRefSchema>;

export const restrictionSchema = z.object({
  id: z.uuid(),
  product: z.object({ id: z.uuid(), name: z.string().min(1) }),
  type: restrictionTypeSchema,
});

export type Restriction = z.infer<typeof restrictionSchema>;

// A member of the household or a person who does not use the app.
export const eaterSchema = eaterRefSchema.extend({
  name: z.string().min(1),
  restrictions: z.array(restrictionSchema),
});

export type Eater = z.infer<typeof eaterSchema>;

export const restrictionInputSchema = z.object({
  eater: eaterRefSchema,
  productId: z.uuid().toLowerCase(),
  type: restrictionTypeSchema,
});

export type RestrictionInput = z.output<typeof restrictionInputSchema>;

export const restrictionChangeSchema = z.object({ type: restrictionTypeSchema });

export type RestrictionChange = z.output<typeof restrictionChangeSchema>;
