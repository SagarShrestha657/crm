import { z } from 'zod';
import {
  ERROR_CATEGORIES,
  FOLLOWUP_TYPES,
  REVIEW_RESULTS,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from '../config/constants';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const dateOrIsoSchema = z
  .string()
  .refine(
    (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) || !Number.isNaN(Date.parse(v)),
    'Use YYYY-MM-DD or ISO-8601 UTC timestamp'
  );

export const listTasksQuerySchema = z.object({
  search: z.string().trim().max(120).optional().default(''),
  status: z.enum(TASK_STATUSES).optional(),
  bucketId: z.string().uuid().optional(),
  clientId: z.string().uuid().optional(),
  assigneeId: z.string().uuid().optional(),
  startDate: dateOrIsoSchema.optional(),
  endDate: dateOrIsoSchema.optional(),
  overdueOnly: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  page: z.coerce.number().int().min(1).default(1),
  cursor: z.string().trim().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const createTaskSchema = z.object({
  clientId: z.string().uuid('Please select a client'),
  bucketId: z.string().uuid('Please select a CRM bucket'),
  activityId: z.string().uuid().nullable().optional(),
  activityLabel: z.string().trim().min(2, 'Activity is required').max(120),
  refNo: z.string().trim().max(100).nullable().optional(),
  assigneeId: z.string().uuid('Please assign an employee'),
  checkerId: z.string().uuid().nullable().optional(),
  receivedDate: z.string().regex(dateRegex, 'Use YYYY-MM-DD format'),
  dueDate: z.string().regex(dateRegex, 'Use YYYY-MM-DD format'),
  priority: z.enum(TASK_PRIORITIES).default('Medium'),
  status: z.enum(['Pending', 'In Progress']).default('Pending'),
  notes: z.string().trim().max(2000).default(''),
});

export const updateTaskSchema = z.object({
  clientId: z.string().uuid().optional(),
  bucketId: z.string().uuid().optional(),
  activityId: z.string().uuid().nullable().optional(),
  activityLabel: z.string().trim().min(2).max(120).optional(),
  refNo: z.string().trim().max(100).nullable().optional(),
  assigneeId: z.string().uuid().optional(),
  checkerId: z.string().uuid().nullable().optional(),
  receivedDate: z.string().regex(dateRegex).optional(),
  dueDate: z.string().regex(dateRegex).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  status: z.enum(['Pending', 'In Progress']).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export const updateChecklistSchema = z.object({
  checklistState: z.array(z.boolean()).max(30),
});

export const createFollowupSchema = z.object({
  type: z.enum(FOLLOWUP_TYPES),
  note: z.string().trim().min(2, 'Follow-up note is required').max(1000),
  nextFollowupDate: z
    .string()
    .regex(dateRegex, 'Use YYYY-MM-DD format')
    .nullable()
    .optional()
    .or(z.literal('')),
});

export const listFollowupsQuerySchema = z.object({
  search: z.string().trim().max(120).optional().default(''),
  type: z.enum(FOLLOWUP_TYPES).optional(),
  startDate: dateOrIsoSchema.optional(),
  endDate: dateOrIsoSchema.optional(),
  dueOnly: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  page: z.coerce.number().int().min(1).default(1),
  cursor: z.string().trim().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const submitTaskSchema = z.object({
  notes: z.string().trim().max(2000).optional(),
});

export const verifyTaskSchema = z
  .object({
    result: z.enum(REVIEW_RESULTS),
    errorCategory: z.enum(ERROR_CATEGORIES).nullable().optional(),
    remarks: z.string().trim().max(2000).optional().default(''),
  })
  .superRefine((val, ctx) => {
    if (val.result === 'reject' && !val.errorCategory) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['errorCategory'],
        message: 'Please select an Error Category when rejecting a task.',
      });
    }
  });
