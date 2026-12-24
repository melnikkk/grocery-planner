import { z } from 'zod';

const portionsMessage = 'Enter a whole number, 1 or more';

export const portionsSchema = z
  .number(portionsMessage)
  .int(portionsMessage)
  .min(1, portionsMessage)
  .max(1000, 'This number is too large');
