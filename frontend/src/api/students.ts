import { request } from './client';
import type { StudentView, GroupChangePayload, StudentEditPayload } from '../types/api';

export const studentApi = {
  getOwnProfile: async (): Promise<StudentView> => {
    return request<StudentView>('/api/students/me', {
      method: 'GET',
    });
  },

  getStudentsList: async (): Promise<StudentView[]> => {
    return request<StudentView[]>('/api/students', {
      method: 'GET',
    });
  },

  getStudent: async (id: number): Promise<StudentView> => {
    return request<StudentView>(`/api/students/${id}`, {
      method: 'GET',
    });
  },

  approveStudent: async (id: number, groupCode: 'GROUP_1' | 'GROUP_2'): Promise<StudentView> => {
    const payload: GroupChangePayload = { groupCode };
    return request<StudentView>(`/api/students/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  changeGroup: async (id: number, groupCode: 'GROUP_1' | 'GROUP_2'): Promise<StudentView> => {
    const payload: GroupChangePayload = { groupCode };
    return request<StudentView>(`/api/students/${id}/group`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  editStudent: async (id: number, payload: StudentEditPayload): Promise<StudentView> => {
    return request<StudentView>(`/api/students/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteStudent: async (id: number): Promise<void> => {
    return request<void>(`/api/students/${id}`, { method: 'DELETE' });
  },
};
