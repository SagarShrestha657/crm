import { asc, eq } from 'drizzle-orm';
import { db } from '../db';
import { crmActivities, crmBuckets } from '../db/schema';
import type { AuthUser, RequestMeta } from '../types/auth.types';
import { Errors } from '../utils/AppError';
import { parseActivityNames } from '../validators/bucket.validator';
import { writeAuditLog } from './audit.service';

function dedupeActivityNames(names: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of names) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

export async function listBucketsWithActivities() {
  const [buckets, activities] = await Promise.all([
    db.select().from(crmBuckets).orderBy(asc(crmBuckets.sortOrder), asc(crmBuckets.name)),
    db.select().from(crmActivities).orderBy(asc(crmActivities.name)),
  ]);

  const byBucket = new Map<string, typeof activities>();
  for (const act of activities) {
    const arr = byBucket.get(act.bucketId) ?? [];
    arr.push(act);
    byBucket.set(act.bucketId, arr);
  }

  return buckets.map((b) => ({
    ...b,
    activities: byBucket.get(b.id) ?? [],
  }));
}

export async function createBucket(
  input: {
    name: string;
    description: string;
    nature?: string;
    frequency?: string;
    tatDays?: number;
    checklist?: string[];
    sortOrder: number;
    activities?: string[];
  },
  actor: AuthUser,
  requestMeta: RequestMeta
) {
  const uniqueActivities = dedupeActivityNames(input.activities ?? []);

  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(crmBuckets)
      .values({
        name: input.name,
        description: input.description,
        nature: input.nature ?? 'Service',
        frequency: input.frequency ?? 'Daily',
        tatDays: input.tatDays ?? 1,
        checklist: input.checklist ?? [],
        sortOrder: input.sortOrder,
        isActive: true,
      })
      .returning();

    let createdActivities: Array<typeof crmActivities.$inferSelect> = [];
    if (uniqueActivities.length > 0) {
      createdActivities = await tx
        .insert(crmActivities)
        .values(
          uniqueActivities.map((actName) => ({
            bucketId: created.id,
            name: actName,
            isActive: true,
          }))
        )
        .onConflictDoNothing()
        .returning();
    }

    await writeAuditLog(
      {
        actorId: actor.id,
        actorUsername: actor.username,
        action: 'bucket.created',
        entityType: 'bucket',
        entityId: created.id,
        metadata: { name: created.name, activityCount: createdActivities.length },
        requestMeta,
      },
      tx
    );

    return { ...created, activities: createdActivities };
  });
}

export async function updateBucket(
  bucketId: string,
  input: {
    name?: string;
    description?: string;
    nature?: string;
    frequency?: string;
    tatDays?: number;
    checklist?: string[];
    sortOrder?: number;
    isActive?: boolean;
  },
  actor: AuthUser,
  requestMeta: RequestMeta
) {
  const [updated] = await db
    .update(crmBuckets)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.nature !== undefined ? { nature: input.nature } : {}),
      ...(input.frequency !== undefined ? { frequency: input.frequency } : {}),
      ...(input.tatDays !== undefined ? { tatDays: input.tatDays } : {}),
      ...(input.checklist !== undefined ? { checklist: input.checklist } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      updatedAt: new Date(),
    })
    .where(eq(crmBuckets.id, bucketId))
    .returning();

  if (!updated) throw Errors.notFound('CRM bucket not found.');

  await writeAuditLog({
    actorId: actor.id,
    actorUsername: actor.username,
    action: 'bucket.updated',
    entityType: 'bucket',
    entityId: updated.id,
    metadata: { name: updated.name, isActive: updated.isActive },
    requestMeta,
  });

  return updated;
}

export async function createActivity(
  bucketId: string,
  input: { name?: string; names?: string[]; defaultTatDays?: number | null },
  actor: AuthUser,
  requestMeta: RequestMeta
) {
  const rawList =
    input.names && input.names.length > 0
      ? input.names
      : input.name
        ? parseActivityNames(input.name)
        : [];
  const requestedNames = dedupeActivityNames(rawList);

  if (requestedNames.length === 0) {
    throw Errors.badRequest('Enter at least one activity name.');
  }

  return db.transaction(async (tx) => {
    const [[bucket], existingRows] = await Promise.all([
      tx.select().from(crmBuckets).where(eq(crmBuckets.id, bucketId)).limit(1),
      tx.select({ name: crmActivities.name }).from(crmActivities).where(eq(crmActivities.bucketId, bucketId)),
    ]);
    if (!bucket) throw Errors.notFound('CRM bucket not found.');
    const existingSet = new Set(existingRows.map((r) => r.name.toLowerCase()));

    const toInsert: string[] = [];
    const skipped: string[] = [];
    for (const actName of requestedNames) {
      if (existingSet.has(actName.toLowerCase())) {
        skipped.push(actName);
      } else {
        toInsert.push(actName);
      }
    }

    if (toInsert.length === 0) {
      throw Errors.conflict(
        requestedNames.length === 1
          ? `Activity "${requestedNames[0]}" already exists in this bucket.`
          : 'All entered activities already exist in this bucket.',
        'DUPLICATE_RECORD'
      );
    }

    const created = await tx
      .insert(crmActivities)
      .values(
        toInsert.map((actName) => ({
          bucketId,
          name: actName,
          defaultTatDays: input.defaultTatDays ?? null,
          isActive: true,
        }))
      )
      .returning();

    await writeAuditLog(
      {
        actorId: actor.id,
        actorUsername: actor.username,
        action: created.length === 1 ? 'activity.created' : 'activities.bulk_created',
        entityType: 'activity',
        entityId: created.length === 1 ? created[0].id : bucketId,
        metadata: {
          bucketName: bucket.name,
          added: created.map((c) => c.name),
          skipped,
        },
        requestMeta,
      },
      tx
    );

    return { items: created, skipped };
  });
}

export async function updateActivity(
  activityId: string,
  input: { name?: string; defaultTatDays?: number | null; isActive?: boolean },
  actor: AuthUser,
  requestMeta: RequestMeta
) {
  const [updated] = await db
    .update(crmActivities)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.defaultTatDays !== undefined ? { defaultTatDays: input.defaultTatDays } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    })
    .where(eq(crmActivities.id, activityId))
    .returning();

  if (!updated) throw Errors.notFound('Activity not found.');

  await writeAuditLog({
    actorId: actor.id,
    actorUsername: actor.username,
    action: 'activity.updated',
    entityType: 'activity',
    entityId: updated.id,
    metadata: { name: updated.name, isActive: updated.isActive },
    requestMeta,
  });

  return updated;
}
