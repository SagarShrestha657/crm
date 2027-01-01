import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  bigserial,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgSequence,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const taskCodeSeq = pgSequence('task_code_seq', {
  startWith: 2601,
  increment: 1,
});

export const clientCodeSeq = pgSequence('client_code_seq', {
  startWith: 1001,
  increment: 1,
});

export const roles = pgTable(
  'roles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull().unique(),
    description: text('description').notNull().default(''),
    isSystemAdmin: boolean('is_system_admin').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('uniq_system_admin_role')
      .on(table.isSystemAdmin)
      .where(sql`${table.isSystemAdmin} = true`),
  ]
);

export const permissions = pgTable('permissions', {
  key: text('key').primaryKey(),
  module: text('module').notNull(),
  description: text('description').notNull(),
});

export const rolePermissions = pgTable(
  'role_permissions',
  {
    roleId: uuid('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
    permissionKey: text('permission_key')
      .notNull()
      .references(() => permissions.key, { onDelete: 'cascade' }),
  },
  (table) => [primaryKey({ columns: [table.roleId, table.permissionKey] })]
);

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    username: text('username').notNull().unique(),
    displayName: text('display_name').notNull(),
    passwordHash: text('password_hash').notNull(),
    roleId: uuid('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'restrict' }),
    isSystemAdmin: boolean('is_system_admin').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    mustChangePassword: boolean('must_change_password').notNull().default(false),
    tokenVersion: integer('token_version').notNull().default(1),
    failedLoginCount: integer('failed_login_count').notNull().default(0),
    dailyCapacity: integer('daily_capacity').notNull().default(12),
    managerId: uuid('manager_id').references((): AnyPgColumn => users.id, {
      onDelete: 'set null',
    }),
    lockedUntil: timestamp('locked_until', { withTimezone: true }),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    createdBy: uuid('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('uniq_single_system_admin')
      .on(table.isSystemAdmin)
      .where(sql`${table.isSystemAdmin} = true`),
  ]
);

export const userPermissions = pgTable(
  'user_permissions',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    permissionKey: text('permission_key')
      .notNull()
      .references(() => permissions.key, { onDelete: 'cascade' }),
    effect: text('effect').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.permissionKey] }),
    check('chk_user_perm_effect', sql`${table.effect} IN ('allow', 'deny')`),
  ]
);

export const refreshSessions = pgTable(
  'refresh_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    familyId: uuid('family_id').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    userAgentHash: text('user_agent_hash').notNull(),
    ipAddress: text('ip_address').notNull().default('unknown'),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    absoluteExpiresAt: timestamp('absolute_expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    revokeReason: text('revoke_reason'),
    replacedById: uuid('replaced_by_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_refresh_sessions_active_user')
      .on(table.userId)
      .where(sql`${table.revokedAt} IS NULL`),
    index('idx_refresh_sessions_active_family')
      .on(table.familyId)
      .where(sql`${table.revokedAt} IS NULL`),
  ]
);

export const loginIpThrottle = pgTable('login_ip_throttle', {
  ipHash: text('ip_hash').primaryKey(),
  windowStartedAt: timestamp('window_started_at', { withTimezone: true }).notNull().defaultNow(),
  attemptCount: integer('attempt_count').notNull().default(0),
});

export const crmBuckets = pgTable('crm_buckets', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull().unique(),
  description: text('description').notNull().default(''),
  nature: text('nature').notNull().default('Service'),
  frequency: text('frequency').notNull().default('Daily'),
  tatDays: integer('tat_days').notNull().default(1),
  checklist: jsonb('checklist').$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const crmActivities = pgTable(
  'crm_activities',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    bucketId: uuid('bucket_id')
      .notNull()
      .references(() => crmBuckets.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    defaultTatDays: integer('default_tat_days'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('uniq_bucket_activity_name').on(table.bucketId, table.name)]
);

export const clients = pgTable(
  'clients',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clientCode: text('client_code').notNull().unique(),
    name: text('name').notNull(),
    contactRef: text('contact_ref'),
    phone: text('phone'),
    email: text('email'),
    segment: text('segment').notNull().default('Retail'),
    kycStatus: text('kyc_status').notNull().default('Verified'),
    notes: text('notes'),
    isActive: boolean('is_active').notNull().default(true),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      'chk_client_segment',
      sql`${table.segment} IN ('Retail', 'HNI', 'NRI', 'Corporate')`
    ),
    check(
      'chk_client_kyc_status',
      sql`${table.kycStatus} IN ('Verified', 'Re-KYC Due', 'Pending')`
    ),
    index('idx_clients_active_name').on(table.isActive, table.name, table.id),
    index('idx_clients_name_trgm').using('gin', table.name.op('gin_trgm_ops')),
  ]
);

