import { z } from 'zod';

const email = z
  .string({ error: 'Email is required' })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Enter a valid email address' }).max(254, 'Email is too long'));

// Passwords are never trimmed. bcrypt ignores everything after 72 bytes.
const password = z
  .string({ error: 'Password is required' })
  .refine((value) => Buffer.byteLength(value) <= 72, 'Password is too long (72 bytes maximum)');

export const registerSchema = z.object({
  name: z
    .string({ error: 'Name is required' })
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(50, 'Name must be at most 50 characters'),
  email,
  password: password.min(8, 'Password must be at least 8 characters'),
});

export const loginSchema = z.object({
  email,
  password: password.min(1, 'Password is required'),
});
