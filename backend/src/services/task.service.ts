import { and, desc, eq, gte, ilike, isNull, lt, lte, ne, or, sql } from 'drizzle-orm';
import {
  PERMISSIONS,
  type ErrorCategory,
  type FollowupType,
  type ReviewResult,
  type TaskPriority,
  type TaskStatus,
} from '../config/constants';
import { db } from '../db';
import {
  clients,
  crmActivities,
  crmBuckets,
  taskFollowups,
  taskReviews,
  tasks,
  users,
} from '../db/schema';
import type { AuthUser, RequestMeta } from '../types/auth.types';
import { Errors } from '../utils/AppError';
import { decodeDateIdCursor, encodeCursor } from '../utils/cursor';
import { getUtcToday, isTaskOverdue, parseRangeEnd, parseRangeStart } from '../utils/dates';
import { decryptNullableText, decryptText, encryptNullableText, encryptText } from '../utils/encryption';
import { writeAuditLog } from './audit.service';

export interface TaskFilterInput {
  search?: string;
  status?: TaskStatus;
  bucketId?: string;
  clientId?: string;
  assigneeId?: string;
  startDate?: string;
  endDate?: string;
  overdueOnly?: boolean;
  page?: number;
  cursor?: string;
  limit?: number;
}

function isTeamLeader(actor: AuthUser): boolean {
  return !actor.isSystemAdmin && actor.permissionSet.has(PERMISSIONS.TASKS_ASSIGN);
}

function canViewAllTasks(actor: AuthUser): boolean {
  return (
    actor.isSystemAdmin ||
    (!isTeamLeader(actor) && actor.permissionSet.has(PERMISSIONS.TASKS_VIEW_ALL))
  );
}

function buildTaskVisibilityCondition(actor: AuthUser) {
  if (canViewAllTasks(actor)) return undefined;
  if (isTeamLeader(actor)) {
    return or(
      eq(tasks.assigneeId, actor.id),
      sql`EXISTS (SELECT 1 FROM users dr WHERE dr.id = "tasks"."assignee_id" AND dr.manager_id = ${actor.id})`
    )!;
  }
  return eq(tasks.assigneeId, actor.id);
}

async function canAccessAssignee(actor: AuthUser, assigneeId: string): Promise<boolean> {
  if (canViewAllTasks(actor) || assigneeId === actor.id) return true;
  if (!isTeamLeader(actor)) return false;
  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, assigneeId), eq(users.managerId, actor.id)))
    .limit(1);
  return Boolean(row);
}

function normalizeChecklistState(state: boolean[] | null | undefined, length: number): boolean[] {
  const arr = Array.isArray(state) ? state : [];
  return Array.from({ length }, (_, idx) => Boolean(arr[idx]));
}

function buildTaskConditions(filter: TaskFilterInput, actor: AuthUser, today: string) {
  const conditions = [isNull(tasks.deletedAt)];

  const visibility = buildTaskVisibilityCondition(actor);
  if (visibility) {
    conditions.push(visibility);
  }
  if (filter.assigneeId && (canViewAllTasks(actor) || isTeamLeader(actor))) {
    conditions.push(eq(tasks.assigneeId, filter.assigneeId));
  }

  if (filter.status) {
    conditions.push(eq(tasks.status, filter.status));
  }
  if (filter.bucketId) {
    conditions.push(eq(tasks.bucketId, filter.bucketId));
  }
  if (filter.clientId) {
    conditions.push(eq(tasks.clientId, filter.clientId));
  }
  if (filter.overdueOnly) {
    conditions.push(and(ne(tasks.status, 'Completed'), lt(tasks.dueDate, today))!);
  }
  if (filter.startDate) {
    conditions.push(gte(tasks.createdAt, parseRangeStart(filter.startDate)));
  }
  if (filter.endDate) {
    conditions.push(lte(tasks.createdAt, parseRangeEnd(filter.endDate)));
  }
  if (filter.search) {
    const pattern = `%${filter.search}%`;
    conditions.push(
      or(
        ilike(tasks.taskCode, pattern),
        ilike(tasks.activityLabel, pattern),
        ilike(clients.name, pattern),
        ilike(clients.clientCode, pattern)
      )!
    );
  }
  return and(...conditions);
}

