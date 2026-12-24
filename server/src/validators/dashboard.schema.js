import { z } from 'zod';

export const dashboardSchema = z.object({
  // The caller's local calendar date, as for the tasks list.
  today: z.iso.date({ error: 'Use a valid date (YYYY-MM-DD)' }).optional(),
});
