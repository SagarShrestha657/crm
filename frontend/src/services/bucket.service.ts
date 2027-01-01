import type { ActivityRecord, BucketRecord } from '../types/crm.types';
import { apiRequest } from '../utils/apiClient';

export const bucketService = {
  listBuckets: () => apiRequest<{ items: BucketRecord[] }>('/buckets'),

  createBucket: (payload: {
    name: string;
    description: string;
    nature?: string;
    frequency?: string;
    tatDays?: number;
    checklist?: string[];
    sortOrder: number;
    activities?: string[];
  }) => apiRequest<BucketRecord>('/buckets', { method: 'POST', body: payload }),

  updateBucket: (
    id: string,
    payload: {
      name?: string;
      description?: string;
      nature?: string;
      frequency?: string;
      tatDays?: number;
      checklist?: string[];
      sortOrder?: number;
      isActive?: boolean;
    }
  ) => apiRequest<BucketRecord>(`/buckets/${id}`, { method: 'PATCH', body: payload }),

  createActivities: (
    bucketId: string,
    payload: { names: string[]; defaultTatDays?: number | null }
  ) =>
    apiRequest<{ items: ActivityRecord[]; skipped: string[] }>(`/buckets/${bucketId}/activities`, {
      method: 'POST',
      body: payload,
    }),

  updateActivity: (
    activityId: string,
    payload: { name?: string; defaultTatDays?: number | null; isActive?: boolean }
  ) =>
    apiRequest<ActivityRecord>(`/buckets/activities/${activityId}`, {
      method: 'PATCH',
      body: payload,
    }),
};
