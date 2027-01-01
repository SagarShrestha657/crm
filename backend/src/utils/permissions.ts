import { ALL_PERMISSION_KEYS, type PermissionEffect, type PermissionKey } from '../config/constants';

export interface UserPermissionOverride {
  permissionKey: string;
  effect: PermissionEffect;
}

/**
 * Computes effective permissions:
 * - System Admin always receives all catalog permissions.
 * - Otherwise: (rolePermissions ∪ userAllows) \ userDenies.
 */
export function resolveEffectivePermissions(
  isSystemAdmin: boolean,
  rolePermissionKeys: string[],
  overrides: UserPermissionOverride[]
): PermissionKey[] {
  if (isSystemAdmin) {
    return [...ALL_PERMISSION_KEYS];
  }

  const validSet = new Set<string>(ALL_PERMISSION_KEYS);
  const effective = new Set<PermissionKey>();

  for (const key of rolePermissionKeys) {
    if (validSet.has(key)) effective.add(key as PermissionKey);
  }
  for (const ov of overrides) {
    if (!validSet.has(ov.permissionKey)) continue;
    if (ov.effect === 'allow') {
      effective.add(ov.permissionKey as PermissionKey);
    }
  }
  for (const ov of overrides) {
    if (!validSet.has(ov.permissionKey)) continue;
    if (ov.effect === 'deny') {
      effective.delete(ov.permissionKey as PermissionKey);
    }
  }

  return Array.from(effective).sort();
}
