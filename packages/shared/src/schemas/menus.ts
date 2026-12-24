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

export const dishInputSchema = z.object({ recipeId: z.uuid() });

export type DishInput = z.output<typeof dishInputSchema>;

export const dishChangeSchema = z.object({ portions: portionsSchema });

export const menuSummarySchema = z.object({
  id: z.uuid(),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
});

export type MenuSummary = z.infer<typeof menuSummarySchema>;

export const menuDishSchema = z.object({
  id: z.uuid(),
  recipe: z.object({ id: z.uuid(), name: z.string().min(1) }),
  portions: z.int().positive(),
});

export type MenuDish = z.infer<typeof menuDishSchema>;

export const menuSchema = menuSummarySchema.extend({ dishes: z.array(menuDishSchema) });

export type Menu = z.infer<typeof menuSchema>;
