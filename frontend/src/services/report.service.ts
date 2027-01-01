import type { TaskStatus } from '../config/constants';
import type {
  BucketSummaryRow,
  DashboardSummary,
  TeamPerformanceRow,
} from '../types/crm.types';
import { apiRequest } from '../utils/apiClient';

export const reportService = {
  getDashboard: () => apiRequest<DashboardSummary>('/reports/dashboard'),

  getTeamPerformance: () => apiRequest<{ items: TeamPerformanceRow[] }>('/reports/team-performance'),

  getBucketSummary: () => apiRequest<{ items: BucketSummaryRow[] }>('/reports/buckets'),

  exportTasksCsv: (payload: {
    search?: string;
    status?: TaskStatus | '';
    bucketId?: string;
    assigneeId?: string;
    startDate?: string;
    endDate?: string;
    overdueOnly?: boolean;
    confirmPassword: string;
  }) =>
    apiRequest<Blob>('/reports/tasks-export', {
      method: 'POST',
      body: {
        ...payload,
        status: payload.status || undefined,
        bucketId: payload.bucketId || undefined,
        assigneeId: payload.assigneeId || undefined,
        startDate: payload.startDate || undefined,
        endDate: payload.endDate || undefined,
      },
      responseType: 'blob',
    }),
};
