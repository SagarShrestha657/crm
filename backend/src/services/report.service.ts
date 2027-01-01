import { and, asc, desc, eq, isNotNull, isNull, or, sql } from 'drizzle-orm';
import { ERROR_CATEGORIES, PERMISSIONS } from '../config/constants';
import { db } from '../db';
import { clients, crmBuckets, taskReviews, tasks, users } from '../db/schema';
import type { AuthUser } from '../types/auth.types';
import { getUtcToday, isTaskOverdue } from '../utils/dates';

function isTeamLeaderActor(actor: AuthUser): boolean {
  return !actor.isSystemAdmin && actor.permissionSet.has(PERMISSIONS.TASKS_ASSIGN);
}

function getScopeMode(actor: AuthUser): 'all' | 'team' | 'own' {
  if (
    actor.isSystemAdmin ||
    (!isTeamLeaderActor(actor) &&
      (actor.permissionSet.has(PERMISSIONS.DASHBOARD_VIEW_ALL) ||
        actor.permissionSet.has(PERMISSIONS.TASKS_VIEW_ALL)))
  ) {
    return 'all';
  }
  if (isTeamLeaderActor(actor)) return 'team';
  return 'own';
}

function buildTaskScopeSql(actor: AuthUser, mode: 'all' | 'team' | 'own') {
  if (mode === 'all') return isNull(tasks.deletedAt);
  if (mode === 'team') {
    return and(
      isNull(tasks.deletedAt),
      or(
        eq(tasks.assigneeId, actor.id),
        sql`EXISTS (SELECT 1 FROM users dr WHERE dr.id = "tasks"."assignee_id" AND dr.manager_id = ${actor.id})`
      )!
    );
  }
  return and(isNull(tasks.deletedAt), eq(tasks.assigneeId, actor.id));
}

function calcPercent(part: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((part / total) * 100);
}

/**
 * First-Time-Right (FTR) / canonical accuracy formula:
 * error-free approved tasks / (approved + rejected tasks) * 100.
 */
function calcAccuracyPercent(errorFreeApproved: number, totalReviewed: number): number | null {
  if (totalReviewed === 0) return null;
  return Math.round((errorFreeApproved / totalReviewed) * 100);
}

