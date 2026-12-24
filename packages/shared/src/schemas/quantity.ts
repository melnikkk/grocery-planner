import { z } from 'zod';
import { units } from '../domain/units';

export const quantitySchema = z.object({
  amount: z
    .number('Enter a number')
    .positive('Enter an amount above 0')
    .max(999_999, 'This amount is too large')
    .multipleOf(0.001, 'Use at most 3 decimals'),
  unit: z.enum(units),
});
