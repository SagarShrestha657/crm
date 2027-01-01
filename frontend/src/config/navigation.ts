import { PERMISSIONS, type PermissionKey } from './constants';

export interface NavItem {
  label: string;
  path: string;
  icon:
    | 'dashboard'
    | 'tasks'
    | 'review'
    | 'followups'
    | 'clients'
    | 'team'
    | 'reports'
    | 'buckets'
    | 'roles'
    | 'employees'
    | 'audit';
  section: 'workspace' | 'administration';
  anyPermission: PermissionKey[];
}

export const NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    path: '/',
    icon: 'dashboard',
    section: 'workspace',
    anyPermission: [PERMISSIONS.DASHBOARD_VIEW_ALL, PERMISSIONS.DASHBOARD_VIEW_OWN],
  },
  {
    label: 'Task Register',
    path: '/tasks',
    icon: 'tasks',
    section: 'workspace',
    anyPermission: [PERMISSIONS.TASKS_VIEW_ALL, PERMISSIONS.TASKS_VIEW_OWN],
  },
  {
    label: 'Checker Queue',
    path: '/review',
    icon: 'review',
    section: 'workspace',
    anyPermission: [PERMISSIONS.REVIEW_VIEW_QUEUE, PERMISSIONS.REVIEW_VERIFY],
  },
  {
    label: 'Follow-ups',
    path: '/followups',
    icon: 'followups',
    section: 'workspace',
    anyPermission: [PERMISSIONS.TASKS_VIEW_ALL, PERMISSIONS.TASKS_VIEW_OWN],
  },
  {
    label: 'Client CRM',
    path: '/clients',
    icon: 'clients',
    section: 'workspace',
    anyPermission: [PERMISSIONS.CLIENTS_VIEW],
  },
  {
    label: 'Team Performance',
    path: '/team',
    icon: 'team',
    section: 'workspace',
    anyPermission: [PERMISSIONS.TEAM_VIEW_PERFORMANCE],
  },
  {
    label: 'MIS & Reports',
    path: '/reports',
    icon: 'reports',
    section: 'workspace',
    anyPermission: [PERMISSIONS.REPORTS_VIEW],
  },
  {
    label: 'Settings & Buckets',
    path: '/settings/buckets',
    icon: 'buckets',
    section: 'administration',
    anyPermission: [PERMISSIONS.BUCKETS_VIEW, PERMISSIONS.BUCKETS_MANAGE],
  },
  {
    label: 'Roles & Permissions',
    path: '/admin/roles',
    icon: 'roles',
    section: 'administration',
    anyPermission: [PERMISSIONS.ROLES_MANAGE],
  },
  {
    label: 'Employees',
    path: '/admin/employees',
    icon: 'employees',
    section: 'administration',
    anyPermission: [PERMISSIONS.EMPLOYEES_MANAGE],
  },
  {
    label: 'Audit Logs',
    path: '/admin/audit-logs',
    icon: 'audit',
    section: 'administration',
    anyPermission: [PERMISSIONS.AUDIT_VIEW],
  },
];
