import { asc, eq, sql } from 'drizzle-orm';
import { db } from '../db';
import { permissions, rolePermissions, roles, users } from '../db/schema';
import type { AuthUser, RequestMeta } from '../types/auth.types';
import { Errors } from '../utils/AppError';
import { writeAuditLog } from './audit.service';

export async function listPermissionCatalog() {
  return db
    .select()
    .from(permissions)
    .orderBy(asc(permissions.module), asc(permissions.key));
}

export async function listRoles() {
  const [allRoles, permRows] = await Promise.all([
    db
      .select({
        id: roles.id,
        name: roles.name,
        description: roles.description,
        isSystemAdmin: roles.isSystemAdmin,
        isActive: roles.isActive,
        createdAt: roles.createdAt,
        updatedAt: roles.updatedAt,
        userCount: sql<number>`(SELECT count(*)::int FROM users u WHERE u.role_id = "roles"."id")`,
      })
      .from(roles)
      .orderBy(sql`${roles.isSystemAdmin} DESC`, asc(roles.name)),
    db.select().from(rolePermissions),
  ]);
  const permsByRole = new Map<string, string[]>();
  for (const row of permRows) {
    const arr = permsByRole.get(row.roleId) ?? [];
    arr.push(row.permissionKey);
    permsByRole.set(row.roleId, arr);
  }

  return allRoles.map((r) => ({
    ...r,
    permissionKeys: permsByRole.get(r.id) ?? [],
  }));
}

export async function createRole(
  input: { name: string; description: string; permissionKeys: string[] },
  actor: AuthUser,
  requestMeta: RequestMeta
) {
  const uniqueKeys = Array.from(new Set(input.permissionKeys));
  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(roles)
      .values({
        name: input.name,
        description: input.description,
        isSystemAdmin: false,
        isActive: true,
      })
      .returning();

    if (uniqueKeys.length > 0) {
      await tx.insert(rolePermissions).values(
        uniqueKeys.map((permissionKey) => ({
          roleId: created.id,
          permissionKey,
        }))
      );
    }

    await writeAuditLog(
      {
        actorId: actor.id,
        actorUsername: actor.username,
        action: 'role.created',
        entityType: 'role',
        entityId: created.id,
        metadata: { name: created.name, permissionCount: uniqueKeys.length },
        requestMeta,
      },
      tx
    );

    return { ...created, permissionKeys: uniqueKeys, userCount: 0 };
  });
}

export async function updateRole(
  roleId: string,
  input: {
    name?: string;
    description?: string;
    isActive?: boolean;
    permissionKeys?: string[];
  },
  actor: AuthUser,
  requestMeta: RequestMeta
) {
  const [existing] = await db.select().from(roles).where(eq(roles.id, roleId)).limit(1);
  if (!existing) throw Errors.notFound('Role not found.');

  if (existing.isSystemAdmin) {
    if (input.isActive === false) {
      throw Errors.conflict('The singleton Admin role cannot be deactivated.', 'ADMIN_LOCKED');
    }
    if (input.permissionKeys !== undefined) {
      throw Errors.conflict(
        'Permissions for the singleton Admin role are locked and always include full access.',
        'ADMIN_LOCKED'
      );
    }
  }

  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(roles)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        updatedAt: new Date(),
      })
      .where(eq(roles.id, roleId))
      .returning();

    if (input.permissionKeys !== undefined) {
      const uniqueKeys = Array.from(new Set(input.permissionKeys));
      await tx.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));
      if (uniqueKeys.length > 0) {
        await tx.insert(rolePermissions).values(
          uniqueKeys.map((permissionKey) => ({ roleId, permissionKey }))
        );
      }
    }

    // Bulk-revoke active sessions for users of this role (eliminates N+1 loop)
    if (input.isActive === false || input.permissionKeys !== undefined) {
      const now = new Date();
      await tx.execute(sql`
        UPDATE refresh_sessions
        SET revoked_at = ${now}, revoke_reason = 'role_updated'
        WHERE revoked_at IS NULL
          AND user_id IN (SELECT id FROM users WHERE role_id = ${roleId})
      `);
      await tx
        .update(users)
        .set({
          tokenVersion: sql`${users.tokenVersion} + 1`,
          updatedAt: now,
        })
        .where(eq(users.roleId, roleId));
    }

    const perms = await tx
      .select({ permissionKey: rolePermissions.permissionKey })
      .from(rolePermissions)
      .where(eq(rolePermissions.roleId, roleId));

    await writeAuditLog(
      {
        actorId: actor.id,
        actorUsername: actor.username,
        action: 'role.updated',
        entityType: 'role',
        entityId: roleId,
        metadata: { name: updated.name, isActive: updated.isActive },
        requestMeta,
      },
      tx
    );

    return {
      ...updated,
      permissionKeys: perms.map((p) => p.permissionKey),
    };
  });
}

export async function deactivateRole(
  roleId: string,
  actor: AuthUser,
  requestMeta: RequestMeta
) {
  const [existing] = await db.select().from(roles).where(eq(roles.id, roleId)).limit(1);
  if (!existing) throw Errors.notFound('Role not found.');
  if (existing.isSystemAdmin) {
    throw Errors.conflict('The singleton Admin role cannot be deleted or deactivated.', 'ADMIN_LOCKED');
  }

  const [assignedOne] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.roleId, roleId))
    .limit(1);

  if (assignedOne) {
    throw Errors.conflict(
      'Cannot deactivate a role while employees are assigned to it. Reassign them first.',
      'ROLE_IN_USE'
    );
  }

  await db
    .update(roles)
    .set({ isActive: false, updatedAt: new Date() })
    .where(eq(roles.id, roleId));

  await writeAuditLog({
    actorId: actor.id,
    actorUsername: actor.username,
    action: 'role.deactivated',
    entityType: 'role',
    entityId: roleId,
    metadata: { name: existing.name },
    requestMeta,
  });
}
