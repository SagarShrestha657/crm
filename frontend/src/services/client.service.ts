import type { ClientSegment, KycStatus } from '../config/constants';
import type { PaginatedResponse } from '../types/api.types';
import type { ClientRecord } from '../types/crm.types';
import { apiRequest } from '../utils/apiClient';
import { toQueryString } from '../utils/format';

export interface ClientQuery {
  search?: string;
  kycStatus?: KycStatus | '';
  page?: number;
  cursor?: string;
  limit?: number;
  includeInactive?: boolean;
}

export const clientService = {
  listClients: (query: ClientQuery = {}) =>
    apiRequest<PaginatedResponse<ClientRecord>>(
      `/clients${toQueryString({
        search: query.search,
        kycStatus: query.kycStatus || undefined,
        page: query.page,
        cursor: query.cursor,
        limit: query.limit,
        includeInactive: query.includeInactive,
      })}`
    ),

  createClient: (payload: {
    clientCode?: string;
    name: string;
    phone?: string | null;
    email?: string | null;
    segment?: ClientSegment;
    kycStatus?: KycStatus;
    contactRef?: string | null;
    notes?: string | null;
  }) => apiRequest<ClientRecord>('/clients', { method: 'POST', body: payload }),

  updateClient: (
    id: string,
    payload: {
      name?: string;
      phone?: string | null;
      email?: string | null;
      segment?: ClientSegment;
      kycStatus?: KycStatus;
      contactRef?: string | null;
      notes?: string | null;
      isActive?: boolean;
    }
  ) => apiRequest<ClientRecord>(`/clients/${id}`, { method: 'PATCH', body: payload }),
};
