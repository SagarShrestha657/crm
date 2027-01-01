import type { Request, Response } from 'express';
import { and, desc, eq, gte, ilike, lte, sql } from 'drizzle-orm';
import { db } from '../db';
import { auditLogs } from '../db/schema';
import { getValidatedQuery } from '../middlewares/validate.middleware';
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
    limit: number;
  }>(res);

  const conditions = [];
  if (query.action) {
    conditions.push(ilike(auditLogs.action, `%${query.action}%`));
  }
  if (query.entityType) {
    conditions.push(eq(auditLogs.entityType, query.entityType));
  }
  if (query.actorUsername) {
    conditions.push(ilike(auditLogs.actorUsername, `%${query.actorUsername}%`));
  }
  if (query.startDate) {
    conditions.push(gte(auditLogs.createdAt, parseRangeStart(query.startDate)));
  }
  if (query.endDate) {
    conditions.push(lte(auditLogs.createdAt, parseRangeEnd(query.endDate)));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const offset = (query.page - 1) * query.limit;

  const [rows, [{ total }]] = await Promise.all([
    db
      .select()
      .from(auditLogs)
      .where(whereClause)
      .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
      .limit(query.limit)
      .offset(offset),
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(auditLogs)
      .where(whereClause),
  ]);

  const items = rows.map((row) => ({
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
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  });
}
