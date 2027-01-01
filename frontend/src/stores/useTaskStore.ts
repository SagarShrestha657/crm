import { create } from 'zustand';
import { CACHE_STALE_MS } from '../config/constants';
import { taskService, type TaskQuery } from '../services/task.service';
import type { PaginatedResponse } from '../types/api.types';
import type { TaskRecord } from '../types/crm.types';

interface CachedEntry {
  data: PaginatedResponse<TaskRecord>;
  fetchedAt: number;
}

interface TaskState {
  cache: Record<string, CachedEntry>;
  loadingKey: string | null;
  fetchTasks: (query: TaskQuery, force?: boolean) => Promise<PaginatedResponse<TaskRecord>>;
  invalidateAll: () => void;
  reset: () => void;
}

export function serializeTaskQuery(query: TaskQuery): string {
  return JSON.stringify({
    search: query.search ?? '',
    status: query.status ?? '',
    bucketId: query.bucketId ?? '',
    clientId: query.clientId ?? '',
    assigneeId: query.assigneeId ?? '',
    startDate: query.startDate ?? '',
    endDate: query.endDate ?? '',
    overdueOnly: Boolean(query.overdueOnly),
    page: query.page ?? 1,
    limit: query.limit ?? 20,
  });
}

export const useTaskStore = create<TaskState>((set, get) => ({
  cache: {},
  loadingKey: null,

  fetchTasks: async (query, force = false) => {
    const key = serializeTaskQuery(query);
    const existing = get().cache[key];
    if (!force && existing && Date.now() - existing.fetchedAt < CACHE_STALE_MS) {
      return existing.data;
    }

    set({ loadingKey: key });
    try {
      const data = await taskService.listTasks(query);
      set((state) => ({
        cache: {
          ...state.cache,
          [key]: { data, fetchedAt: Date.now() },
        },
        loadingKey: state.loadingKey === key ? null : state.loadingKey,
      }));
      return data;
    } catch (err) {
      set((state) => ({
        loadingKey: state.loadingKey === key ? null : state.loadingKey,
      }));
      throw err;
    }
  },

  invalidateAll: () => set({ cache: {} }),
  reset: () => set({ cache: {}, loadingKey: null }),
}));
