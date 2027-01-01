import { and, asc, eq, ilike, or, sql } from 'drizzle-orm';
import type { ClientSegment, KycStatus } from '../config/constants';
import { db } from '../db';
import { clients } from '../db/schema';
import type { AuthUser, RequestMeta } from '../types/auth.types';
import { Errors } from '../utils/AppError';
import { decryptNullableText, encryptNullableText } from '../utils/encryption';
import { writeAuditLog } from './audit.service';

function hydrateClient<
  T extends {
    contactRef: string | null;
    phone: string | null;
    email: string | null;
    notes: string | null;
  },
>(row: T): T {
  return {
    ...row,
    contactRef: decryptNullableText(row.contactRef),
    phone: decryptNullableText(row.phone),
    email: decryptNullableText(row.email),
    notes: decryptNullableText(row.notes),
  };
}

export async function listClients(query: {
  search: string;
  kycStatus?: KycStatus;
  page: number;
  limit: number;
  includeInactive: boolean;
}) {
  const conditions = [];
  if (!query.includeInactive) {
    conditions.push(eq(clients.isActive, true));
  }
  if (query.kycStatus) {
    conditions.push(eq(clients.kycStatus, query.kycStatus));
  }
  if (query.search) {
    const pattern = `%${query.search}%`;
    conditions.push(or(ilike(clients.clientCode, pattern), ilike(clients.name, pattern)));
  }
  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const offset = (query.page - 1) * query.limit;

  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        id: clients.id,
        clientCode: clients.clientCode,
        name: clients.name,
        contactRef: clients.contactRef,
        phone: clients.phone,
        email: clients.email,
        segment: clients.segment,
        kycStatus: clients.kycStatus,
        notes: clients.notes,
        isActive: clients.isActive,
        createdAt: clients.createdAt,
        updatedAt: clients.updatedAt,
        taskCount: sql<number>`(SELECT count(*)::int FROM tasks t WHERE t.client_id = "clients"."id" AND t.deleted_at IS NULL)`,
        openTaskCount: sql<number>`(SELECT count(*)::int FROM tasks t WHERE t.client_id = "clients"."id" AND t.deleted_at IS NULL AND t.status <> 'Completed')`,
      })
      .from(clients)
      .where(whereClause)
      .orderBy(asc(clients.name))
      .limit(query.limit)
      .offset(offset),
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(clients)
      .where(whereClause),
  ]);

  return {
    items: rows.map(hydrateClient),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function createClient(
  input: {
    clientCode?: string;
    name: string;
    phone?: string | null;
    email?: string | null;
    segment?: ClientSegment;
    kycStatus?: KycStatus;
    contactRef?: string | null;
    notes?: string | null;
  },
  actor: AuthUser,
  requestMeta: RequestMeta
) {
  let code = input.clientCode?.trim();
  if (!code) {
    const seqRes = await db.execute(sql`SELECT nextval('client_code_seq') AS num`);
    const nextNum = String((seqRes.rows[0] as { num: string }).num);
    code = `CL-${nextNum}`;
  }

  const normalizedEmail = input.email?.trim() ? input.email.trim().toLowerCase() : null;
  const normalizedPhone = input.phone?.trim() ? input.phone.trim() : null;
  const contactFallback =
    input.contactRef?.trim() || [normalizedPhone, normalizedEmail].filter(Boolean).join(' · ') || null;

  const [created] = await db
    .insert(clients)
    .values({
      clientCode: code,
      name: input.name,
      phone: encryptNullableText(normalizedPhone),
      email: encryptNullableText(normalizedEmail),
      segment: input.segment ?? 'Retail',
      kycStatus: input.kycStatus ?? 'Verified',
      contactRef: encryptNullableText(contactFallback),
      notes: encryptNullableText(input.notes ?? null),
      createdBy: actor.id,
    })
    .returning();

  await writeAuditLog({
    actorId: actor.id,
    actorUsername: actor.username,
    action: 'client.created',
    entityType: 'client',
    entityId: created.id,
    metadata: { clientCode: created.clientCode, name: created.name, segment: created.segment },
    requestMeta,
  });

  return {
    ...hydrateClient(created),
    taskCount: 0,
    openTaskCount: 0,
  };
}

export async function updateClient(
  clientId: string,
  input: {
    name?: string;
    phone?: string | null;
    email?: string | null;
    segment?: ClientSegment;
    kycStatus?: KycStatus;
    contactRef?: string | null;
    notes?: string | null;
    isActive?: boolean;
  },
  actor: AuthUser,
  requestMeta: RequestMeta
) {
  const normalizedEmail =
    input.email !== undefined ? (input.email?.trim() ? input.email.trim().toLowerCase() : null) : undefined;
  const normalizedPhone =
    input.phone !== undefined ? (input.phone?.trim() ? input.phone.trim() : null) : undefined;

  const [updated] = await db
    .update(clients)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(normalizedPhone !== undefined ? { phone: encryptNullableText(normalizedPhone) } : {}),
      ...(normalizedEmail !== undefined ? { email: encryptNullableText(normalizedEmail) } : {}),
      ...(input.segment !== undefined ? { segment: input.segment } : {}),
      ...(input.kycStatus !== undefined ? { kycStatus: input.kycStatus } : {}),
      ...(input.contactRef !== undefined ? { contactRef: encryptNullableText(input.contactRef) } : {}),
      ...(input.notes !== undefined ? { notes: encryptNullableText(input.notes) } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      updatedAt: new Date(),
    })
    .where(eq(clients.id, clientId))
    .returning();

  if (!updated) throw Errors.notFound('Client not found.');

  await writeAuditLog({
    actorId: actor.id,
    actorUsername: actor.username,
    action: 'client.updated',
    entityType: 'client',
    entityId: updated.id,
    metadata: { clientCode: updated.clientCode, isActive: updated.isActive, kycStatus: updated.kycStatus },
    requestMeta,
  });

  return hydrateClient(updated);
}