export async function listTasks(filter: TaskFilterInput, actor: AuthUser) {
  const today = getUtcToday();
  const page = filter.page ?? 1;
  const limit = filter.limit ?? 25;
  const baseWhere = buildTaskConditions(filter, actor, today);
  const decodedCursor = filter.cursor ? decodeDateIdCursor(filter.cursor) : null;
  const dataWhere = decodedCursor
    ? and(
        baseWhere,
        sql`("tasks"."created_at", "tasks"."id") < (${new Date(decodedCursor.createdAt).toISOString()}::timestamptz, ${decodedCursor.id}::uuid)`
      )
    : baseWhere;

  const useCursor = Boolean(decodedCursor) || page <= 1;
  const offset = useCursor ? 0 : (page - 1) * limit;

  const countQuery = decodedCursor
    ? Promise.resolve(null)
    : filter.search
      ? db
          .select({ total: sql<number>`count(*)::int` })
          .from(tasks)
          .innerJoin(clients, eq(clients.id, tasks.clientId))
          .where(baseWhere)
      : db
          .select({ total: sql<number>`count(*)::int` })
          .from(tasks)
          .where(baseWhere);

  const [rows, countRows] = await Promise.all([
    db
      .select({
        id: tasks.id,
        taskCode: tasks.taskCode,
        clientId: tasks.clientId,
        clientCode: clients.clientCode,
        clientName: clients.name,
        bucketId: tasks.bucketId,
        bucketName: crmBuckets.name,
        bucketNature: crmBuckets.nature,
        bucketFrequency: crmBuckets.frequency,
        bucketChecklist: crmBuckets.checklist,
        activityId: tasks.activityId,
        activityLabel: tasks.activityLabel,
        refNo: tasks.refNo,
        assigneeId: tasks.assigneeId,
        assigneeName: sql<string>`assignee.display_name`,
        checkerId: tasks.checkerId,
        checkerName: sql<string | null>`checker.display_name`,
        receivedDate: tasks.receivedDate,
        dueDate: tasks.dueDate,
        closedDate: tasks.closedDate,
        priority: tasks.priority,
        status: tasks.status,
        notes: tasks.notes,
        checklistState: tasks.checklistState,
        errorCount: tasks.errorCount,
        followupCount: sql<number>`(SELECT count(*)::int FROM task_followups tf WHERE tf.task_id = "tasks"."id")`,
        submittedAt: tasks.submittedAt,
        checkedAt: tasks.checkedAt,
        createdAt: tasks.createdAt,
        updatedAt: tasks.updatedAt,
      })
      .from(tasks)
      .innerJoin(clients, eq(clients.id, tasks.clientId))
      .innerJoin(crmBuckets, eq(crmBuckets.id, tasks.bucketId))
      .innerJoin(sql`users assignee`, sql`assignee.id = ${tasks.assigneeId}`)
      .leftJoin(sql`users checker`, sql`checker.id = ${tasks.checkerId}`)
      .where(dataWhere)
      .orderBy(sql`"tasks"."created_at" DESC NULLS LAST`, sql`"tasks"."id" DESC NULLS LAST`)
      .limit(limit + 1)
      .offset(offset),
    countQuery,
  ]);

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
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

  return {
    items: pageRows.map((r) => {
      const checklist = Array.isArray(r.bucketChecklist) ? r.bucketChecklist : [];
      const state = normalizeChecklistState(r.checklistState, checklist.length);
      return {
        ...r,
        refNo: decryptNullableText(r.refNo),
        notes: decryptText(r.notes),
        bucketChecklist: checklist,
        checklistState: state,
        checklistDoneCount: state.filter(Boolean).length,
        checklistTotalCount: checklist.length,
        isOverdue: isTaskOverdue(r.status, r.dueDate, today),
      };
    }),
    pagination: {
      page,
      limit,
      total: total ?? 0,
      totalPages: total !== undefined ? Math.max(1, Math.ceil(total / limit)) : 1,
      hasMore,
      nextCursor,
    },
  };
}

