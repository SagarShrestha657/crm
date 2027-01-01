import { z } from 'zod';

const activityNameSchema = z
  .string()
  .trim()
  .min(2, 'Each activity must be at least 2 characters')
  .max(100, 'Each activity must be at most 100 characters');

export function parseActivityNames(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

export const createBucketSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).default(''),
  nature: z.string().trim().min(2).max(60).optional().default('Service'),
  frequency: z.string().trim().min(2).max(40).optional().default('Daily'),
  tatDays: z.coerce.number().int().min(1).max(90).optional().default(1),
  checklist: z.array(z.string().trim().min(2).max(200)).max(30).optional().default([]),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  activities: z.array(activityNameSchema).max(50).optional().default([]),
});

export const updateBucketSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(300).optional(),
  nature: z.string().trim().min(2).max(60).optional(),
  frequency: z.string().trim().min(2).max(40).optional(),
  tatDays: z.coerce.number().int().min(1).max(90).optional(),
  checklist: z.array(z.string().trim().min(2).max(200)).max(30).optional(),
  sortOrder: z.coerce.number().int().min(0).max(999).optional(),
  isActive: z.boolean().optional(),
});

export const createActivitySchema = z
  .object({
    name: z.string().trim().optional(),
    names: z.array(activityNameSchema).max(50).optional(),
    defaultTatDays: z.coerce.number().int().min(0).max(365).nullable().optional(),
  })
  .superRefine((val, ctx) => {
    const fromSingle = val.name ? parseActivityNames(val.name) : [];
    const fromList = val.names ?? [];
    const combined = fromList.length > 0 ? fromList : fromSingle;
    if (combined.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['names'],
        message: 'Enter at least one activity name.',
      });
      return;
    }
    for (const item of combined) {
      const check = activityNameSchema.safeParse(item);
      if (!check.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['names'],
          message: `"${item}": ${check.error.issues[0]?.message ?? 'Invalid activity name'}`,
        });
      }
    }
  });

export const updateActivitySchema = z.object({
  name: activityNameSchema.optional(),
  defaultTatDays: z.coerce.number().int().min(0).max(365).nullable().optional(),
  isActive: z.boolean().optional(),
});
