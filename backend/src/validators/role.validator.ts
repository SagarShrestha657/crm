import { z } from 'zod';
import { ALL_PERMISSION_KEYS } from '../config/constants';

const permissionKeySchema = z.enum(ALL_PERMISSION_KEYS as [string, ...string[]]);

export const createRoleSchema = z.object({
  name: z.string().trim().min(2, 'Role name must be at least 2 characters').max(60),
  description: z.string().trim().max(300).default(''),
  permissionKeys: z.array(permissionKeySchema).default([]),
});

export const updateRoleSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(300).optional(),
  isActive: z.boolean().optional(),
  permissionKeys: z.array(permissionKeySchema).optional(),
  confirmPassword: z.string().min(1).max(128).optional(),
});
