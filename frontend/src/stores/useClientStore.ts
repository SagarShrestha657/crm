import { create } from 'zustand';
import { CACHE_STALE_MS } from '../config/constants';
import { clientService, type ClientQuery } from '../services/client.service';
import type { PaginatedResponse } from '../types/api.types';
import type { ClientRecord } from '../types/crm.types';

interface CachedClients {
  data: PaginatedResponse<ClientRecord>;
  fetchedAt: number;
}

interface ClientState {
  cache: Record<string, CachedClients>;
  loading: boolean;
  fetchClients: (query: ClientQuery, force?: boolean) => Promise<PaginatedResponse<ClientRecord>>;
  invalidateAll: () => void;
  reset: () => void;
}

export const useClientStore = create<ClientState>((set, get) => ({
  cache: {},
  loading: false,

  fetchClients: async (query, force = false) => {
    const key = JSON.stringify({
      search: query.search ?? '',
      kycStatus: query.kycStatus ?? '',
      page: query.page ?? 1,
      limit: query.limit ?? 25,
      includeInactive: Boolean(query.includeInactive),
    });
    const existing = get().cache[key];
    if (!force && existing && Date.now() - existing.fetchedAt < CACHE_STALE_MS) {
      return existing.data;
    }
    set({ loading: true });
    try {
      const data = await clientService.listClients(query);
      set((state) => ({
        cache: { ...state.cache, [key]: { data, fetchedAt: Date.now() } },
        loading: false,
      }));
      return data;
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  invalidateAll: () => set({ cache: {} }),
  reset: () => set({ cache: {}, loading: false }),
}));
