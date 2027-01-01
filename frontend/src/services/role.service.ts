import type { PermissionDefinition, RoleRecord } from '../types/crm.types';
import { apiRequest } from '../utils/apiClient';

export const roleService = {
  listPermissions: () =>
    apiRequest<{ items: PermissionDefinition[] }>('/roles/permissions'),

  listRoles: () => apiRequest<{ items: RoleRecord[] }>('/roles'),

  createRole: (payload: { name: string; description: string; permissionKeys: string[] }) =>
    apiRequest<RoleRecord>('/roles', { method: 'POST', body: payload }),

  updateRole: (
    id: string,
    payload: {
      name?: string;
      description?: string;
      isActive?: boolean;
      permissionKeys?: string[];
      confirmPassword: string;
    }
  ) =>
    apiRequest<RoleRecord>(`/roles/${id}`, {
      method: 'PATCH',
      body: payload,
    }),

  deactivateRole: (id: string, confirmPassword: string) =>
    apiRequest<{ ok: boolean }>(`/roles/${id}`, {
      method: 'DELETE',
      stepUpPassword: confirmPassword,
    }),
};
