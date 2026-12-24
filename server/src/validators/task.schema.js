import { z } from 'zod';
import { TASK_PRIORITIES, TASK_STATUSES } from '../models/task.model.js';
import { description, dueDate, objectId, search } from './common.schema.js';

export const TASK_SORT_OPTIONS = ['newest', 'dueDate', 'priority'];

const title = z
  .string({ error: 'Title is required' })
  .trim()
  .min(1, 'Title is required')
  .max(150, 'Title must be at most 150 characters');

const project = objectId('Choose a valid project');
const status = z.enum(TASK_STATUSES, { error: 'Status must be todo, in-progress or done' });
const priority = z.enum(TASK_PRIORITIES, { error: 'Priority must be low, medium or high' });

// owner and completedAt are not listed, so Zod strips them.
export const createTaskSchema = z.object({
  project,
  title,
  description: description.optional(),
  status: status.optional(),
  priority: priority.optional(),
  dueDate: dueDate.optional(),
});

export const updateTaskSchema = createTaskSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'Provide at least one field to update');

export const listTasksSchema = z.object({
  project: project.optional(),
  status: status.optional(),
  priority: priority.optional(),
  // Not z.coerce.boolean(), which would read "false" as true.
  overdue: z.enum(['true', 'false'], { error: 'Overdue must be true or false' }).optional(),
  // The caller's local calendar date, which decides what counts as overdue.
  today: z.iso.date({ error: 'Use a valid date (YYYY-MM-DD)' }).optional(),
  search: search.optional(),
  sort: z.enum(TASK_SORT_OPTIONS, { error: 'Unknown sort option' }).default('newest'),
});

export const taskParamsSchema = z.object({ id: objectId('Invalid task ID') });
