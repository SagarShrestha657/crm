import { create } from 'zustand';
import type { PermissionKey } from '../config/constants';
import { authService } from '../services/auth.service';
import type { AuthUser } from '../types/auth.types';
import { broadcastLogout } from '../utils/apiClient';
import { resetAllDataStores } from './resetAllStores';

interface AuthState {
  status: 'booting' | 'authenticated' | 'unauthenticated';
  user: AuthUser | null;
  permissions: PermissionKey[];
  permissionSet: Set<PermissionKey>;
  hydrate: () => Promise<void>;
  setSession: (user: AuthUser, permissions: PermissionKey[]) => void;
  clearSession: () => void;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  hasPermission: (key: PermissionKey) => boolean;
  hasAnyPermission: (keys: PermissionKey[]) => boolean;
}

let inflightHydrate: Promise<void> | null = null;

export const useAuthStore = create<AuthState>((set, get) => ({
  status: 'booting',
  user: null,
  permissions: [],
  permissionSet: new Set<PermissionKey>(),

  hydrate: async () => {
    if (inflightHydrate) return inflightHydrate;
    inflightHydrate = (async () => {
      try {
        const data = await authService.me();
        set({
          status: 'authenticated',
          user: data.user,
          permissions: data.permissions,
          permissionSet: new Set(data.permissions),
        });
      } catch {
        resetAllDataStores();
        set({
          status: 'unauthenticated',
          user: null,
          permissions: [],
          permissionSet: new Set(),
        });
      } finally {
        inflightHydrate = null;
      }
    })();
    return inflightHydrate;
  },

  setSession: (user, permissions) => {
    resetAllDataStores();
    set({
      status: 'authenticated',
      user,
      permissions,
      permissionSet: new Set(permissions),
    });
  },

  clearSession: () => {
    resetAllDataStores();
    set({
      status: 'unauthenticated',
      user: null,
      permissions: [],
      permissionSet: new Set(),
    });
  },

  logout: async () => {
    try {
      await authService.logout();
    } catch {
      // Ignore network errors while clearing local session
    }
    broadcastLogout();
    get().clearSession();
  },

  logoutAll: async () => {
    try {
      await authService.logoutAll();
    } catch {
      // Ignore
    }
    broadcastLogout();
    get().clearSession();
  },

  hasPermission: (key) => {
    const state = get();
    if (!state.user) return false;
    return state.user.isSystemAdmin || state.permissionSet.has(key);
  },

  hasAnyPermission: (keys) => {
    const state = get();
    if (!state.user) return false;
    if (state.user.isSystemAdmin) return true;
    return keys.some((k) => state.permissionSet.has(k));
  },
}));
