import { request } from './client';
import type { StudentView, GroupChangePayload } from '../types/api';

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
};
