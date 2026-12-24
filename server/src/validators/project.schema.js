import { z } from 'zod';
import { PROJECT_STATUSES } from '../models/project.model.js';
import { description, dueDate, objectId, search } from './common.schema.js';

export const SORT_OPTIONS = ['newest', 'oldest', 'name', 'dueDate'];

const name = z
  .string({ error: 'Name is required' })
  .trim()
  .min(1, 'Name is required')
  .max(100, 'Name must be at most 100 characters');

const status = z.enum(PROJECT_STATUSES, { error: 'Status must be planned, active or completed' });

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
  search: search.optional(),
  status: status.optional(),
  sort: z.enum(SORT_OPTIONS, { error: 'Unknown sort option' }).default('newest'),
});

export const projectParamsSchema = z.object({ id: objectId('Invalid project ID') });
