import type { AssignableUser, EmployeeRecord, UserPermissionOverride } from '../types/crm.types';
import { apiRequest } from '../utils/apiClient';

export const userService = {
  listAssignable: () => apiRequest<{ items: AssignableUser[] }>('/users/assignable'),

  listUsers: () => apiRequest<{ items: EmployeeRecord[] }>('/users'),

  createUser: (payload: {
    username: string;
    displayName: string;
    roleId: string;
    password: string;
    mustChangePassword: boolean;
    dailyCapacity?: number;
    managerId?: string | null;
    permissionOverrides: UserPermissionOverride[];
  }) => apiRequest<EmployeeRecord>('/users', { method: 'POST', body: payload }),

  updateUser: (
    id: string,
    payload: {
      displayName?: string;
      roleId?: string;
      isActive?: boolean;
      dailyCapacity?: number;
      managerId?: string | null;
      permissionOverrides?: UserPermissionOverride[];
    }
  ) => apiRequest<EmployeeRecord>(`/users/${id}`, { method: 'PATCH', body: payload }),

  resetPassword: (
    id: string,
    payload: { newPassword: string; mustChangePassword: boolean; confirmPassword: string }
  ) =>
    apiRequest<{ ok: boolean }>(`/users/${id}/reset-password`, {
      method: 'POST',
      body: payload,
    }),

  revokeSessions: (id: string) =>
    apiRequest<{ ok: boolean }>(`/users/${id}/revoke-sessions`, {
      method: 'POST',
      body: {},
    }),
};
