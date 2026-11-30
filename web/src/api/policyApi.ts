import { apiClient } from './axiosClient';
import type {
  PolicyConfiguration,
  CurrentPolicies,
  SchedulePolicyPayload,
  CancelPolicyPayload,
} from '../types/policy.types';

export const policyApi = {
  getCurrentPolicies: async () => {
    const res = await apiClient.get<CurrentPolicies>('/api/policies/current');
    return res.data;
  },

  getPolicies: async (params?: { policyType?: string; status?: string; page?: number; size?: number }) => {
    const res = await apiClient.get<{
      content: PolicyConfiguration[];
      totalElements: number;
      totalPages: number;
      number: number;
    }>('/api/admin/policies', { params });
    return res.data;
  },

  schedulePolicy: async (payload: SchedulePolicyPayload) => {
    const res = await apiClient.post<PolicyConfiguration>('/api/admin/policies/schedule', payload);
    return res.data;
  },

  cancelPolicy: async (id: string, payload: CancelPolicyPayload) => {
    const res = await apiClient.post<PolicyConfiguration>(`/api/admin/policies/${id}/cancel`, payload);
    return res.data;
  },
};
