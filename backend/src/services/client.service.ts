import { and, asc, eq, ilike, or, sql } from 'drizzle-orm';
import type { ClientSegment, KycStatus } from '../config/constants';
import { db } from '../db';
import { clients } from '../db/schema';
import type { AuthUser, RequestMeta } from '../types/auth.types';
import { Errors } from '../utils/AppError';
import { decodeNameIdCursor, encodeCursor } from '../utils/cursor';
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
  cursor?: string;
  limit: number;
  includeInactive: boolean;
}) {
  const filterConditions = [];
  if (!query.includeInactive) {
    filterConditions.push(eq(clients.isActive, true));
  }
  if (query.kycStatus) {
    filterConditions.push(eq(clients.kycStatus, query.kycStatus));
  }
  if (query.search) {
    const pattern = `%${query.search}%`;
    filterConditions.push(or(ilike(clients.clientCode, pattern), ilike(clients.name, pattern)));
  }
  const baseWhere = filterConditions.length > 0 ? and(...filterConditions) : undefined;
  const decodedCursor = query.cursor ? decodeNameIdCursor(query.cursor) : null;

  const dataConditions = [...filterConditions];
  if (decodedCursor) {
    dataConditions.push(
      sql`("clients"."name", "clients"."id") > (${decodedCursor.name}, ${decodedCursor.id}::uuid)`
    );
  }
  const dataWhere = dataConditions.length > 0 ? and(...dataConditions) : undefined;
  const useCursor = Boolean(decodedCursor) || query.page <= 1;
  const offset = useCursor ? 0 : (query.page - 1) * query.limit;

  const [rows, countRows] = await Promise.all([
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
      .where(dataWhere)
      .orderBy(asc(clients.name), asc(clients.id))
      .limit(query.limit + 1)
      .offset(offset),
    decodedCursor
      ? Promise.resolve(null)
      : db
          .select({ total: sql<number>`count(*)::int` })
          .from(clients)
          .where(baseWhere),
  ]);

  const hasMore = rows.length > query.limit;
  const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
  const lastRow = pageRows[pageRows.length - 1];
  const nextCursor =
    hasMore && lastRow ? encodeCursor({ name: lastRow.name, id: lastRow.id }) : null;
  const total = countRows ? countRows[0].total : undefined;

  return {
    items: pageRows.map(hydrateClient),
    pagination: {
      page: query.page,
      limit: query.limit,
      total: total ?? 0,
      totalPages: total !== undefined ? Math.max(1, Math.ceil(total / query.limit)) : 1,
      hasMore,
      nextCursor,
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