export async function getDashboardSummary(actor: AuthUser) {
  const today = getUtcToday();
  const mode = getScopeMode(actor);
  const scopeCondition = buildTaskScopeSql(actor, mode);
  const bucketJoinCond = and(eq(tasks.bucketId, crmBuckets.id), scopeCondition);

  const [[kpiRow], recentRows, workloadRows, bucketHealthRows, errorRows, [clientCountRow]] =
    await Promise.all([
      db
        .select({
          total: sql<number>`count(*)::int`,
          open: sql<number>`count(*) FILTER (WHERE ${tasks.status} <> 'Completed')::int`,
          pending: sql<number>`count(*) FILTER (WHERE ${tasks.status} = 'Pending')::int`,
          inProgress: sql<number>`count(*) FILTER (WHERE ${tasks.status} = 'In Progress')::int`,
          completed: sql<number>`count(*) FILTER (WHERE ${tasks.status} = 'Completed')::int`,
          awaitingReview: sql<number>`count(*) FILTER (WHERE ${tasks.status} = 'Submitted for Review')::int`,
          rejected: sql<number>`count(*) FILTER (WHERE ${tasks.status} = 'Rejected')::int`,
          overdue: sql<number>`count(*) FILTER (WHERE ${tasks.status} <> 'Completed' AND ${tasks.dueDate} < ${today})::int`,
          dueTodayOrOverdue: sql<number>`count(*) FILTER (WHERE ${tasks.status} <> 'Completed' AND ${tasks.dueDate} <= ${today})::int`,
          errorFreeApproved: sql<number>`count(*) FILTER (WHERE ${tasks.status} = 'Completed' AND ${tasks.errorCount} = 0)::int`,
          reviewedTotal: sql<number>`count(*) FILTER (WHERE ${tasks.status} IN ('Completed', 'Rejected'))::int`,
          onTimeClosed: sql<number>`count(*) FILTER (WHERE ${tasks.status} = 'Completed' AND (${tasks.closedDate} IS NULL OR ${tasks.closedDate} <= ${tasks.dueDate}))::int`,
        })
        .from(tasks)
        .where(scopeCondition),
      db
        .select({
          id: tasks.id,
          taskCode: tasks.taskCode,
          clientName: clients.name,
          clientCode: clients.clientCode,
          bucketName: crmBuckets.name,
          activityLabel: tasks.activityLabel,
          assigneeId: tasks.assigneeId,
          assigneeName: sql<string>`assignee.display_name`,
          dueDate: tasks.dueDate,
          priority: tasks.priority,
          status: tasks.status,
          errorCount: tasks.errorCount,
        })
        .from(tasks)
        .innerJoin(clients, eq(clients.id, tasks.clientId))
        .innerJoin(crmBuckets, eq(crmBuckets.id, tasks.bucketId))
        .innerJoin(sql`users assignee`, sql`assignee.id = ${tasks.assigneeId}`)
        .where(scopeCondition)
        .orderBy(desc(tasks.createdAt))
        .limit(6),
      db
        .select({
          userId: users.id,
          displayName: users.displayName,
          dailyCapacity: users.dailyCapacity,
          total: sql<number>`count(${tasks.id})::int`,
          open: sql<number>`count(${tasks.id}) FILTER (WHERE ${tasks.status} <> 'Completed')::int`,
          inProgress: sql<number>`count(${tasks.id}) FILTER (WHERE ${tasks.status} = 'In Progress')::int`,
          completed: sql<number>`count(${tasks.id}) FILTER (WHERE ${tasks.status} = 'Completed')::int`,
          rejected: sql<number>`count(${tasks.id}) FILTER (WHERE ${tasks.status} = 'Rejected')::int`,
          overdue: sql<number>`count(${tasks.id}) FILTER (WHERE ${tasks.status} <> 'Completed' AND ${tasks.dueDate} < ${today})::int`,
        })
        .from(users)
        .leftJoin(tasks, and(eq(tasks.assigneeId, users.id), isNull(tasks.deletedAt)))
        .where(
          mode === 'all'
            ? and(eq(users.isActive, true), eq(users.isSystemAdmin, false))
            : mode === 'team'
              ? and(
                  eq(users.isActive, true),
                  or(eq(users.id, actor.id), eq(users.managerId, actor.id))!
                )
              : eq(users.id, actor.id)
        )
        .groupBy(users.id, users.displayName, users.dailyCapacity)
        .orderBy(desc(sql`count(${tasks.id})`), asc(users.displayName)),
      db
        .select({
          bucketId: crmBuckets.id,
          bucketName: crmBuckets.name,
          tatDays: crmBuckets.tatDays,
          total: sql<number>`count(${tasks.id})::int`,
          open: sql<number>`count(${tasks.id}) FILTER (WHERE ${tasks.status} <> 'Completed')::int`,
          breached: sql<number>`count(${tasks.id}) FILTER (WHERE ${tasks.status} <> 'Completed' AND ${tasks.dueDate} < ${today})::int`,
        })
        .from(crmBuckets)
        .leftJoin(tasks, bucketJoinCond)
        .where(eq(crmBuckets.isActive, true))
        .groupBy(crmBuckets.id, crmBuckets.name, crmBuckets.tatDays, crmBuckets.sortOrder)
        .orderBy(asc(crmBuckets.sortOrder), asc(crmBuckets.name)),
      db
        .select({
          category: taskReviews.errorCategory,
          count: sql<number>`count(*)::int`,
        })
        .from(taskReviews)
        .where(isNotNull(taskReviews.errorCategory))
        .groupBy(taskReviews.errorCategory),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(clients)
        .where(eq(clients.isActive, true)),
    ]);

  const errorMap = new Map<string, number>();
  for (const row of errorRows) {
    if (row.category) errorMap.set(row.category, row.count);
  }
  const errorBreakdown = ERROR_CATEGORIES.map((cat) => ({
    category: cat,
    count: errorMap.get(cat) ?? 0,
  }));

  const completedCount = kpiRow?.completed ?? 0;
  const onTimeClosed = kpiRow?.onTimeClosed ?? 0;

  return {
    scope: mode === 'all' ? 'all' : 'own',
    today,
    kpis: {
      total: kpiRow?.total ?? 0,
      open: kpiRow?.open ?? 0,
      pending: kpiRow?.pending ?? 0,
      inProgress: kpiRow?.inProgress ?? 0,
      completed: completedCount,
      awaitingReview: kpiRow?.awaitingReview ?? 0,
      rejected: kpiRow?.rejected ?? 0,
      overdue: kpiRow?.overdue ?? 0,
      dueTodayOrOverdue: kpiRow?.dueTodayOrOverdue ?? 0,
      errorFreeApproved: kpiRow?.errorFreeApproved ?? 0,
      reviewedTotal: kpiRow?.reviewedTotal ?? 0,
      onTimeClosed,
      onTimeTatPercent: completedCount > 0 ? Math.round((onTimeClosed / completedCount) * 100) : null,
      accuracyPercent: calcAccuracyPercent(
        kpiRow?.errorFreeApproved ?? 0,
        kpiRow?.reviewedTotal ?? 0
      ),
      clientCount: clientCountRow?.count ?? 0,
    },
    recentTasks: recentRows.map((r) => ({
      ...r,
      isOverdue: isTaskOverdue(r.status, r.dueDate, today),
    })),
    workload: workloadRows.map((w) => ({
      ...w,
      completedPercent: calcPercent(w.completed, w.total),
      inProgressPercent: calcPercent(w.inProgress, w.total),
      overduePercent: calcPercent(w.overdue, w.total),
      rejectedPercent: calcPercent(w.rejected, w.total),
    })),
    bucketHealth: bucketHealthRows,
    errorBreakdown,
  };
}

