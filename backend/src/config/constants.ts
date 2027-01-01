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

export interface PermissionDefinition {
  key: PermissionKey;
  module: string;
  description: string;
}

export const PERMISSION_CATALOG: PermissionDefinition[] = [
  { key: PERMISSIONS.DASHBOARD_VIEW_ALL, module: 'Dashboard', description: 'View organization-wide KPIs and workload' },
  { key: PERMISSIONS.DASHBOARD_VIEW_OWN, module: 'Dashboard', description: 'View own assigned KPIs on dashboard' },

  { key: PERMISSIONS.TASKS_VIEW_ALL, module: 'Tasks', description: 'View all operational tasks across the team' },
  { key: PERMISSIONS.TASKS_VIEW_OWN, module: 'Tasks', description: 'View only tasks assigned to self' },
  { key: PERMISSIONS.TASKS_CREATE, module: 'Tasks', description: 'Create new operational tasks' },
  { key: PERMISSIONS.TASKS_EDIT, module: 'Tasks', description: 'Edit task metadata and move status' },
  { key: PERMISSIONS.TASKS_ASSIGN, module: 'Tasks', description: 'Assign or reassign tasks to employees' },
  { key: PERMISSIONS.TASKS_SUBMIT, module: 'Tasks', description: 'Start and submit own tasks for checker review' },
  { key: PERMISSIONS.TASKS_DELETE, module: 'Tasks', description: 'Soft-delete tasks (step-up password required)' },

  { key: PERMISSIONS.REVIEW_VIEW_QUEUE, module: 'Checker Queue', description: 'Open the checker verification queue' },
  { key: PERMISSIONS.REVIEW_VERIFY, module: 'Checker Queue', description: 'Approve, approve-with-error, or reject tasks' },

  { key: PERMISSIONS.CLIENTS_VIEW, module: 'Clients', description: 'Search and view the client CRM index' },
  { key: PERMISSIONS.CLIENTS_CREATE, module: 'Clients', description: 'Add new client records' },
  { key: PERMISSIONS.CLIENTS_EDIT, module: 'Clients', description: 'Edit existing client records' },

  { key: PERMISSIONS.TEAM_VIEW_PERFORMANCE, module: 'Team', description: 'View employee volume, TAT breaches and accuracy' },

  { key: PERMISSIONS.REPORTS_VIEW, module: 'MIS & Reports', description: 'View bucket-wise MIS and summaries' },
  { key: PERMISSIONS.REPORTS_EXPORT_CSV, module: 'MIS & Reports', description: 'Export task register as CSV (step-up password required)' },

  { key: PERMISSIONS.BUCKETS_VIEW, module: 'Settings & Buckets', description: 'View CRM buckets and sub-activities' },
  { key: PERMISSIONS.BUCKETS_MANAGE, module: 'Settings & Buckets', description: 'Create and update CRM buckets and activities' },

  { key: PERMISSIONS.ROLES_MANAGE, module: 'Administration', description: 'Create, edit and deactivate roles and permissions' },
  { key: PERMISSIONS.EMPLOYEES_MANAGE, module: 'Administration', description: 'Create, edit employees, reset passwords and revoke sessions' },
  { key: PERMISSIONS.AUDIT_VIEW, module: 'Administration', description: 'Inspect immutable security and activity audit logs' },
];

export const ALL_PERMISSION_KEYS: PermissionKey[] = PERMISSION_CATALOG.map((p) => p.key);

export const DEFAULT_TEAM_LEADER_PERMISSIONS: PermissionKey[] = [
  PERMISSIONS.DASHBOARD_VIEW_ALL,
  PERMISSIONS.TASKS_VIEW_ALL,
  PERMISSIONS.TASKS_CREATE,
  PERMISSIONS.TASKS_EDIT,
  PERMISSIONS.TASKS_ASSIGN,
  PERMISSIONS.TASKS_SUBMIT,
  PERMISSIONS.REVIEW_VIEW_QUEUE,
  PERMISSIONS.REVIEW_VERIFY,
  PERMISSIONS.CLIENTS_VIEW,
  PERMISSIONS.CLIENTS_CREATE,
  PERMISSIONS.CLIENTS_EDIT,
  PERMISSIONS.TEAM_VIEW_PERFORMANCE,
  PERMISSIONS.REPORTS_VIEW,
  PERMISSIONS.REPORTS_EXPORT_CSV,
  PERMISSIONS.BUCKETS_VIEW,
];

export const DEFAULT_EMPLOYEE_PERMISSIONS: PermissionKey[] = [
  PERMISSIONS.DASHBOARD_VIEW_OWN,
  PERMISSIONS.TASKS_VIEW_OWN,
  PERMISSIONS.TASKS_SUBMIT,
  PERMISSIONS.CLIENTS_VIEW,
  PERMISSIONS.REPORTS_VIEW,
  PERMISSIONS.BUCKETS_VIEW,
];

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

export const PERMISSION_EFFECTS = ['allow', 'deny'] as const;
export type PermissionEffect = (typeof PERMISSION_EFFECTS)[number];

export const ACCESS_COOKIE_NAME = 'opscrm_access';
export const REFRESH_COOKIE_NAME = 'opscrm_refresh';