export async function listTasksForExport(filter: TaskFilterInput, actor: AuthUser) {
  const today = getUtcToday();
  const whereClause = buildTaskConditions(filter, actor, today);

  const rows = await db
    .select({
      taskCode: tasks.taskCode,
      clientName: clients.name,
      clientCode: clients.clientCode,
      refNo: tasks.refNo,
      bucketName: crmBuckets.name,
      bucketNature: crmBuckets.nature,
      bucketFrequency: crmBuckets.frequency,
      activityLabel: tasks.activityLabel,
      assigneeName: sql<string>`assignee.display_name`,
      checkerName: sql<string | null>`checker.display_name`,
      receivedDate: tasks.receivedDate,
      dueDate: tasks.dueDate,
      closedDate: tasks.closedDate,
      priority: tasks.priority,
      status: tasks.status,
      errorCount: tasks.errorCount,
      notes: tasks.notes,
      errorCategories: sql<string | null>`(
        SELECT string_agg(tr.error_category, '; ')
        FROM task_reviews tr
        WHERE tr.task_id = ${tasks.id} AND tr.error_category IS NOT NULL
      )`,
    })
    .from(tasks)
    .innerJoin(clients, eq(clients.id, tasks.clientId))
    .innerJoin(crmBuckets, eq(crmBuckets.id, tasks.bucketId))
    .innerJoin(sql`users assignee`, sql`assignee.id = ${tasks.assigneeId}`)
    .leftJoin(sql`users checker`, sql`checker.id = ${tasks.checkerId}`)
    .where(whereClause)
    .orderBy(desc(tasks.createdAt))
    .limit(5000);

  return rows.map((r) => ({
    ...r,
    refNo: decryptNullableText(r.refNo) ?? '',
    notes: decryptText(r.notes),
    checkerName: r.checkerName ?? '',
    closedDate: r.closedDate ?? '',
    firstTimeRight:
      r.status === 'Completed' ? (r.errorCount === 0 ? 'Yes' : 'No') : 'Pending',
    onTimeTat:
      r.status === 'Completed'
        ? !r.closedDate || r.closedDate <= r.dueDate
          ? 'On-Time'
          : 'Late'
        : isTaskOverdue(r.status, r.dueDate, today)
          ? 'Breached'
          : 'On-Track',
    overdue: isTaskOverdue(r.status, r.dueDate, today) ? 'Yes' : 'No',
    errorCategories: r.errorCategories ?? '',
  }));
}

export async function getTaskDetail(taskId: string, actor: AuthUser) {
  const today = getUtcToday();
  const [[task], reviews, followups] = await Promise.all([
    db
      .select({
        id: tasks.id,
        taskCode: tasks.taskCode,
        clientId: tasks.clientId,
        clientCode: clients.clientCode,
        clientName: clients.name,
        bucketId: tasks.bucketId,
        bucketName: crmBuckets.name,
        bucketNature: crmBuckets.nature,
        bucketFrequency: crmBuckets.frequency,
        bucketTatDays: crmBuckets.tatDays,
        bucketChecklist: crmBuckets.checklist,
        activityId: tasks.activityId,
        activityLabel: tasks.activityLabel,
        refNo: tasks.refNo,
        assigneeId: tasks.assigneeId,
        assigneeName: sql<string>`assignee.display_name`,
        checkerId: tasks.checkerId,
        checkerName: sql<string | null>`checker.display_name`,
        receivedDate: tasks.receivedDate,
        dueDate: tasks.dueDate,
        closedDate: tasks.closedDate,
        priority: tasks.priority,
        status: tasks.status,
        notes: tasks.notes,
        checklistState: tasks.checklistState,
        errorCount: tasks.errorCount,
        followupCount: sql<number>`(SELECT count(*)::int FROM task_followups tf WHERE tf.task_id = "tasks"."id")`,
        submittedAt: tasks.submittedAt,
        checkedAt: tasks.checkedAt,
        createdAt: tasks.createdAt,
        updatedAt: tasks.updatedAt,
      })
      .from(tasks)
      .innerJoin(clients, eq(clients.id, tasks.clientId))
      .innerJoin(crmBuckets, eq(crmBuckets.id, tasks.bucketId))
      .innerJoin(sql`users assignee`, sql`assignee.id = ${tasks.assigneeId}`)
      .leftJoin(sql`users checker`, sql`checker.id = ${tasks.checkerId}`)
      .where(and(eq(tasks.id, taskId), isNull(tasks.deletedAt)))
      .limit(1),
    db
      .select({
        id: taskReviews.id,
        checkerId: taskReviews.checkerId,
        checkerName: users.displayName,
        result: taskReviews.result,
        errorCategory: taskReviews.errorCategory,
        remarks: taskReviews.remarks,
        reviewedAt: taskReviews.reviewedAt,
      })
      .from(taskReviews)
      .innerJoin(users, eq(users.id, taskReviews.checkerId))
      .where(eq(taskReviews.taskId, taskId))
      .orderBy(desc(taskReviews.reviewedAt)),
    db
      .select({
        id: taskFollowups.id,
        type: taskFollowups.type,
        note: taskFollowups.note,
        nextFollowupDate: taskFollowups.nextFollowupDate,
        createdByName: users.displayName,
        createdAt: taskFollowups.createdAt,
      })
      .from(taskFollowups)
      .innerJoin(users, eq(users.id, taskFollowups.createdBy))
      .where(eq(taskFollowups.taskId, taskId))
      .orderBy(desc(taskFollowups.createdAt)),
  ]);

  if (!task) throw Errors.notFound('Task not found.');

  if (!(await canAccessAssignee(actor, task.assigneeId))) {
    throw Errors.forbidden('You can only view tasks assigned to you or your team.');
  }

  const checklist = Array.isArray(task.bucketChecklist) ? task.bucketChecklist : [];
  const state = normalizeChecklistState(task.checklistState, checklist.length);

  return {
    ...task,
    refNo: decryptNullableText(task.refNo),
    notes: decryptText(task.notes),
    bucketChecklist: checklist,
    checklistState: state,
    checklistDoneCount: state.filter(Boolean).length,
    checklistTotalCount: checklist.length,
    isOverdue: isTaskOverdue(task.status, task.dueDate, today),
    reviews: reviews.map((rev) => ({
      ...rev,
      remarks: decryptText(rev.remarks),
    })),
    followups: followups.map((f) => ({
      ...f,
      note: decryptText(f.note),
    })),
  };
}