export async function getTeamPerformance(actor: AuthUser) {
  const today = getUtcToday();
  const mode = getScopeMode(actor);

  const memberFilter =
    mode === 'all'
      ? and(eq(users.isActive, true), eq(users.isSystemAdmin, false))
      : mode === 'team'
        ? and(
            eq(users.isActive, true),
            or(eq(users.id, actor.id), eq(users.managerId, actor.id))!
          )
        : eq(users.id, actor.id);

  const rows = await db
    .select({
      userId: users.id,
      username: users.username,
      displayName: users.displayName,
      roleName: sql<string>`r.name`,
      dailyCapacity: users.dailyCapacity,
      assigned: sql<number>`count(${tasks.id})::int`,
      open: sql<number>`count(${tasks.id}) FILTER (WHERE ${tasks.status} <> 'Completed')::int`,
      pending: sql<number>`count(${tasks.id}) FILTER (WHERE ${tasks.status} = 'Pending')::int`,
      inProgress: sql<number>`count(${tasks.id}) FILTER (WHERE ${tasks.status} = 'In Progress')::int`,
      completed: sql<number>`count(${tasks.id}) FILTER (WHERE ${tasks.status} = 'Completed')::int`,
      awaitingReview: sql<number>`count(${tasks.id}) FILTER (WHERE ${tasks.status} = 'Submitted for Review')::int`,
      rejected: sql<number>`count(${tasks.id}) FILTER (WHERE ${tasks.status} = 'Rejected')::int`,
      overdue: sql<number>`count(${tasks.id}) FILTER (WHERE ${tasks.status} <> 'Completed' AND ${tasks.dueDate} < ${today})::int`,
      errorFreeApproved: sql<number>`count(${tasks.id}) FILTER (WHERE ${tasks.status} = 'Completed' AND ${tasks.errorCount} = 0)::int`,
      reviewedTotal: sql<number>`count(${tasks.id}) FILTER (WHERE ${tasks.status} IN ('Completed', 'Rejected'))::int`,
      onTimeClosed: sql<number>`count(${tasks.id}) FILTER (WHERE ${tasks.status} = 'Completed' AND (${tasks.closedDate} IS NULL OR ${tasks.closedDate} <= ${tasks.dueDate}))::int`,
      qcReviewedCount: sql<number>`(SELECT count(*)::int FROM tasks ct WHERE ct.checker_id = "users"."id" AND ct.status = 'Completed' AND ct.deleted_at IS NULL)`,
    })
    .from(users)
    .innerJoin(sql`roles r`, sql`r.id = ${users.roleId}`)
    .leftJoin(tasks, and(eq(tasks.assigneeId, users.id), isNull(tasks.deletedAt)))
    .where(memberFilter)
    .groupBy(users.id, users.username, users.displayName, users.dailyCapacity, sql`r.name`)
    .orderBy(asc(users.displayName));

  return rows.map((r) => ({
    ...r,
    completedPercent: calcPercent(r.completed, r.assigned),
    inProgressPercent: calcPercent(r.inProgress, r.assigned),
    overduePercent: calcPercent(r.overdue, r.assigned),
    rejectedPercent: calcPercent(r.rejected, r.assigned),
    onTimeTatPercent: r.completed > 0 ? Math.round((r.onTimeClosed / r.completed) * 100) : null,
    accuracyPercent: calcAccuracyPercent(r.errorFreeApproved, r.reviewedTotal),
  }));
}

export async function getBucketSummary(actor: AuthUser) {
  const today = getUtcToday();
  const mode = getScopeMode(actor);
  const joinCond = and(eq(tasks.bucketId, crmBuckets.id), buildTaskScopeSql(actor, mode));

  return db
    .select({
      bucketId: crmBuckets.id,
      bucketName: crmBuckets.name,
      nature: crmBuckets.nature,
      frequency: crmBuckets.frequency,
      tatDays: crmBuckets.tatDays,
      total: sql<number>`count(${tasks.id})::int`,
      completed: sql<number>`count(${tasks.id}) FILTER (WHERE ${tasks.status} = 'Completed')::int`,
      open: sql<number>`count(${tasks.id}) FILTER (WHERE ${tasks.status} <> 'Completed')::int`,
      awaitingReview: sql<number>`count(${tasks.id}) FILTER (WHERE ${tasks.status} = 'Submitted for Review')::int`,
      overdue: sql<number>`count(${tasks.id}) FILTER (WHERE ${tasks.status} <> 'Completed' AND ${tasks.dueDate} < ${today})::int`,
    })
    .from(crmBuckets)
    .leftJoin(tasks, joinCond)
    .where(eq(crmBuckets.isActive, true))
    .groupBy(
      crmBuckets.id,
      crmBuckets.name,
      crmBuckets.nature,
      crmBuckets.frequency,
      crmBuckets.tatDays,
      crmBuckets.sortOrder
    )
    .orderBy(asc(crmBuckets.sortOrder), asc(crmBuckets.name));
}
