import { request } from './client';
import type { UserView } from '../types/api';

export type GroupCode = 'GROUP_1' | 'GROUP_2';
export const adminApi = {
  users: () => request<UserView[]>('/api/admin/users'),
  groups: (id: number) => request<{ groupCodes: GroupCode[] }>(`/api/admin/teachers/${id}/groups`),
  create: (data: { username: string; fullName: string; temporaryPassword: string; groupCodes: GroupCode[] }) =>
    request<UserView>('/api/admin/teachers', { method: 'POST', body: JSON.stringify(data) }),
  edit: (id: number, data: { username: string; fullName: string; groupCodes: GroupCode[] }) =>
    request<UserView>(`/api/admin/teachers/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  status: (id: number, status: 'ACTIVE' | 'BLOCKED') =>
    request<UserView>(`/api/admin/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
};
