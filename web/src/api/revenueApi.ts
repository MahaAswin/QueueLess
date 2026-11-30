import { apiClient } from './axiosClient';
import type { RevenueSummary, RevenueAnalytics, FinancialTransaction } from '../types/revenue.types';

export const revenueApi = {
  getSummary: async (startDate?: string, endDate?: string) => {
    const res = await apiClient.get<RevenueSummary>('/api/admin/revenue/summary', {
      params: { startDate, endDate },
    });
    return res.data;
  },

  getAnalytics: async (startDate?: string, endDate?: string) => {
    const res = await apiClient.get<RevenueAnalytics>('/api/admin/revenue/analytics', {
      params: { startDate, endDate },
    });
    return res.data;
  },

  getTransactions: async (params?: {
    type?: string;
    status?: string;
    customerId?: string;
    shopId?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    size?: number;
  }) => {
    const res = await apiClient.get<{
      content: FinancialTransaction[];
      totalElements: number;
      totalPages: number;
      number: number;
    }>('/api/admin/revenue/transactions', { params });
    return res.data;
  },

  syncLedger: async () => {
    const res = await apiClient.post<{ success: boolean; message: string }>('/api/admin/revenue/sync');
    return res.data;
  },
};
