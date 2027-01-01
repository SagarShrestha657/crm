import type {
  ErrorCategory,
  FollowupType,
  ReviewResult,
  TaskPriority,
  TaskStatus,
} from '../config/constants';
import type { PaginatedResponse } from '../types/api.types';
import type {
  FollowupListResponse,
  TaskDetailRecord,
  TaskRecord,
} from '../types/crm.types';
import { apiRequest } from '../utils/apiClient';
import { toQueryString } from '../utils/format';

export interface FollowupQuery {
  search?: string;
  type?: FollowupType | '';
  startDate?: string;
  endDate?: string;
  dueOnly?: boolean;
  page?: number;
  cursor?: string;
  limit?: number;
}

export interface TaskQuery {
  search?: string;
  status?: TaskStatus | '';
  bucketId?: string;
  clientId?: string;
  assigneeId?: string;
  startDate?: string;
  endDate?: string;
  overdueOnly?: boolean;
  page?: number;
  cursor?: string;
  limit?: number;
}

export const taskService = {
  listTasks: (query: TaskQuery = {}) =>
    apiRequest<PaginatedResponse<TaskRecord>>(
      `/tasks${toQueryString({
        search: query.search,
        status: query.status || undefined,
        bucketId: query.bucketId || undefined,
        clientId: query.clientId || undefined,
        assigneeId: query.assigneeId || undefined,
        startDate: query.startDate || undefined,
        endDate: query.endDate || undefined,
        overdueOnly: query.overdueOnly,
        page: query.page,
        cursor: query.cursor,
        limit: query.limit,
      })}`
    ),

  listFollowups: (query: FollowupQuery = {}) =>
    apiRequest<FollowupListResponse>(
      `/tasks/followups${toQueryString({
        search: query.search,
        type: query.type || undefined,
        startDate: query.startDate || undefined,
        endDate: query.endDate || undefined,
        dueOnly: query.dueOnly,
        page: query.page,
        cursor: query.cursor,
        limit: query.limit,
      })}`
    ),

  getTaskDetail: (id: string) => apiRequest<TaskDetailRecord>(`/tasks/${id}`),

  createTask: (payload: {
    clientId: string;
    bucketId: string;
    activityId?: string | null;
    activityLabel: string;
    refNo?: string | null;
    assigneeId: string;
    checkerId?: string | null;
    receivedDate: string;
    dueDate: string;
    priority: TaskPriority;
    status: 'Pending' | 'In Progress';
    notes: string;
  }) => apiRequest<TaskDetailRecord>('/tasks', { method: 'POST', body: payload }),

  updateTask: (
    id: string,
    payload: Partial<{
      clientId: string;
      bucketId: string;
      activityId: string | null;
      activityLabel: string;
      refNo: string | null;
      assigneeId: string;
      checkerId: string | null;
      receivedDate: string;
      dueDate: string;
      priority: TaskPriority;
      status: 'Pending' | 'In Progress';
      notes: string;
    }>
  ) => apiRequest<TaskDetailRecord>(`/tasks/${id}`, { method: 'PATCH', body: payload }),

  updateChecklist: (id: string, checklistState: boolean[]) =>
    apiRequest<TaskDetailRecord>(`/tasks/${id}/checklist`, {
      method: 'PATCH',
      body: { checklistState },
    }),

  addFollowup: (
    id: string,
    payload: { type: FollowupType; note: string; nextFollowupDate?: string | null }
  ) =>
    apiRequest<TaskDetailRecord>(`/tasks/${id}/followups`, {
      method: 'POST',
      body: payload,
    }),

  submitTask: (id: string, notes?: string) =>
    apiRequest<TaskDetailRecord>(`/tasks/${id}/submit`, {
      method: 'POST',
      body: { notes },
    }),

  verifyTask: (
    id: string,
    payload: { result: ReviewResult; errorCategory?: ErrorCategory | null; remarks: string }
  ) =>
    apiRequest<TaskDetailRecord>(`/tasks/${id}/verify`, {
      method: 'POST',
      body: payload,
    }),

  deleteTask: (id: string, confirmPassword: string) =>
    apiRequest<{ ok: boolean }>(`/tasks/${id}`, {
      method: 'DELETE',
      stepUpPassword: confirmPassword,
    }),
};
