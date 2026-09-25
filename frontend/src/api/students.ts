import { request } from './client';
import type { StudentView, GroupChangePayload, StudentCreatePayload, StudentEditPayload } from '../types/api';

let studentsCache: { data: StudentView[]; expiresAt: number } | null = null;
let studentsRequest: Promise<StudentView[]> | null = null;

const invalidateStudents = () => { studentsCache = null; };

export const studentApi = {
  getOwnProfile: async (): Promise<StudentView> => {
    return request<StudentView>('/api/students/me', {
      method: 'GET',
    });
  },

  getStudentsList: async (): Promise<StudentView[]> => {
    if (studentsCache && studentsCache.expiresAt > Date.now()) return studentsCache.data;
    if (studentsRequest) return studentsRequest;
    studentsRequest = request<StudentView[]>('/api/students', { method: 'GET' })
      .then((data) => {
        studentsCache = { data, expiresAt: Date.now() + 30_000 };
        return data;
      })
      .finally(() => { studentsRequest = null; });
    return studentsRequest;
  },

  getStudent: async (id: number): Promise<StudentView> => {
    return request<StudentView>(`/api/students/${id}`, {
      method: 'GET',
    });
  },

  createStudent: async (payload: StudentCreatePayload): Promise<StudentView> => {
    const result = await request<StudentView>('/api/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    invalidateStudents();
    return result;
  },

  uploadPhoto: async (id: number, file: File): Promise<StudentView> => {
    const data = new FormData();
    data.append('file', file);
    const result = await request<StudentView>(`/api/students/${id}/photo`, {
      method: 'POST',
      body: data,
    });
    invalidateStudents();
    return result;
  },

  photoUrl: (id: number): string => `/api/students/${id}/photo`,

  approveStudent: async (id: number, groupCode: 'GROUP_1' | 'GROUP_2'): Promise<StudentView> => {
    const payload: GroupChangePayload = { groupCode };
    const result = await request<StudentView>(`/api/students/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    invalidateStudents();
    return result;
  },

  changeGroup: async (id: number, groupCode: 'GROUP_1' | 'GROUP_2'): Promise<StudentView> => {
    const payload: GroupChangePayload = { groupCode };
    const result = await request<StudentView>(`/api/students/${id}/group`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    invalidateStudents();
    return result;
  },

  editStudent: async (id: number, payload: StudentEditPayload): Promise<StudentView> => {
    const result = await request<StudentView>(`/api/students/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    invalidateStudents();
    return result;
  },

  deleteStudent: async (id: number): Promise<void> => {
    await request<void>(`/api/students/${id}`, { method: 'DELETE' });
    invalidateStudents();
  },
};
