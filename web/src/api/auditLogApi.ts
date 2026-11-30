import { apiClient } from './axiosClient';
import type { AdminAuditLog } from '../types/auditLog.types';

export const auditLogApi = {
  getLogs: async (params?: {
    actionType?: string;
    entityType?: string;
    search?: string;
    page?: number;
    size?: number;
  }) => {
    const res = await apiClient.get<{
      content: AdminAuditLog[];
      totalElements: number;
      totalPages: number;
      number: number;
    }>('/api/admin/audit-logs', { params });
    return res.data;
  },
};
