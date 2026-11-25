import { request } from './client';
import { invalidateStudents } from './students';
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
  deleteTeacher: async (id: number): Promise<void> => {
    try {
      await request<void>(`/api/admin/teachers/${id}`, { method: 'DELETE' });
    } finally {
      // A lost response can follow a committed deletion; never retain old staff-scoped display data.
      invalidateStudents();
    }
  },
  status: async (id: number, status: 'ACTIVE' | 'BLOCKED'): Promise<UserView> => {
    try {
      return await request<UserView>(`/api/admin/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
    } finally {
      invalidateStudents();
    }
  },
};
