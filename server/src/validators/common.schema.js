import { z } from 'zod';

/** Optional free text; null or "" clears it. */
export const description = z
  .string({ error: 'Description must be text' })
  .trim()
  .max(1000, 'Description must be at most 1000 characters')
  .nullable()
  .transform((value) => value ?? '');

/** "YYYY-MM-DD" only, read as UTC so the server's timezone cannot shift the day. */
export const dueDate = z
  .union([z.iso.date(), z.literal(''), z.null()], { error: 'Use a valid date (YYYY-MM-DD)' })
  .transform((value) => (value ? new Date(`${value}T00:00:00.000Z`) : null));

export const search = z
  .string({ error: 'Search must be a single value' })
  .trim()
  .max(100)
  // MongoDB rejects a regular expression containing a null byte.
  .refine((value) => !value.includes('\0'), 'Search contains invalid characters');

export const objectId = (message) => z.string({ error: message }).regex(/^[a-f\d]{24}$/i, message);
