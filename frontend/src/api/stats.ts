import { request } from './client';
import type { StaffSummary, OwnSummary } from '../types/api';

export interface StatisticsPeriod {
  fromDate: string;
  toDate: string;
  lessonRecords: number;
  attendedRecords: number;
  attendanceRate: number;
  completionRate: number;
  daily: Array<{ date: string; completed: number; partial: number; notCompleted: number; absent: number; total: number }>;
}

export interface StaffStatistics extends StaffSummary {
  weekMetrics: StatisticsPeriod;
  monthMetrics: StatisticsPeriod;
}

export const statsApi = {
  getStaffSummary: async (): Promise<StaffStatistics> => {
    return request<StaffStatistics>('/api/stats', {
      method: 'GET',
    });
  },

  getOwnSummary: async (): Promise<OwnSummary> => {
    return request<OwnSummary>('/api/stats/me', {
      method: 'GET',
    });
  },
};
