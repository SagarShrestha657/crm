import { and, asc, eq, sql } from 'drizzle-orm';
import { PERMISSIONS, type PermissionEffect } from '../config/constants';
import { db } from '../db';
import { rolePermissions, roles, userPermissions, users } from '../db/schema';
import type { AuthUser, RequestMeta } from '../types/auth.types';
import { Errors } from '../utils/AppError';
import { hashPassword } from '../utils/password';
import { resolveEffectivePermissions, type UserPermissionOverride } from '../utils/permissions';
import { writeAuditLog } from './audit.service';
import { revokeAllUserSessions } from './session.service';

export async function listUsers() {
  const [rows, rolePermRows, overrideRows] = await Promise.all([
    db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        roleId: users.roleId,
        roleName: roles.name,
        isSystemAdmin: users.isSystemAdmin,
        isActive: users.isActive,
        mustChangePassword: users.mustChangePassword,
        dailyCapacity: users.dailyCapacity,
        managerId: users.managerId,
        managerName: sql<string | null>`mgr.display_name`,
        directReportCount: sql<number>`(SELECT count(*)::int FROM users dr WHERE dr.manager_id = "users"."id")`,
        lockedUntil: users.lockedUntil,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
      })
      .from(users)
      .innerJoin(roles, eq(roles.id, users.roleId))
      .leftJoin(sql`users mgr`, sql`mgr.id = ${users.managerId}`)
      .orderBy(sql`${users.isSystemAdmin} DESC`, asc(users.displayName)),
    db.select().from(rolePermissions),
    db.select().from(userPermissions),
  ]);

  const rolePermMap = new Map<string, string[]>();
  for (const rp of rolePermRows) {
    const arr = rolePermMap.get(rp.roleId) ?? [];
    arr.push(rp.permissionKey);
    rolePermMap.set(rp.roleId, arr);
  }

  const overrideMap = new Map<string, UserPermissionOverride[]>();
  for (const ov of overrideRows) {
    const arr = overrideMap.get(ov.userId) ?? [];
    arr.push({ permissionKey: ov.permissionKey, effect: ov.effect as PermissionEffect });
    overrideMap.set(ov.userId, arr);
  }

  return rows.map((u) => {
    const overrides = overrideMap.get(u.id) ?? [];
    const effectivePermissions = resolveEffectivePermissions(
      u.isSystemAdmin,
      rolePermMap.get(u.roleId) ?? [],
      overrides
    );
    return {
      ...u,
      permissionOverrides: overrides,
      effectivePermissions,
    };
  });
}

export async function listAssignableUsers(actor: AuthUser) {
  const conditions = [eq(users.isActive, true), eq(users.isSystemAdmin, false)];

  if (!actor.isSystemAdmin) {
    if (actor.permissionSet.has(PERMISSIONS.TASKS_ASSIGN)) {
      conditions.push(eq(users.managerId, actor.id));
    } else if (!actor.permissionSet.has(PERMISSIONS.TASKS_VIEW_ALL)) {
      return [];
    }
  }

  return db
    .select({
      id: users.id,
      displayName: users.displayName,
      roleId: users.roleId,
      roleName: roles.name,
      isSystemAdmin: users.isSystemAdmin,
      managerId: users.managerId,
    })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .where(and(...conditions))
    .orderBy(asc(users.displayName));
}

async function assertValidManager(managerId: string | null | undefined, selfId?: string) {
  if (!managerId) return;
  if (selfId && managerId === selfId) {
    throw Errors.badRequest('An employee cannot be assigned as their own Team Leader.');
  }
  const [mgr] = await db
    .select({ id: users.id, isActive: users.isActive })
    .from(users)
    .where(eq(users.id, managerId))
    .limit(1);
  if (!mgr || !mgr.isActive) {
    throw Errors.badRequest('Selected Team Leader does not exist or is inactive.');
  }
}

export async function createUser(
  input: {
    username: string;
    displayName: string;
    roleId: string;
    password: string;
    mustChangePassword: boolean;
    dailyCapacity?: number;
    managerId?: string | null;
    permissionOverrides: UserPermissionOverride[];
  },
  actor: AuthUser,
  requestMeta: RequestMeta
) {
  const [targetRole] = await db
    .select()
    .from(roles)
    .where(eq(roles.id, input.roleId))
    .limit(1);

  if (!targetRole || !targetRole.isActive) {
    throw Errors.badRequest('Selected role does not exist or is inactive.');
  }
  if (targetRole.isSystemAdmin) {
    throw Errors.conflict(
      'Cannot create another Admin account. Only one Admin is allowed.',
      'SINGLE_ADMIN_VIOLATION'
    );
  }

  await assertValidManager(input.managerId);

  const passwordHash = await hashPassword(input.password);

  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(users)
      .values({
        username: input.username,
        displayName: input.displayName,
        passwordHash,
        roleId: input.roleId,
        isSystemAdmin: false,
        isActive: true,
        mustChangePassword: input.mustChangePassword,
        dailyCapacity: input.dailyCapacity ?? 12,
        managerId: input.managerId ?? null,
        createdBy: actor.id,
      })
      .returning({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        roleId: users.roleId,
        isSystemAdmin: users.isSystemAdmin,
        isActive: users.isActive,
        mustChangePassword: users.mustChangePassword,
        dailyCapacity: users.dailyCapacity,
        managerId: users.managerId,
        createdAt: users.createdAt,
      });

    if (input.permissionOverrides.length > 0) {
      const dedup = new Map<string, PermissionEffect>();
      for (const ov of input.permissionOverrides) {
        dedup.set(ov.permissionKey, ov.effect);
      }
      await tx.insert(userPermissions).values(
        Array.from(dedup.entries()).map(([permissionKey, effect]) => ({
          userId: created.id,
          permissionKey,
          effect,
        }))
      );
    }

    await writeAuditLog(
      {
        actorId: actor.id,
        actorUsername: actor.username,
        action: 'user.created',
        entityType: 'user',
        entityId: created.id,
        metadata: {
          username: created.username,
          roleName: targetRole.name,
          managerId: created.managerId,
          overrideCount: input.permissionOverrides.length,
        },
        requestMeta,
      },
      tx
    );

    return {
      ...created,
      roleName: targetRole.name,
      permissionOverrides: input.permissionOverrides,
    };
  });
}