export async function createTask(
  input: {
    clientId: string;
    bucketId: string;
    activityId?: string | null;
    activityLabel: string;
    refNo?: string | null;
    assigneeId: string;
    checkerId?: string | null;
    receivedDate: string;
    dueDate: string;
    priority: TaskPriority;
    status: 'Pending' | 'In Progress';
    notes: string;
  },
  actor: AuthUser,
  requestMeta: RequestMeta
) {
  if (input.checkerId && input.checkerId === input.assigneeId) {
    throw Errors.badRequest(
      'The assigned checker cannot be the same employee as the assignee (maker-checker rule).',
      undefined,
      'SELF_CHECK_FORBIDDEN'
    );
  }

  if (input.dueDate < input.receivedDate) {
    throw Errors.badRequest('Due date cannot be earlier than received date.');
  }

  const [[client], [bucket], [assignee], actRows] = await Promise.all([
    db.select({ id: clients.id }).from(clients).where(eq(clients.id, input.clientId)).limit(1),
    db
      .select({ id: crmBuckets.id, checklist: crmBuckets.checklist })
      .from(crmBuckets)
      .where(eq(crmBuckets.id, input.bucketId))
      .limit(1),
    db
      .select({ id: users.id, isActive: users.isActive, managerId: users.managerId })
      .from(users)
      .where(eq(users.id, input.assigneeId))
      .limit(1),
    input.activityId
      ? db
          .select({ id: crmActivities.id, bucketId: crmActivities.bucketId })
          .from(crmActivities)
          .where(eq(crmActivities.id, input.activityId))
          .limit(1)
      : Promise.resolve([]),
  ]);

  if (!client) throw Errors.badRequest('Selected client does not exist.');
  if (!bucket) throw Errors.badRequest('Selected CRM bucket does not exist.');
  if (!assignee || !assignee.isActive) {
    throw Errors.badRequest('Assigned employee does not exist or is inactive.');
  }
  if (isTeamLeader(actor) && assignee.managerId !== actor.id) {
    throw Errors.forbidden(
      'Team Leaders can only assign tasks to their own direct team members.',
      'TEAM_SCOPE_VIOLATION'
    );
  }
  if (input.activityId) {
    const act = actRows[0];
    if (!act || act.bucketId !== input.bucketId) {
      throw Errors.badRequest('Selected activity does not belong to the chosen bucket.');
    }
  }

  const checklistLen = Array.isArray(bucket.checklist) ? bucket.checklist.length : 0;
  const initialChecklistState = Array.from({ length: checklistLen }, () => false);

  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(tasks)
      .values({
        taskCode: sql`'OP-' || nextval('task_code_seq')`,
        clientId: input.clientId,
        bucketId: input.bucketId,
        activityId: input.activityId ?? null,
        activityLabel: input.activityLabel,
        refNo: encryptNullableText(input.refNo?.trim() || null),
        assigneeId: input.assigneeId,
        checkerId: input.checkerId ?? null,
        receivedDate: input.receivedDate,
        dueDate: input.dueDate,
        priority: input.priority,
        status: input.status,
        notes: encryptText(input.notes),
        checklistState: initialChecklistState,
        createdBy: actor.id,
      })
      .returning();

    await writeAuditLog(
      {
        actorId: actor.id,
        actorUsername: actor.username,
        action: 'task.created',
        entityType: 'task',
        entityId: row.id,
        metadata: { taskCode: row.taskCode, assigneeId: row.assigneeId },
        requestMeta,
      },
      tx
    );
    return row;
  });

  return getTaskDetail(created.id, actor);
}

