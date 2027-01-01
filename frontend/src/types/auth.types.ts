import type { PermissionKey } from '../config/constants';

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  roleId: string;
  roleName: string;
  isSystemAdmin: boolean;
  mustChangePassword: boolean;
  lastLoginAt?: string | null;
}

export interface LoginOptionsResponse {
  roles: Array<{ id: string; name: string }>;
  users: Array<{ id: string; displayName: string; roleId: string }>;
}

export interface AuthSessionResponse {
  user: AuthUser;
  permissions: PermissionKey[];
}