export const SEED_BUCKETS: Array<{
  name: string;
  description: string;
  nature: string;
  frequency: string;
  tatDays: number;
  checklist: string[];
  activities: string[];
}> = [
  {
    name: 'Client Onboarding',
    description: 'Account opening forms, agreements and bank-demat mapping.',
    nature: 'Onboarding',
    frequency: 'Daily',
    tatDays: 2,
    checklist: [
      'PAN, Aadhaar & KRA KYC verified',
      'Bank proof / cancelled cheque matched',
      'Nominee & FATCA-CRS declaration captured',
      'Client e-Sign / OTP consent verified',
    ],
    activities: [
      'Online AOF',
      'Physical AOF',
      'NRI AOF',
      'NPS AOF',
      'PMS AOF',
      'PMS Agreement',
      'Bank-Demat Mapping',
    ],
  },
  {
    name: 'KYC & Compliance',
    description: 'Regulatory KYC, FATCA/CRS declarations and audit support.',
    nature: 'Compliance',
    frequency: 'Daily',
    tatDays: 7,
    checklist: [
      'KRA status checked (CVL/NDML/CAMS)',
      'FATCA-CRS & tax residency verified',
      'ARN / EUIN code validated on form',
      'Compliance archive copy saved',
    ],
    activities: ['KYC Update', 'Re-KYC', 'FATCA-CRS', 'EIN-ARN Issues', 'Audit Support'],
  },
  {
    name: 'Transactions',
    description: 'Mutual fund and PMS order execution, SIP/SWP/STP and failed orders.',
    nature: 'Service',
    frequency: 'Daily',
    tatDays: 1,
    checklist: [
      'Client written / recorded order confirmation attached',
      'Folio, Scheme, Option (Growth/IDCW) & Amount double-checked',
      'Bank mandate / payment link verified before cut-off',
      'Order confirmation / IIN reference logged',
    ],
    activities: [
      'Purchase',
      'Redemption',
      'SIP',
      'SWP',
      'STP',
      'Switch',
      'PMS Transactions',
      'Additional Investment',
      'Payment Link',
      'Failed Transactions',
    ],
  },
  {
    name: 'Service Requests',
    description: 'Static detail updates, folio merges, transmission and reactivation.',
    nature: 'Service',
    frequency: 'Occasionally',
    tatDays: 7,
    checklist: [
      'Supporting legal / bank / certificate docs verified',
      'Signature & folio ownership verified',
      'RTA / AMC service request ticket number captured',
      'Client notified of expected TAT',
    ],
    activities: [
      'Bank Change',
      'Nominee Update',
      'Contact Update',
      'Folio Merge',
      'Transmission',
      'Account Reactivation',
    ],
  },
  {
    name: 'Insurance Operations',
    description: 'Policy issuance, renewals, premium follow-up and servicing.',
    nature: 'Service',
    frequency: 'Daily',
    tatDays: 3,
    checklist: [
      'Policy number & proposer details verified',
      'Premium amount & due date confirmed',
      'Renewal receipt / endorsement attached',
    ],
    activities: ['Policy Processing', 'Renewal', 'Premium Follow-up', 'Service Requests'],
  },
  {
    name: 'Calling & Follow-up',
    description: 'Proactive client outreach for SIP/SWP, redemptions and Re-KYC.',
    nature: 'Client Followup',
    frequency: 'Occasionally',
    tatDays: 1,
    checklist: [
      'Client contact number verified',
      'Call disposition & next follow-up date logged',
      'Actionable summary shared with RM',
    ],
    activities: [
      'SIP Calling',
      'SWP Calling',
      'Redemption Calling',
      'Re-KYC Follow-up',
      'Deactivated Account Follow-up',
    ],
  },
  {
    name: 'Reports & MIS',
    description: 'Valuation, capital gain, AUM MIS, PMS and custom client reports.',
    nature: 'Reporting & MIS',
    frequency: 'Occasionally',
    tatDays: 1,
    checklist: [
      'Reporting period & valuation date verified',
      'All family folios / RTA feeds reconciled',
      'PDF/Excel formatting & client confidentiality checked',
    ],
    activities: [
      'Valuation Report',
      'Capital Gain Report',
      'Account Statement',
      'AUM MIS',
      'PMS Reports',
      'Custom Reports',
    ],
  },
  {
    name: 'Queries & Complaints',
    description: 'Client enquiries, transaction issues, complaints and AMC/RTA follow-up.',
    nature: 'Queries',
    frequency: 'Daily',
    tatDays: 2,
    checklist: [
      'Issue root cause verified with RTA / AMC',
      'Accurate written resolution drafted',
      'Client acknowledgement received',
    ],
    activities: ['General Queries', 'Transaction Queries', 'Complaints', 'AMC-RTA Follow-up'],
  },
  {
    name: 'Loan Services',
    description: 'Loan against securities / mutual funds and pledge requests.',
    nature: 'Service',
    frequency: 'Occasionally',
    tatDays: 2,
    checklist: [
      'Lien / pledge units & eligible LTV verified',
      'Lender sanction & client consent confirmed',
      'RTA pledge/unpledge confirmation received',
    ],
    activities: ['LAS-LAMF', 'Pledge-Unpledge Requests'],
  },
  {
    name: 'Internal Operations',
    description: 'Cross-team coordination, ARN mapping, escalations and QC closure.',
    nature: 'Others',
    frequency: 'Daily',
    tatDays: 1,
    checklist: [
      'Internal SOP reference checked',
      'Escalation / ARN mapping tracker updated',
      'Closure sign-off documented',
    ],
    activities: [
      'Internal Coordination',
      'ARN Mapping',
      'Maker-Checker',
      'Escalations',
      'Ticket Closure QC',
    ],
  },
];
