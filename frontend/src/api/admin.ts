import { request } from './client';
import type { UserView } from '../types/api';
import type { GroupCode } from '../utils/groupLabels';

export type RecoveryContact = { email: string | null; phone: string | null };
export type TeacherCredential = { id: number; email: string; fullName: string; temporaryPassword: string };
export const adminApi = {
  users: () => request<UserView[]>('/api/admin/users'),
  groups: (id: number) => request<{ groupCodes: GroupCode[] }>(`/api/admin/teachers/${id}/groups`),
  recoveryContact: (id: number) => request<RecoveryContact>(`/api/admin/teachers/${id}/recovery-contact`),
  setRecoveryContact: (id: number, data: RecoveryContact) =>
    request<RecoveryContact>(`/api/admin/teachers/${id}/recovery-contact`, { method: 'PUT', body: JSON.stringify(data) }),
  create: (data: { username: string; fullName: string; groupCodes: GroupCode[] }) =>
    request<TeacherCredential>('/api/admin/teachers', { method: 'POST', body: JSON.stringify(data) }),
  issueTemporaryPassword: (id: number) =>
    request<TeacherCredential>(`/api/admin/teachers/${id}/temporary-password`, { method: 'POST' }),
  edit: (id: number, data: { username: string; fullName: string; groupCodes: GroupCode[] }) =>
    request<UserView>(`/api/admin/teachers/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  status: (id: number, status: 'ACTIVE' | 'BLOCKED') =>
    request<UserView>(`/api/admin/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
};
