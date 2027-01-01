import type { AuthSessionResponse, LoginOptionsResponse } from '../types/auth.types';
import { apiRequest, performSingleFlightRefresh } from '../utils/apiClient';

export const authService = {
  getLoginOptions: () =>
    apiRequest<LoginOptionsResponse>('/auth/login-options', { skipRefresh: true }),

  login: (payload: { roleId: string; userId: string; password: string }) =>
    apiRequest<AuthSessionResponse>('/auth/login', {
      method: 'POST',
      body: payload,
      skipRefresh: true,
    }),

  refresh: () => performSingleFlightRefresh<AuthSessionResponse>(),

  me: () => apiRequest<AuthSessionResponse>('/auth/me'),

  logout: () =>
    apiRequest<{ ok: boolean }>('/auth/logout', {
      method: 'POST',
      body: {},
      skipRefresh: true,
    }),

  logoutAll: () =>
    apiRequest<{ ok: boolean }>('/auth/logout-all', {
      method: 'POST',
      body: {},
    }),

  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    apiRequest<AuthSessionResponse>('/auth/change-password', {
      method: 'POST',
      body: payload,
    }),
};