export async function updateTask(
  taskId: string,
  input: {
    clientId?: string;
    bucketId?: string;
    activityId?: string | null;
    activityLabel?: string;
    refNo?: string | null;
    assigneeId?: string;
    checkerId?: string | null;
    receivedDate?: string;
    dueDate?: string;
    priority?: TaskPriority;
    status?: 'Pending' | 'In Progress';
    notes?: string;
  },
  actor: AuthUser,
  requestMeta: RequestMeta
) {
  const [existing] = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, taskId), isNull(tasks.deletedAt)))
    .limit(1);

  if (!existing) throw Errors.notFound('Task not found.');

  const canEdit = actor.isSystemAdmin || actor.permissionSet.has(PERMISSIONS.TASKS_EDIT);
  const canSubmitOwn =
    existing.assigneeId === actor.id && actor.permissionSet.has(PERMISSIONS.TASKS_SUBMIT);

  if (!canEdit && !canSubmitOwn) {
    throw Errors.forbidden('You do not have permission to edit this task.');
  }

  if (!canEdit && canSubmitOwn) {
    const allowedKeys = Object.keys(input).every((k) => k === 'status' || k === 'notes');
    if (!allowedKeys || (input.status && input.status !== 'In Progress')) {
      throw Errors.forbidden('You can only mark your own task as In Progress or update notes.');
    }
    if (existing.status === 'Completed' || existing.status === 'Submitted for Review') {
      throw Errors.conflict('Cannot edit a task that is already submitted or completed.');
    }
  }

  const nextAssignee = input.assigneeId ?? existing.assigneeId;
  if (isTeamLeader(actor)) {
    const allowedExisting = await canAccessAssignee(actor, existing.assigneeId);
    if (!allowedExisting) {
      throw Errors.forbidden('You can only edit tasks assigned to you or your team.');
    }
    if (input.assigneeId && input.assigneeId !== existing.assigneeId) {
      const [targetUser] = await db
        .select({ id: users.id, managerId: users.managerId, isActive: users.isActive })
        .from(users)
        .where(eq(users.id, input.assigneeId))
        .limit(1);
      if (!targetUser || !targetUser.isActive || targetUser.managerId !== actor.id) {
        throw Errors.forbidden(
          'Team Leaders can only assign tasks to their own direct team members.',
          'TEAM_SCOPE_VIOLATION'
        );
      }
    }
  }
  const nextChecker = input.checkerId !== undefined ? input.checkerId : existing.checkerId;
  if (nextChecker && nextChecker === nextAssignee) {
    throw Errors.badRequest(
      'The assigned checker cannot be the same employee as the assignee.',
      undefined,
      'SELF_CHECK_FORBIDDEN'
    );
  }

  const nextReceived = input.receivedDate ?? existing.receivedDate;
  const nextDue = input.dueDate ?? existing.dueDate;
  if (nextDue < nextReceived) {
    throw Errors.badRequest('Due date cannot be earlier than received date.');
  }

  await db
    .update(tasks)
    .set({
      ...(input.clientId !== undefined ? { clientId: input.clientId } : {}),
      ...(input.bucketId !== undefined ? { bucketId: input.bucketId } : {}),
      ...(input.activityId !== undefined ? { activityId: input.activityId } : {}),
      ...(input.activityLabel !== undefined ? { activityLabel: input.activityLabel } : {}),
      ...(input.refNo !== undefined ? { refNo: encryptNullableText(input.refNo?.trim() || null) } : {}),
      ...(input.assigneeId !== undefined ? { assigneeId: input.assigneeId } : {}),
      ...(input.checkerId !== undefined ? { checkerId: input.checkerId } : {}),
      ...(input.receivedDate !== undefined ? { receivedDate: input.receivedDate } : {}),
      ...(input.dueDate !== undefined ? { dueDate: input.dueDate } : {}),
      ...(input.priority !== undefined ? { priority: input.priority } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.notes !== undefined ? { notes: encryptText(input.notes) } : {}),
      updatedAt: new Date(),
    })
    .where(eq(tasks.id, taskId));

  await writeAuditLog({
    actorId: actor.id,
    actorUsername: actor.username,
    action: 'task.updated',
    entityType: 'task',
    entityId: taskId,
    metadata: { taskCode: existing.taskCode, updatedFields: Object.keys(input) },
    requestMeta,
  });

  return getTaskDetail(taskId, actor);
}

