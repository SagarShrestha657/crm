import type { Request, Response } from 'express';
import { and, eq, gte, ilike, lte, sql } from 'drizzle-orm';
import { db } from '../db';
import { auditLogs } from '../db/schema';
import { getValidatedQuery } from '../middlewares/validate.middleware';
import { decodeDateNumericIdCursor, encodeCursor } from '../utils/cursor';
import { parseRangeEnd, parseRangeStart } from '../utils/dates';
import { decryptJson, decryptText } from '../utils/encryption';

export async function listAuditLogsController(_req: Request, res: Response): Promise<void> {
  const query = getValidatedQuery<{
    action: string;
    entityType: string;
    actorUsername: string;
    startDate?: string;
    endDate?: string;
    page: number;
    cursor?: string;
    limit: number;
  }>(res);

  const filterConditions = [];
  if (query.action) {
    filterConditions.push(ilike(auditLogs.action, `%${query.action}%`));
  }
  if (query.entityType) {
    filterConditions.push(eq(auditLogs.entityType, query.entityType));
  }
  if (query.actorUsername) {
    filterConditions.push(ilike(auditLogs.actorUsername, `%${query.actorUsername}%`));
  }
  if (query.startDate) {
    filterConditions.push(gte(auditLogs.createdAt, parseRangeStart(query.startDate)));
  }
  if (query.endDate) {
    filterConditions.push(lte(auditLogs.createdAt, parseRangeEnd(query.endDate)));
  }

  const baseWhere = filterConditions.length > 0 ? and(...filterConditions) : undefined;
  const decodedCursor = query.cursor ? decodeDateNumericIdCursor(query.cursor) : null;

  const dataConditions = [...filterConditions];
  if (decodedCursor) {
    dataConditions.push(
      sql`("audit_logs"."created_at", "audit_logs"."id") < (${new Date(decodedCursor.createdAt).toISOString()}::timestamptz, ${decodedCursor.id}::bigint)`
    );
  }
  const dataWhere = dataConditions.length > 0 ? and(...dataConditions) : undefined;
  const useCursor = Boolean(decodedCursor) || query.page <= 1;
  const offset = useCursor ? 0 : (query.page - 1) * query.limit;

  const [rows, countRows] = await Promise.all([
    db
      .select()
      .from(auditLogs)
      .where(dataWhere)
      .orderBy(
        sql`"audit_logs"."created_at" DESC NULLS LAST`,
        sql`"audit_logs"."id" DESC NULLS LAST`
      )
      .limit(query.limit + 1)
      .offset(offset),
    decodedCursor
      ? Promise.resolve(null)
      : db
          .select({ total: sql<number>`count(*)::int` })
          .from(auditLogs)
          .where(baseWhere),
  ]);

  const hasMore = rows.length > query.limit;
  const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
  const lastRow = pageRows[pageRows.length - 1];
  const nextCursor =
    hasMore && lastRow
      ? encodeCursor({
          createdAt:
            lastRow.createdAt instanceof Date
              ? lastRow.createdAt.toISOString()
              : String(lastRow.createdAt),
          id: lastRow.id,
        })
      : null;

  const total = countRows ? countRows[0].total : undefined;

  const items = pageRows.map((row) => ({
    ...row,
    metadata: decryptJson(row.metadata),
    ipAddress: decryptText(row.ipAddress),
    userAgent: decryptText(row.userAgent),
  }));

  res.json({
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total: total ?? 0,
      totalPages: total !== undefined ? Math.max(1, Math.ceil(total / query.limit)) : 1,
      hasMore,
      nextCursor,
    },
  });
}
