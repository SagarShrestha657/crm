export const PERMISSIONS = {
  DASHBOARD_VIEW_ALL: 'dashboard:view_all',
  DASHBOARD_VIEW_OWN: 'dashboard:view_own',
  TASKS_VIEW_ALL: 'tasks:view_all',
  TASKS_VIEW_OWN: 'tasks:view_own',
  TASKS_CREATE: 'tasks:create',
  TASKS_EDIT: 'tasks:edit',
  TASKS_ASSIGN: 'tasks:assign',
  TASKS_SUBMIT: 'tasks:submit',
  TASKS_DELETE: 'tasks:delete',
  REVIEW_VIEW_QUEUE: 'review:view_queue',
  REVIEW_VERIFY: 'review:verify',
  CLIENTS_VIEW: 'clients:view',
  CLIENTS_CREATE: 'clients:create',
  CLIENTS_EDIT: 'clients:edit',
  TEAM_VIEW_PERFORMANCE: 'team:view_performance',
  REPORTS_VIEW: 'reports:view',
  REPORTS_EXPORT_CSV: 'reports:export_csv',
  BUCKETS_VIEW: 'buckets:view',
  BUCKETS_MANAGE: 'buckets:manage',
  ROLES_MANAGE: 'roles:manage',
  EMPLOYEES_MANAGE: 'employees:manage',
  AUDIT_VIEW: 'audit:view',
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const TASK_STATUSES = [
  'Pending',
  'In Progress',
  'Submitted for Review',
  'Completed',
  'Rejected',
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ['Urgent', 'High', 'Medium', 'Low'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const CLIENT_SEGMENTS = ['Retail', 'HNI', 'NRI', 'Corporate'] as const;
export type ClientSegment = (typeof CLIENT_SEGMENTS)[number];

export const KYC_STATUSES = ['Verified', 'Re-KYC Due', 'Pending'] as const;
export type KycStatus = (typeof KYC_STATUSES)[number];

export const ERROR_CATEGORIES = [
  'Data Entry / Typo Error',
  'Missing / Invalid Document',
  'Wrong Folio / Scheme / PAN',
  'Bank / Mandate Mismatch',
  'KYC / FATCA Compliance Gap',
  'Missed Cut-off / Delay',
] as const;
export type ErrorCategory = (typeof ERROR_CATEGORIES)[number];

export const FOLLOWUP_TYPES = [
  'SIP Calling',
  'SWP Calling',
  'Redemption Calling',
  'Re-KYC Follow-up',
  'Deactivated Account Follow-up',
  'AMC / RTA Follow-up',
  'General Client Follow-up',
] as const;
export type FollowupType = (typeof FOLLOWUP_TYPES)[number];

export const REVIEW_RESULTS = ['approve', 'approve_with_error', 'reject'] as const;
export type ReviewResult = (typeof REVIEW_RESULTS)[number];

export const CACHE_STALE_MS = 30_000;
export const META_CACHE_STALE_MS = 300_000;