export async function updateTaskChecklist(
  taskId: string,
  checklistState: boolean[],
  actor: AuthUser
) {
  const [row] = await db
    .select({
      id: tasks.id,
      assigneeId: tasks.assigneeId,
      status: tasks.status,
      checklist: crmBuckets.checklist,
    })
    .from(tasks)
    .innerJoin(crmBuckets, eq(crmBuckets.id, tasks.bucketId))
    .where(and(eq(tasks.id, taskId), isNull(tasks.deletedAt)))
    .limit(1);

  if (!row) throw Errors.notFound('Task not found.');
  if (row.status === 'Completed') {
    throw Errors.conflict('Completed tasks cannot be modified.');
  }

  const canModify =
    actor.isSystemAdmin ||
    actor.permissionSet.has(PERMISSIONS.TASKS_EDIT) ||
    row.assigneeId === actor.id;
  if (!canModify) {
    throw Errors.forbidden('You do not have permission to update this checklist.');
  }

  const requiredLen = Array.isArray(row.checklist) ? row.checklist.length : 0;
  const normalized = normalizeChecklistState(checklistState, requiredLen);
  const nextStatus =
    row.status === 'Pending' && normalized.some(Boolean) ? 'In Progress' : row.status;

  await db
    .update(tasks)
    .set({
      checklistState: normalized,
      status: nextStatus,
      updatedAt: new Date(),
    })
    .where(eq(tasks.id, taskId));

  return getTaskDetail(taskId, actor);
}

export async function addTaskFollowup(
  taskId: string,
  input: { type: FollowupType; note: string; nextFollowupDate?: string | null },
  actor: AuthUser,
  requestMeta: RequestMeta
) {
  const [existing] = await db
    .select({ id: tasks.id, taskCode: tasks.taskCode, assigneeId: tasks.assigneeId })
    .from(tasks)
    .where(and(eq(tasks.id, taskId), isNull(tasks.deletedAt)))
    .limit(1);

  if (!existing) throw Errors.notFound('Task not found.');
  if (!(await canAccessAssignee(actor, existing.assigneeId))) {
    throw Errors.forbidden('You can only log follow-ups on tasks assigned to you or your team.');
  }

  await db.transaction(async (tx) => {
    await tx.insert(taskFollowups).values({
      taskId,
      type: input.type,
      note: encryptText(input.note),
      nextFollowupDate: input.nextFollowupDate?.trim() || null,
      createdBy: actor.id,
    });

    await writeAuditLog(
      {
        actorId: actor.id,
        actorUsername: actor.username,
        action: 'task.followup_logged',
        entityType: 'task',
        entityId: taskId,
        metadata: { taskCode: existing.taskCode, type: input.type },
        requestMeta,
      },
      tx
    );
  });

  return getTaskDetail(taskId, actor);
}

export interface FollowupFilterInput {
  search?: string;
  type?: FollowupType;
  startDate?: string;
  endDate?: string;
  dueOnly?: boolean;
  page?: number;
  cursor?: string;
  limit?: number;
}

