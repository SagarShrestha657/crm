import { z } from 'zod';

const dateOrIsoSchema = z
  .string()
  .refine(
    (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) || !Number.isNaN(Date.parse(v)),
    'Use YYYY-MM-DD or ISO-8601 UTC timestamp'
  );

export const listAuditLogsQuerySchema = z.object({
  action: z.string().trim().max(80).optional().default(''),
  entityType: z.string().trim().max(60).optional().default(''),
  actorUsername: z.string().trim().max(80).optional().default(''),
  startDate: dateOrIsoSchema.optional(),
  endDate: dateOrIsoSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  cursor: z.string().trim().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
