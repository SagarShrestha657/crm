import { z } from 'zod';
import { ALL_PERMISSION_KEYS, PERMISSION_EFFECTS } from '../config/constants';

const permissionKeySchema = z.enum(ALL_PERMISSION_KEYS as [string, ...string[]]);

const permissionOverrideSchema = z.object({
  permissionKey: permissionKeySchema,
  effect: z.enum(PERMISSION_EFFECTS),
});

export const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Username must be at least 3 characters')
    .max(50)
    .regex(/^[a-z0-9._-]+$/, 'Username may only contain letters, numbers, dots, underscores, and hyphens'),
  displayName: z.string().trim().min(2, 'Display name is required').max(100),
  roleId: z.string().uuid('Please select a valid role'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must include a letter')
    .regex(/[0-9]/, 'Password must include a number'),
  mustChangePassword: z.boolean().optional().default(false),
  dailyCapacity: z.coerce.number().int().min(1).max(100).optional().default(12),
  managerId: z.string().uuid('Invalid Team Leader').nullable().optional(),
  permissionOverrides: z.array(permissionOverrideSchema).optional().default([]),
});

export const updateUserSchema = z.object({
  displayName: z.string().trim().min(2).max(100).optional(),
  roleId: z.string().uuid().optional(),
  isActive: z.boolean().optional(),
  dailyCapacity: z.coerce.number().int().min(1).max(100).optional(),
  managerId: z.string().uuid('Invalid Team Leader').nullable().optional(),
  permissionOverrides: z.array(permissionOverrideSchema).optional(),
});

export const resetUserPasswordSchema = z.object({
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must include a letter')
    .regex(/[0-9]/, 'Password must include a number'),
  mustChangePassword: z.boolean().optional().default(true),
  confirmPassword: z.string().min(1).max(128).optional(),
});
