import { db, type DbExecutor } from '../db';
import { auditLogs } from '../db/schema';
import type { RequestMeta } from '../types/auth.types';
import { encryptJson, encryptText } from '../utils/encryption';

export interface AuditEntry {
  actorId?: string | null;
  actorUsername?: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  requestMeta?: RequestMeta;
}

export async function writeAuditLog(entry: AuditEntry, executor: DbExecutor = db): Promise<void> {
  await executor.insert(auditLogs).values({
    actorId: entry.actorId ?? null,
    actorUsername: entry.actorUsername ?? 'system',
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId ?? null,
    metadata: encryptJson(entry.metadata ?? {}),
    ipAddress: encryptText(entry.requestMeta?.ipAddress ?? 'unknown'),
    userAgent: encryptText(entry.requestMeta?.userAgent ?? 'unknown'),
  });
}
