import { z } from 'zod';
import { CLIENT_SEGMENTS, KYC_STATUSES } from '../config/constants';

export const listClientsQuerySchema = z.object({
  search: z.string().trim().max(120).optional().default(''),
  kycStatus: z.enum(KYC_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  cursor: z.string().trim().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  includeInactive: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
});

export const createClientSchema = z.object({
  clientCode: z.string().trim().min(2).max(40).optional(),
  name: z.string().trim().min(2, 'Client name is required').max(140),
  phone: z.string().trim().max(40).nullable().optional(),
  email: z.string().trim().email('Enter a valid email').max(140).nullable().optional().or(z.literal('')),
  segment: z.enum(CLIENT_SEGMENTS).optional().default('Retail'),
  kycStatus: z.enum(KYC_STATUSES).optional().default('Verified'),
  contactRef: z.string().trim().max(140).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const updateClientSchema = z.object({
  name: z.string().trim().min(2).max(140).optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  email: z.string().trim().email('Enter a valid email').max(140).nullable().optional().or(z.literal('')),
  segment: z.enum(CLIENT_SEGMENTS).optional(),
  kycStatus: z.enum(KYC_STATUSES).optional(),
  contactRef: z.string().trim().max(140).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  isActive: z.boolean().optional(),
});
