import { z } from 'zod';
import { TASK_STATUSES } from '../config/constants';

const dateOrIsoSchema = z
  .string()
  .refine(
    (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) || !Number.isNaN(Date.parse(v)),
    'Use YYYY-MM-DD or ISO-8601 UTC timestamp'
  );

export const exportTasksSchema = z.object({
  search: z.string().trim().max(120).optional().default(''),
  status: z.enum(TASK_STATUSES).optional(),
  bucketId: z.string().uuid().optional(),
  assigneeId: z.string().uuid().optional(),
  startDate: dateOrIsoSchema.optional(),
  endDate: dateOrIsoSchema.optional(),
  overdueOnly: z.boolean().optional().default(false),
  confirmPassword: z.string().min(1, 'Please confirm your password to export data').max(128),
});
