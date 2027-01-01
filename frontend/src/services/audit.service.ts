import type { PaginatedResponse } from '../types/api.types';
import type { AuditLogRecord } from '../types/crm.types';
import { apiRequest } from '../utils/apiClient';
import { toQueryString } from '../utils/format';

export const auditService = {
  listAuditLogs: (query: {
    action?: string;
    entityType?: string;
    actorUsername?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    cursor?: string;
    limit?: number;
  }) =>
    apiRequest<PaginatedResponse<AuditLogRecord>>(
      `/audit-logs${toQueryString({
        action: query.action,
        entityType: query.entityType,
        actorUsername: query.actorUsername,
        startDate: query.startDate,
        endDate: query.endDate,
        page: query.page,
        cursor: query.cursor,
        limit: query.limit,
      })}`
    ),
};
