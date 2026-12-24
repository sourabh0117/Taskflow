import { z } from 'zod';
import { PROJECT_STATUSES } from '../models/project.model.js';

export const SORT_OPTIONS = ['newest', 'oldest', 'name', 'dueDate'];

const name = z
  .string({ error: 'Name is required' })
  .trim()
  .min(1, 'Name is required')
  .max(100, 'Name must be at most 100 characters');

// null or "" clears the field.
const description = z
  .string({ error: 'Description must be text' })
  .trim()
  .max(1000, 'Description must be at most 1000 characters')
  .nullable()
  .transform((value) => value ?? '');

const status = z.enum(PROJECT_STATUSES, { error: 'Status must be planned, active or completed' });

// "YYYY-MM-DD" only, read as UTC so the server's timezone cannot shift the day.
const dueDate = z
  .union([z.iso.date(), z.literal(''), z.null()], { error: 'Use a valid date (YYYY-MM-DD)' })
  .transform((value) => (value ? new Date(`${value}T00:00:00.000Z`) : null));

// Fields not listed here (such as owner) are stripped by Zod.
export const createProjectSchema = z.object({
  name,
  description: description.optional(),
  status: status.optional(),
  dueDate: dueDate.optional(),
});

// No defaults here: a PATCH must only touch the fields that were sent.
export const updateProjectSchema = createProjectSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'Provide at least one field to update');

export const listProjectsSchema = z.object({
  search: z.string({ error: 'Search must be a single value' }).trim().max(100).optional(),
  status: status.optional(),
  sort: z.enum(SORT_OPTIONS, { error: 'Unknown sort option' }).default('newest'),
});

export const projectParamsSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid project ID'),
});