export async function listFollowups(filter: FollowupFilterInput, actor: AuthUser) {
  const today = getUtcToday();
  const page = filter.page ?? 1;
  const limit = filter.limit ?? 25;

  const baseConditions = [isNull(tasks.deletedAt)];
  const visibility = buildTaskVisibilityCondition(actor);
  if (visibility) {
    baseConditions.push(visibility);
  }
  const summaryWhere = and(...baseConditions);

  const filterConditions = [...baseConditions];
  if (filter.type) {
    filterConditions.push(eq(taskFollowups.type, filter.type));
  }
  if (filter.dueOnly) {
    filterConditions.push(
      and(
        sql`${taskFollowups.nextFollowupDate} IS NOT NULL`,
        lte(taskFollowups.nextFollowupDate, today),
        sql`${tasks.status} <> 'Completed'`
      )!
    );
  }
  if (filter.startDate) {
    filterConditions.push(gte(taskFollowups.createdAt, parseRangeStart(filter.startDate)));
  }
  if (filter.endDate) {
    filterConditions.push(lte(taskFollowups.createdAt, parseRangeEnd(filter.endDate)));
  }
  if (filter.search) {
    const pattern = `%${filter.search}%`;
    filterConditions.push(
      or(
        ilike(tasks.taskCode, pattern),
        ilike(tasks.activityLabel, pattern),
        ilike(clients.name, pattern),
        ilike(clients.clientCode, pattern)
      )!
    );
  }
  const baseWhere = and(...filterConditions);
  const decodedCursor = filter.cursor ? decodeDateIdCursor(filter.cursor) : null;
  const dataWhere = decodedCursor
    ? and(
        baseWhere,
        sql`("task_followups"."created_at", "task_followups"."id") < (${new Date(decodedCursor.createdAt).toISOString()}::timestamptz, ${decodedCursor.id}::uuid)`
      )
    : baseWhere;

  const useCursor = Boolean(decodedCursor) || page <= 1;
  const offset = useCursor ? 0 : (page - 1) * limit;

  const [rows, countRows, summaryRows] = await Promise.all([
    db
      .select({
        id: taskFollowups.id,
        taskId: tasks.id,
        taskCode: tasks.taskCode,
        taskStatus: tasks.status,
        clientId: clients.id,
        clientCode: clients.clientCode,
        clientName: clients.name,
        bucketName: crmBuckets.name,
        activityLabel: tasks.activityLabel,
        assigneeName: sql<string>`assignee.display_name`,
        type: taskFollowups.type,
        note: taskFollowups.note,
        nextFollowupDate: taskFollowups.nextFollowupDate,
        createdByName: sql<string>`author.display_name`,
        createdAt: taskFollowups.createdAt,
      })
      .from(taskFollowups)
      .innerJoin(tasks, eq(tasks.id, taskFollowups.taskId))
      .innerJoin(clients, eq(clients.id, tasks.clientId))
      .innerJoin(crmBuckets, eq(crmBuckets.id, tasks.bucketId))
      .innerJoin(sql`users assignee`, sql`assignee.id = ${tasks.assigneeId}`)
      .innerJoin(sql`users author`, sql`author.id = ${taskFollowups.createdBy}`)
      .where(dataWhere)
      .orderBy(
        sql`"task_followups"."created_at" DESC NULLS LAST`,
        sql`"task_followups"."id" DESC NULLS LAST`
      )
      .limit(limit + 1)
      .offset(offset),
    decodedCursor
      ? Promise.resolve(null)
      : db
          .select({ total: sql<number>`count(*)::int` })
          .from(taskFollowups)
          .innerJoin(tasks, eq(tasks.id, taskFollowups.taskId))
          .innerJoin(clients, eq(clients.id, tasks.clientId))
          .where(baseWhere),
    decodedCursor
      ? Promise.resolve(null)
      : db
          .select({
            total: sql<number>`count(*)::int`,
            dueTodayOrOverdue: sql<number>`count(*) FILTER (WHERE ${taskFollowups.nextFollowupDate} IS NOT NULL AND ${taskFollowups.nextFollowupDate} <= ${today} AND ${tasks.status} <> 'Completed')::int`,
            upcoming: sql<number>`count(*) FILTER (WHERE ${taskFollowups.nextFollowupDate} IS NOT NULL AND ${taskFollowups.nextFollowupDate} > ${today} AND ${tasks.status} <> 'Completed')::int`,
          })
          .from(taskFollowups)
          .innerJoin(tasks, eq(tasks.id, taskFollowups.taskId))
          .where(summaryWhere),
  ]);

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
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
  const summaryRow = summaryRows ? summaryRows[0] : undefined;

  return {
    items: pageRows.map((r) => ({
      ...r,
      note: decryptText(r.note),
      isNextDue:
        Boolean(r.nextFollowupDate) &&
        r.nextFollowupDate! <= today &&
        r.taskStatus !== 'Completed',
    })),
    summary: {
      total: summaryRow?.total ?? 0,
      dueTodayOrOverdue: summaryRow?.dueTodayOrOverdue ?? 0,
      upcoming: summaryRow?.upcoming ?? 0,
    },
    pagination: {
      page,
      limit,
      total: total ?? 0,
      totalPages: total !== undefined ? Math.max(1, Math.ceil(total / limit)) : 1,
      hasMore,
      nextCursor,
    },
  };
}

export async function submitTaskForReview(
  taskId: string,
  notes: string | undefined,
  actor: AuthUser,
  requestMeta: RequestMeta
) {
  const [existing] = await db
    .select({
      id: tasks.id,
      taskCode: tasks.taskCode,
      assigneeId: tasks.assigneeId,
      status: tasks.status,
      checklistState: tasks.checklistState,
      bucketChecklist: crmBuckets.checklist,
    })
    .from(tasks)
    .innerJoin(crmBuckets, eq(crmBuckets.id, tasks.bucketId))
    .where(and(eq(tasks.id, taskId), isNull(tasks.deletedAt)))
    .limit(1);

  if (!existing) throw Errors.notFound('Task not found.');
  if (existing.assigneeId !== actor.id && !actor.isSystemAdmin) {
    throw Errors.forbidden('Only the assigned employee can submit this task for review.');
  }
  if (existing.status === 'Completed') {
    throw Errors.conflict('Completed tasks cannot be re-submitted.');
  }
  if (existing.status === 'Submitted for Review') {
    throw Errors.conflict('Task is already waiting in the checker queue.');
  }

  const checklist = Array.isArray(existing.bucketChecklist) ? existing.bucketChecklist : [];
  if (checklist.length > 0) {
    const normalized = normalizeChecklistState(existing.checklistState, checklist.length);
    if (!normalized.every(Boolean)) {
      throw Errors.badRequest(
        'Please complete all pre-submission checklist items before submitting for QC review.',
        undefined,
        'CHECKLIST_INCOMPLETE'
      );
    }
  }

  await db
    .update(tasks)
    .set({
      status: 'Submitted for Review',
      submittedAt: new Date(),
      ...(notes !== undefined && notes.trim().length > 0 ? { notes: encryptText(notes) } : {}),
      updatedAt: new Date(),
    })
    .where(eq(tasks.id, taskId));

  await writeAuditLog({
    actorId: actor.id,
    actorUsername: actor.username,
    action: 'task.submitted',
    entityType: 'task',
    entityId: taskId,
    metadata: { taskCode: existing.taskCode },
    requestMeta,
  });

  return getTaskDetail(taskId, actor);
}

