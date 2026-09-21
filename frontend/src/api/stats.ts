import { request } from './client';
import type { StaffSummary, OwnSummary } from '../types/api';

export const statsApi = {
  getStaffSummary: async (): Promise<StaffSummary> => {
    return request<StaffSummary>('/api/stats', {
      method: 'GET',
    });
  },

  getOwnSummary: async (): Promise<OwnSummary> => {
    return request<OwnSummary>('/api/stats/me', {
      method: 'GET',
    });
  },
};
