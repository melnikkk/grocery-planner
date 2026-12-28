import { z } from 'zod';
import { portionsSchema } from './portions';

// A mistyped year, such as 20266, would otherwise be an error in the database.
const dateSchema = z.iso
  .date('Enter a date')
  .refine(
    (date) => date >= '2000-01-01' && date <= '2100-12-31',
    'Enter a year between 2000 and 2100',
  );

export const menuInputSchema = z
  .object({ startDate: dateSchema, endDate: dateSchema })
  .refine(({ startDate, endDate }) => endDate >= startDate, {
    path: ['endDate'],
    error: 'The end date cannot be before the start date',
  });

export type MenuInput = z.output<typeof menuInputSchema>;

export const menuCopySchema = z.object({ startDate: dateSchema });

export type MenuCopy = z.output<typeof menuCopySchema>;

// A day of null means any day.
const dishFields = {
  portions: portionsSchema.optional(),
  day: dateSchema.nullable().optional(),
};

// Without portions a dish takes its recipe’s, and without a day it is for any day.
export const dishInputSchema = z.object({ recipeId: z.uuid(), ...dishFields });

export type DishInput = z.output<typeof dishInputSchema>;

// A field that is not sent stays as it is.
export const dishChangeSchema = z
  .object(dishFields)
  .refine(
    ({ portions, day }) => portions !== undefined || day !== undefined,
    'Send portions, a day or both',
  );

export type DishChange = z.output<typeof dishChangeSchema>;

export const menuSummarySchema = z.object({
  id: z.uuid(),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  // The end date is past, so the shopping list no longer follows the menu.
  ended: z.boolean(),
  // Today is one of the menu's days.
  current: z.boolean(),
});

export type MenuSummary = z.infer<typeof menuSummarySchema>;

export const menuOverviewSchema = menuSummarySchema.extend({
  // One for each dish, in the order the menu shows them.
  dishNames: z.array(z.string().min(1)),
  // Lines marked as at home are in neither count.
  shopping: z.object({ taken: z.int().nonnegative(), open: z.int().nonnegative() }),
});

export type MenuOverview = z.infer<typeof menuOverviewSchema>;

export const menuDishSchema = z.object({
  id: z.uuid(),
  recipe: z.object({
    id: z.uuid(),
    name: z.string().min(1),
    deleted: z.boolean(),
    productIds: z.array(z.uuid()),
  }),
  portions: z.int().positive(),
  day: z.iso.date().nullable(),
});

export type MenuDish = z.infer<typeof menuDishSchema>;

export const menuSchema = menuSummarySchema.extend({ dishes: z.array(menuDishSchema) });

export type Menu = z.infer<typeof menuSchema>;