export async function verifyTask(
  taskId: string,
  input: { result: ReviewResult; errorCategory?: ErrorCategory | null; remarks?: string },
  actor: AuthUser,
  requestMeta: RequestMeta
) {
  const safeRemarks = (input.remarks ?? '').trim();
  const safeCategory = input.result === 'approve' ? null : (input.errorCategory ?? null);
  const today = getUtcToday();

  await db.transaction(async (tx) => {
    const locked = await tx.execute(sql`
      SELECT id, task_code, assignee_id, status, error_count
      FROM tasks
      WHERE id = ${taskId} AND deleted_at IS NULL
      FOR UPDATE
    `);

    const existing = locked.rows[0] as
      | {
          id: string;
          task_code: string;
          assignee_id: string;
          status: string;
          error_count: number;
        }
      | undefined;

    if (!existing) throw Errors.notFound('Task not found.');
    if (existing.assignee_id === actor.id) {
      throw Errors.forbidden(
        'Maker-checker policy: you cannot verify or approve your own task.',
        'SELF_CHECK_FORBIDDEN'
      );
    }
    if (isTeamLeader(actor)) {
      const dr = await tx.execute(sql`
        SELECT 1 FROM users WHERE id = ${existing.assignee_id} AND manager_id = ${actor.id} LIMIT 1
      `);
      if (dr.rows.length === 0) {
        throw Errors.forbidden(
          'Team Leaders can only verify tasks assigned to their own direct team members.',
          'TEAM_SCOPE_VIOLATION'
        );
      }
    }
    if (existing.status !== 'Submitted for Review') {
      throw Errors.conflict('Only tasks currently submitted for review can be verified.');
    }

    const now = new Date();
    const nextStatus = input.result === 'reject' ? 'Rejected' : 'Completed';
    const nextErrorCount =
      input.result === 'reject' || input.result === 'approve_with_error'
        ? existing.error_count + 1
        : existing.error_count;

    await tx.insert(taskReviews).values({
      taskId,
      checkerId: actor.id,
      result: input.result,
      errorCategory: safeCategory,
      remarks: encryptText(safeRemarks),
      reviewedAt: now,
    });

    await tx
      .update(tasks)
      .set({
        status: nextStatus,
        checkerId: actor.id,
        errorCount: nextErrorCount,
        checkedAt: now,
        closedDate: nextStatus === 'Completed' ? today : null,
        updatedAt: now,
      })
      .where(eq(tasks.id, taskId));

    await writeAuditLog(
      {
        actorId: actor.id,
        actorUsername: actor.username,
        action: `task.verified.${input.result}`,
        entityType: 'task',
        entityId: taskId,
        metadata: {
          taskCode: existing.task_code,
          result: input.result,
          errorCategory: safeCategory,
          remarks: safeRemarks,
        },
        requestMeta,
      },
      tx
    );
  });

  return getTaskDetail(taskId, actor);
}

export async function softDeleteTask(
  taskId: string,
  actor: AuthUser,
  requestMeta: RequestMeta
) {
  const [existing] = await db
    .select({ id: tasks.id, taskCode: tasks.taskCode })
    .from(tasks)
    .where(and(eq(tasks.id, taskId), isNull(tasks.deletedAt)))
    .limit(1);

  if (!existing) throw Errors.notFound('Task not found.');

  await db
    .update(tasks)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(eq(tasks.id, taskId));

  await writeAuditLog({
    actorId: actor.id,
    actorUsername: actor.username,
    action: 'task.deleted',
    entityType: 'task',
    entityId: taskId,
    metadata: { taskCode: existing.taskCode },
    requestMeta,
  });
}
