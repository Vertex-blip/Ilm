import { request } from './client';
import type {
  LessonView,
  LessonInputPayload,
  ProgressView,
  ProgressInputPayload,
  NoteView,
  NoteInputPayload,
  StudentTaskView,
  TaskInputPayload,
} from '../types/api';

export const learningApi = {
  // Lessons
  getOwnLessons: async (): Promise<LessonView[]> => {
    return request<LessonView[]>('/api/students/me/lessons', {
      method: 'GET',
    });
  },

  getStudentLessons: async (studentId: number): Promise<LessonView[]> => {
    return request<LessonView[]>(`/api/students/${studentId}/lessons`, {
      method: 'GET',
    });
  },

  getLessonsByDate: async (date: string): Promise<LessonView[]> => {
    return request<LessonView[]>(`/api/students/lessons?date=${encodeURIComponent(date)}`, {
      method: 'GET',
    });
  },

  saveLesson: async (
    studentId: number,
    date: string,
    payload: LessonInputPayload
  ): Promise<LessonView> => {
    return request<LessonView>(`/api/students/${studentId}/lessons/${date}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  // Quran Progress
  getOwnQuranProgress: async (): Promise<ProgressView[]> => {
    return request<ProgressView[]>('/api/students/me/quran-progress', {
      method: 'GET',
    });
  },

  getStudentQuranProgress: async (studentId: number): Promise<ProgressView[]> => {
    return request<ProgressView[]>(`/api/students/${studentId}/quran-progress`, {
      method: 'GET',
    });
  },

  getQuranJournal: async (date: string): Promise<ProgressView[]> => {
    return request<ProgressView[]>(`/api/students/quran-journal?date=${encodeURIComponent(date)}`, {
      method: 'GET',
    });
  },

  getQuranJournalRange: async (startDate: string, endDate: string): Promise<ProgressView[]> => {
    return request<ProgressView[]>(
      `/api/students/quran-journal?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`,
      {
        method: 'GET',
      }
    );
  },

  createQuranProgress: async (
    studentId: number,
    payload: ProgressInputPayload
  ): Promise<ProgressView> => {
    return request<ProgressView>(`/api/students/${studentId}/quran-progress`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateQuranProgress: async (
    studentId: number,
    progressId: number,
    payload: ProgressInputPayload
  ): Promise<ProgressView> => {
    return request<ProgressView>(`/api/students/${studentId}/quran-progress/${progressId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteQuranProgress: async (studentId: number, progressId: number): Promise<void> => {
    return request<void>(`/api/students/${studentId}/quran-progress/${progressId}`, {
      method: 'DELETE',
    });
  },

  // Teacher Notes (Teacher/Admin only)
  getStudentNotes: async (studentId: number): Promise<NoteView[]> => {
    return request<NoteView[]>(`/api/students/${studentId}/notes`, {
      method: 'GET',
    });
  },

  createStudentNote: async (
    studentId: number,
    payload: NoteInputPayload
  ): Promise<NoteView> => {
    return request<NoteView>(`/api/students/${studentId}/notes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getStudentTasks: async (studentId: number): Promise<StudentTaskView[]> => {
    return request<StudentTaskView[]>(`/api/students/${studentId}/tasks`, { method: 'GET' });
  },

  getOwnTasks: async (): Promise<StudentTaskView[]> => {
    return request<StudentTaskView[]>('/api/students/me/tasks', { method: 'GET' });
  },

  createStudentTask: async (
    studentId: number,
    payload: TaskInputPayload
  ): Promise<StudentTaskView> => {
    return request<StudentTaskView>(`/api/students/${studentId}/tasks`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
