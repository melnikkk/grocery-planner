import { z } from 'zod';

export const nameSchema = z
  .string()
  .trim()
  .min(1, 'Enter a name')
  .max(100, 'This name is too long');
