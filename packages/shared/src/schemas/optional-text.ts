import { z } from 'zod';

export const optionalTextSchema = (maxLength: number, tooLong: string) =>
  z
    .string()
    .trim()
    .max(maxLength, tooLong)
    .nullable()
    .transform((text) => text || null);
