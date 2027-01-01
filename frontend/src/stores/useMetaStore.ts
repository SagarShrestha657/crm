import { create } from 'zustand';
import { META_CACHE_STALE_MS } from '../config/constants';
import { bucketService } from '../services/bucket.service';
import { userService } from '../services/user.service';
import type { AssignableUser, BucketRecord } from '../types/crm.types';

interface MetaState {
  buckets: BucketRecord[];
  bucketsFetchedAt: number | null;
  assignableUsers: AssignableUser[];
  assignableFetchedAt: number | null;
  loadingBuckets: boolean;
  fetchBuckets: (force?: boolean) => Promise<BucketRecord[]>;
  fetchAssignableUsers: (force?: boolean) => Promise<AssignableUser[]>;
  invalidateBuckets: () => void;
  invalidateAssignableUsers: () => void;
  reset: () => void;
}

export const useMetaStore = create<MetaState>((set, get) => ({
  buckets: [],
  bucketsFetchedAt: null,
  assignableUsers: [],
  assignableFetchedAt: null,
  loadingBuckets: false,

  fetchBuckets: async (force = false) => {
    const { buckets, bucketsFetchedAt } = get();
    if (!force && bucketsFetchedAt && Date.now() - bucketsFetchedAt < META_CACHE_STALE_MS && buckets.length > 0) {
      return buckets;
    }
    set({ loadingBuckets: true });
    try {
      const res = await bucketService.listBuckets();
      set({ buckets: res.items, bucketsFetchedAt: Date.now(), loadingBuckets: false });
      return res.items;
    } catch (err) {
      set({ loadingBuckets: false });
      throw err;
    }
  },

  fetchAssignableUsers: async (force = false) => {
    const { assignableUsers, assignableFetchedAt } = get();
    if (
      !force &&
      assignableFetchedAt &&
      Date.now() - assignableFetchedAt < META_CACHE_STALE_MS &&
      assignableUsers.length > 0
    ) {
      return assignableUsers;
    }
    const res = await userService.listAssignable();
    set({ assignableUsers: res.items, assignableFetchedAt: Date.now() });
    return res.items;
  },

  invalidateBuckets: () => set({ bucketsFetchedAt: null }),
  invalidateAssignableUsers: () => set({ assignableFetchedAt: null }),
  reset: () =>
    set({
      buckets: [],
      bucketsFetchedAt: null,
      assignableUsers: [],
      assignableFetchedAt: null,
      loadingBuckets: false,
    }),
}));
