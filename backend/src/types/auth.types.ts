import type { PermissionKey } from '../config/constants';

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  roleId: string;
  roleName: string;
  isSystemAdmin: boolean;
  mustChangePassword: boolean;
  tokenVersion: number;
  sessionId: string;
  familyId: string;
  permissions: PermissionKey[];
  permissionSet: Set<PermissionKey>;
}

export interface AccessTokenPayload {
  sub: string;
  sid: string;
  fid: string;
  tv: number;
  iat?: number;
  exp?: number;
  iss?: string;
  aud?: string;
}

export interface RequestMeta {
  ipAddress: string;
  userAgent: string;
  userAgentHash: string;
}