export async function updateUser(
  userId: string,
  input: {
    displayName?: string;
    roleId?: string;
    isActive?: boolean;
    dailyCapacity?: number;
    managerId?: string | null;
    permissionOverrides?: UserPermissionOverride[];
  },
  actor: AuthUser,
  requestMeta: RequestMeta
) {
  const [existing] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!existing) throw Errors.notFound('Employee not found.');

  if (existing.isSystemAdmin) {
    if (input.isActive === false) {
      throw Errors.conflict('The singleton Admin account cannot be deactivated.', 'ADMIN_LOCKED');
    }
    if (input.roleId && input.roleId !== existing.roleId) {
      throw Errors.conflict('The singleton Admin role cannot be reassigned.', 'ADMIN_LOCKED');
    }
    if (input.managerId) {
      throw Errors.conflict('The singleton Admin cannot report to another user.', 'ADMIN_LOCKED');
    }
  }

  if (input.managerId !== undefined) {
    await assertValidManager(input.managerId, userId);
  }

  if (input.roleId && input.roleId !== existing.roleId) {
    const [newRole] = await db.select().from(roles).where(eq(roles.id, input.roleId)).limit(1);
    if (!newRole || !newRole.isActive) {
      throw Errors.badRequest('Target role does not exist or is inactive.');
    }
    if (newRole.isSystemAdmin) {
      throw Errors.conflict(
        'Cannot assign the singleton Admin role to another user.',
        'SINGLE_ADMIN_VIOLATION'
      );
    }
  }

  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(users)
      .set({
        ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
        ...(input.roleId !== undefined ? { roleId: input.roleId } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.dailyCapacity !== undefined ? { dailyCapacity: input.dailyCapacity } : {}),
        ...(input.managerId !== undefined ? { managerId: input.managerId } : {}),
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        roleId: users.roleId,
        isSystemAdmin: users.isSystemAdmin,
        isActive: users.isActive,
        mustChangePassword: users.mustChangePassword,
        dailyCapacity: users.dailyCapacity,
        managerId: users.managerId,
        updatedAt: users.updatedAt,
      });

    if (input.permissionOverrides !== undefined && !existing.isSystemAdmin) {
      await tx.delete(userPermissions).where(eq(userPermissions.userId, userId));
      const dedup = new Map<string, PermissionEffect>();
      for (const ov of input.permissionOverrides) {
        dedup.set(ov.permissionKey, ov.effect);
      }
      if (dedup.size > 0) {
        await tx.insert(userPermissions).values(
          Array.from(dedup.entries()).map(([permissionKey, effect]) => ({
            userId,
            permissionKey,
            effect,
          }))
        );
      }
    }

    if (
      input.isActive === false ||
      (input.roleId && input.roleId !== existing.roleId) ||
      input.permissionOverrides !== undefined
    ) {
      await revokeAllUserSessions(userId, 'account_updated', tx);
    }

    await writeAuditLog(
      {
        actorId: actor.id,
        actorUsername: actor.username,
        action: 'user.updated',
        entityType: 'user',
        entityId: userId,
        metadata: {
          username: existing.username,
          isActive: updated.isActive,
          roleChanged: Boolean(input.roleId && input.roleId !== existing.roleId),
          overridesChanged: input.permissionOverrides !== undefined,
        },
        requestMeta,
      },
      tx
    );

    return updated;
  });
}

export async function resetUserPassword(
  userId: string,
  newPassword: string,
  mustChangePassword: boolean,
  actor: AuthUser,
  requestMeta: RequestMeta
) {
  const [existing] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!existing) throw Errors.notFound('Employee not found.');

  const passwordHash = await hashPassword(newPassword);
  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({
        passwordHash,
        mustChangePassword,
        failedLoginCount: 0,
        lockedUntil: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));

    await revokeAllUserSessions(userId, 'admin_password_reset', tx);

    await writeAuditLog(
      {
        actorId: actor.id,
        actorUsername: actor.username,
        action: 'user.password_reset',
        entityType: 'user',
        entityId: userId,
        metadata: { targetUsername: existing.username },
        requestMeta,
      },
      tx
    );
  });
}

export async function forceRevokeUserSessions(
  userId: string,
  actor: AuthUser,
  requestMeta: RequestMeta
) {
  const [existing] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!existing) throw Errors.notFound('Employee not found.');

  await revokeAllUserSessions(userId, 'admin_forced_logout');
  await writeAuditLog({
    actorId: actor.id,
    actorUsername: actor.username,
    action: 'user.sessions_revoked',
    entityType: 'user',
    entityId: userId,
    metadata: { targetUsername: existing.username },
    requestMeta,
  });
}
