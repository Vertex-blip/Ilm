import { request } from './client';
import type { Role } from '../types/api';

export interface TeacherProfile {
  id: number;
  fullName: string;
  role: Role;
  username: string;
  email: string | null;
  phone: string | null;
  groups: string[];
  studentCount: number;
  avatarUrl: string | null;
}

export const profileApi = {
  get: () => request<TeacherProfile>('/api/teacher/profile'),
  uploadAvatar: (file: File) => {
    const body = new FormData();
    body.append('file', file);
    return request<TeacherProfile>('/api/teacher/profile/avatar', { method: 'POST', body });
  },
  deleteAvatar: () => request<TeacherProfile>('/api/teacher/profile/avatar', { method: 'DELETE' }),
};
