import { z } from 'zod';

export const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid identifier'),
});

export const loginSchema = z.object({
  roleId: z.string().uuid('Please select a valid role'),
  userId: z.string().uuid('Please select a valid account'),
  password: z.string().min(1, 'Password is required').max(128),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(128),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must include a letter')
    .regex(/[0-9]/, 'Password must include a number'),
});

export const verifyPasswordSchema = z.object({
  password: z.string().min(1, 'Password is required').max(128),
});
