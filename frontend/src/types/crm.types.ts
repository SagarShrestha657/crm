import type {
  ClientSegment,
  ErrorCategory,
  FollowupType,
  KycStatus,
  PermissionKey,
  ReviewResult,
  TaskPriority,
  TaskStatus,
} from '../config/constants';

export interface PermissionDefinition {
  key: PermissionKey;
  module: string;
  description: string;
}

export interface RoleRecord {
  id: string;
  name: string;
  description: string;
  isSystemAdmin: boolean;
  isActive: boolean;
  userCount?: number;
  permissionKeys: PermissionKey[];
  createdAt?: string;
  updatedAt?: string;
}

export interface UserPermissionOverride {
  permissionKey: PermissionKey;
  effect: 'allow' | 'deny';
}

export interface EmployeeRecord {
  id: string;
  username: string;
  displayName: string;
  roleId: string;
  roleName: string;
  isSystemAdmin: boolean;
  isActive: boolean;
  mustChangePassword: boolean;
  dailyCapacity: number;
  managerId?: string | null;
  managerName?: string | null;
  directReportCount?: number;
  lockedUntil?: string | null;
  lastLoginAt?: string | null;
  createdAt?: string;
  permissionOverrides: UserPermissionOverride[];
  effectivePermissions: PermissionKey[];
}

export interface AssignableUser {
  id: string;
  displayName: string;
  roleId: string;
  roleName: string;
  isSystemAdmin: boolean;
  managerId?: string | null;
}

export interface ActivityRecord {
  id: string;
  bucketId: string;
  name: string;
  defaultTatDays: number | null;
  isActive: boolean;
}

export interface BucketRecord {
  id: string;
  name: string;
  description: string;
  nature: string;
  frequency: string;
  tatDays: number;
  checklist: string[];
  sortOrder: number;
  isActive: boolean;
  activities: ActivityRecord[];
}

export interface ClientRecord {
  id: string;
  clientCode: string;
  name: string;
  contactRef: string | null;
  phone: string | null;
  email: string | null;
  segment: ClientSegment;
  kycStatus: KycStatus;
  notes: string | null;
  isActive: boolean;
  taskCount: number;
  openTaskCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TaskRecord {
  id: string;
  taskCode: string;
  clientId: string;
  clientCode: string;
  clientName: string;
  bucketId: string;
  bucketName: string;
  bucketNature: string;
  bucketFrequency: string;
  bucketChecklist: string[];
  activityId: string | null;
  activityLabel: string;
  refNo: string | null;
  assigneeId: string;
  assigneeName: string;
  checkerId: string | null;
  checkerName: string | null;
  receivedDate: string;
  dueDate: string;
  closedDate: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  notes: string;
  checklistState: boolean[];
  checklistDoneCount: number;
  checklistTotalCount: number;
  errorCount: number;
  followupCount?: number;
  isOverdue: boolean;
  submittedAt: string | null;
  checkedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FollowupListItem {
  id: string;
  taskId: string;
  taskCode: string;
  taskStatus: TaskStatus;
  clientId: string;
  clientCode: string;
  clientName: string;
  bucketName: string;
  activityLabel: string;
  assigneeName: string;
  type: FollowupType;
  note: string;
  nextFollowupDate: string | null;
  isNextDue: boolean;
  createdByName: string;
  createdAt: string;
}

export interface FollowupListResponse {
  items: FollowupListItem[];
  summary: {
    total: number;
    dueTodayOrOverdue: number;
    upcoming: number;
  };
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasMore?: boolean;
    nextCursor?: string | null;
  };
}

export interface TaskReviewRecord {
  id: string;
  checkerId: string;
  checkerName: string;
  result: ReviewResult;
  errorCategory: ErrorCategory | null;
  remarks: string;
  reviewedAt: string;
}

export interface TaskFollowupRecord {
  id: string;
  type: FollowupType;
  note: string;
  nextFollowupDate: string | null;
  createdByName: string;
  createdAt: string;
}

export interface TaskDetailRecord extends TaskRecord {
  bucketTatDays: number;
  reviews: TaskReviewRecord[];
  followups: TaskFollowupRecord[];
}

export interface BucketHealthRow {
  bucketId: string;
  bucketName: string;
  tatDays: number;
  total: number;
  open: number;
  breached: number;
}

export interface ErrorBreakdownRow {
  category: string;
  count: number;
}

export interface DashboardSummary {
  scope: 'all' | 'own';
  today: string;
  kpis: {
    total: number;
    open: number;
    pending: number;
    inProgress: number;
    completed: number;
    awaitingReview: number;
    rejected: number;
    overdue: number;
    dueTodayOrOverdue: number;
    errorFreeApproved: number;
    reviewedTotal: number;
    onTimeClosed: number;
    onTimeTatPercent: number | null;
    accuracyPercent: number | null;
    clientCount: number;
  };
  recentTasks: Array<{
    id: string;
    taskCode: string;
    clientName: string;
    clientCode: string;
    bucketName: string;
    activityLabel: string;
    assigneeId: string;
    assigneeName: string;
    dueDate: string;
    priority: TaskPriority;
    status: TaskStatus;
    errorCount: number;
    isOverdue: boolean;
  }>;
  workload: Array<{
    userId: string;
    displayName: string;
    dailyCapacity: number;
    total: number;
    open: number;
    inProgress: number;
    completed: number;
    rejected: number;
    overdue: number;
    completedPercent: number;
    inProgressPercent: number;
    overduePercent: number;
    rejectedPercent: number;
  }>;
  bucketHealth: BucketHealthRow[];
  errorBreakdown: ErrorBreakdownRow[];
}

export interface TeamPerformanceRow {
  userId: string;
  username: string;
  displayName: string;
  roleName: string;
  dailyCapacity: number;
  assigned: number;
  open: number;
  pending: number;
  inProgress: number;
  completed: number;
  awaitingReview: number;
  rejected: number;
  overdue: number;
  errorFreeApproved: number;
  reviewedTotal: number;
  onTimeClosed: number;
  onTimeTatPercent: number | null;
  qcReviewedCount: number;
  completedPercent: number;
  inProgressPercent: number;
  overduePercent: number;
  rejectedPercent: number;
  accuracyPercent: number | null;
}

export interface BucketSummaryRow {
  bucketId: string;
  bucketName: string;
  nature: string;
  frequency: string;
  tatDays: number;
  total: number;
  completed: number;
  open: number;
  awaitingReview: number;
  overdue: number;
}

export interface AuditLogRecord {
  id: number;
  actorId: string | null;
  actorUsername: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
}
