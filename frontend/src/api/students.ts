import { request } from './client';
import { sessionManager, SessionExpiredError } from './sessionManager';
import type {
  StudentView,
  GroupChangePayload,
  StudentCreatePayload,
  StudentEditPayload,
} from '../types/api';

interface StudentCacheEntry {
  data: StudentView[];
  userIdentity: string;
  generation: number;
  expiresAt: number;
}

interface InFlightStudentRequest {
  userIdentity: string;
  generation: number;
  promise: Promise<StudentView[]>;
  controller: AbortController;
}

let studentsCache: StudentCacheEntry | null = null;
let studentsRequest: InFlightStudentRequest | null = null;

export const invalidateStudents = () => {
  studentsCache = null;
  if (studentsRequest) {
    try {
      studentsRequest.controller.abort();
    } catch {
      // ignore
    }
    studentsRequest = null;
  }
};

// Register cache invalidator with sessionManager so ANY session change/logout clears student cache
sessionManager.registerCacheClear(invalidateStudents);

export const studentApi = {
  getOwnProfile: async (): Promise<StudentView> => {
    return request<StudentView>('/api/students/me', {
      method: 'GET',
    });
  },

  getStudentsList: async (): Promise<StudentView[]> => {
    const currentGen = sessionManager.getGeneration();
    const currentIdentity = sessionManager.getUserIdentity();

    // If no user identity is known, make direct request without user-bound caching
    if (!currentIdentity) {
      return request<StudentView[]>('/api/students', { method: 'GET' });
    }

    // 1. Check if cached data is still valid for this specific user & session generation
    if (
      studentsCache &&
      studentsCache.userIdentity === currentIdentity &&
      studentsCache.generation === currentGen &&
      studentsCache.expiresAt > Date.now()
    ) {
      return studentsCache.data;
    }

    // 2. Check if there's an in-flight request for this specific user & session generation
    if (
      studentsRequest &&
      studentsRequest.userIdentity === currentIdentity &&
      studentsRequest.generation === currentGen
    ) {
      return studentsRequest.promise;
    }

    // If an in-flight request was for a different user/generation, abort it immediately
    if (studentsRequest) {
      try {
        studentsRequest.controller.abort();
      } catch {
        // ignore
      }
      studentsRequest = null;
    }

    const controller = new AbortController();
    const thisEntry: InFlightStudentRequest = {
      userIdentity: currentIdentity,
      generation: currentGen,
      promise: null as unknown as Promise<StudentView[]>,
      controller,
    };
    studentsRequest = thisEntry;

    const fetchPromise = (async () => {
      try {
        const data = await request<StudentView[]>('/api/students', {
          method: 'GET',
          signal: controller.signal,
        });

        // Verify session generation and user identity have not changed before committing to cache
        if (
          sessionManager.getGeneration() === currentGen &&
          sessionManager.getUserIdentity() === currentIdentity
        ) {
          studentsCache = {
            data,
            userIdentity: currentIdentity,
            generation: currentGen,
            expiresAt: Date.now() + 30_000,
          };
          return data;
        }

        throw new SessionExpiredError('Received student list belongs to an expired session');
      } finally {
        if (studentsRequest === thisEntry) {
          studentsRequest = null;
        }
      }
    })();

    thisEntry.promise = fetchPromise;
    return fetchPromise;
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

  clearCache: (): void => {
    invalidateStudents();
  },
};
