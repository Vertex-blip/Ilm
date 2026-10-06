import { getCachedData, writeData } from './readCache';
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
    return getCachedData<LessonView[]>('/api/students/me/lessons');
  },

  getStudentLessons: async (studentId: number): Promise<LessonView[]> => {
    return getCachedData<LessonView[]>(`/api/students/${studentId}/lessons`);
  },

  getLessonsByDate: async (date: string): Promise<LessonView[]> => {
    return getCachedData<LessonView[]>(`/api/students/lessons?date=${encodeURIComponent(date)}`);
  },

  saveLesson: async (
    studentId: number,
    date: string,
    payload: LessonInputPayload
  ): Promise<LessonView> => {
    return writeData<LessonView>(`/api/students/${studentId}/lessons/${date}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  // Quran Progress
  getOwnQuranProgress: async (): Promise<ProgressView[]> => {
    return getCachedData<ProgressView[]>('/api/students/me/quran-progress');
  },

  getStudentQuranProgress: async (studentId: number): Promise<ProgressView[]> => {
    return getCachedData<ProgressView[]>(`/api/students/${studentId}/quran-progress`);
  },

  getQuranJournal: async (date: string): Promise<ProgressView[]> => {
    return getCachedData<ProgressView[]>(`/api/students/quran-journal?date=${encodeURIComponent(date)}`);
  },

  getQuranJournalRange: async (startDate: string, endDate: string): Promise<ProgressView[]> => {
    return getCachedData<ProgressView[]>(
      `/api/students/quran-journal?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`
    );
  },

  createQuranProgress: async (
    studentId: number,
    payload: ProgressInputPayload
  ): Promise<ProgressView> => {
    return writeData<ProgressView>(`/api/students/${studentId}/quran-progress`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateQuranProgress: async (
    studentId: number,
    progressId: number,
    payload: ProgressInputPayload
  ): Promise<ProgressView> => {
    return writeData<ProgressView>(`/api/students/${studentId}/quran-progress/${progressId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteQuranProgress: async (studentId: number, progressId: number): Promise<void> => {
    return writeData<void>(`/api/students/${studentId}/quran-progress/${progressId}`, {
      method: 'DELETE',
    });
  },

  // Teacher Notes (Teacher/Admin only)
  getStudentNotes: async (studentId: number): Promise<NoteView[]> => {
    return getCachedData<NoteView[]>(`/api/students/${studentId}/notes`);
  },

  createStudentNote: async (
    studentId: number,
    payload: NoteInputPayload
  ): Promise<NoteView> => {
    return writeData<NoteView>(`/api/students/${studentId}/notes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getStudentTasks: async (studentId: number): Promise<StudentTaskView[]> => {
    return getCachedData<StudentTaskView[]>(`/api/students/${studentId}/tasks`);
  },

  getOwnTasks: async (): Promise<StudentTaskView[]> => {
    return getCachedData<StudentTaskView[]>('/api/students/me/tasks');
  },

  createStudentTask: async (
    studentId: number,
    payload: TaskInputPayload
  ): Promise<StudentTaskView> => {
    return writeData<StudentTaskView>(`/api/students/${studentId}/tasks`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