export const tasks = pgTable(
  'tasks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    taskCode: text('task_code').notNull().unique(),
    clientId: uuid('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'restrict' }),
    bucketId: uuid('bucket_id')
      .notNull()
      .references(() => crmBuckets.id, { onDelete: 'restrict' }),
    activityId: uuid('activity_id').references(() => crmActivities.id, { onDelete: 'set null' }),
    activityLabel: text('activity_label').notNull(),
    assigneeId: uuid('assignee_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    checkerId: uuid('checker_id').references(() => users.id, { onDelete: 'set null' }),
    receivedDate: date('received_date').notNull(),
    dueDate: date('due_date').notNull(),
    closedDate: date('closed_date'),
    refNo: text('ref_no'),
    priority: text('priority').notNull().default('Medium'),
    status: text('status').notNull().default('Pending'),
    notes: text('notes').notNull().default(''),
    checklistState: jsonb('checklist_state').$type<boolean[]>().notNull().default(sql`'[]'::jsonb`),
    errorCount: integer('error_count').notNull().default(0),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    checkedAt: timestamp('checked_at', { withTimezone: true }),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      'chk_task_priority',
      sql`${table.priority} IN ('Urgent', 'High', 'Medium', 'Low')`
    ),
    check(
      'chk_task_status',
      sql`${table.status} IN ('Pending', 'In Progress', 'Submitted for Review', 'Completed', 'Rejected')`
    ),
    check(
      'chk_maker_checker_distinct',
      sql`${table.checkerId} IS NULL OR ${table.checkerId} <> ${table.assigneeId}`
    ),
    check('chk_task_error_count_nonneg', sql`${table.errorCount} >= 0`),
    index('idx_tasks_status_due')
      .on(table.status, table.dueDate)
      .where(sql`${table.deletedAt} IS NULL`),
    index('idx_tasks_assignee_status')
      .on(table.assigneeId, table.status)
      .where(sql`${table.deletedAt} IS NULL`),
    index('idx_tasks_client').on(table.clientId),
    index('idx_tasks_active_created_desc')
      .on(table.createdAt.desc(), table.id.desc())
      .where(sql`${table.deletedAt} IS NULL`),
    index('idx_tasks_status_created_desc')
      .on(table.status, table.createdAt.desc(), table.id.desc())
      .where(sql`${table.deletedAt} IS NULL`),
    index('idx_tasks_activity_trgm').using('gin', table.activityLabel.op('gin_trgm_ops')),
  ]
);

export const taskReviews = pgTable(
  'task_reviews',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    taskId: uuid('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    checkerId: uuid('checker_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    result: text('result').notNull(),
    errorCategory: text('error_category'),
    remarks: text('remarks').notNull(),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      'chk_review_result',
      sql`${table.result} IN ('approve', 'approve_with_error', 'reject')`
    ),
    index('idx_task_reviews_task').on(table.taskId),
  ]
);

export const taskFollowups = pgTable(
  'task_followups',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    taskId: uuid('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    note: text('note').notNull(),
    nextFollowupDate: date('next_followup_date'),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_task_followups_task').on(table.taskId),
    index('idx_task_followups_created_id_desc').on(table.createdAt.desc(), table.id.desc()),
  ]
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    actorUsername: text('actor_username').notNull().default('system'),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    metadata: jsonb('metadata').notNull().default(sql`'{}'::jsonb`),
    ipAddress: text('ip_address').notNull().default('unknown'),
    userAgent: text('user_agent').notNull().default('unknown'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_audit_logs_created_id_desc').on(table.createdAt.desc(), table.id.desc()),
    index('idx_audit_logs_actor').on(table.actorId),
  ]
);
