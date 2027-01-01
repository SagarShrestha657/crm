import type { PermissionKey } from '../config/constants';
import { useAuthStore } from '../stores/useAuthStore';

export function usePermission() {
  const user = useAuthStore((s) => s.user);
  const permissionSet = useAuthStore((s) => s.permissionSet);

  const can = (key: PermissionKey): boolean => {
    if (!user) return false;
    return user.isSystemAdmin || permissionSet.has(key);
  };

  const canAny = (keys: PermissionKey[]): boolean => {
    if (!user) return false;
    if (user.isSystemAdmin) return true;
    return keys.some((k) => permissionSet.has(k));
  };

  return { can, canAny, isSystemAdmin: Boolean(user?.isSystemAdmin) };
}
