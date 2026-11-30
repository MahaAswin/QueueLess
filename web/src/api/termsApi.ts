import { apiClient } from './axiosClient';
import type {
  TermsAndConditions,
  TermsAcceptance,
  PublishTermsPayload,
  AcceptTermsPayload,
} from '../types/terms.types';

export const termsApi = {
  getCurrentTerms: async (role: 'CUSTOMER' | 'SHOP_OWNER') => {
    const res = await apiClient.get<TermsAndConditions>(`/api/terms/${role.toLowerCase()}/current`);
    return res.data;
  },

  acceptTerms: async (payload: AcceptTermsPayload) => {
    const res = await apiClient.post('/api/terms/accept', payload);
    return res.data;
  },

  publishTerms: async (payload: PublishTermsPayload) => {
    const res = await apiClient.post<TermsAndConditions>('/api/admin/terms/publish', payload);
    return res.data;
  },

  getTermsHistory: async (role: 'CUSTOMER' | 'SHOP_OWNER', page = 0, size = 20) => {
    const res = await apiClient.get<{
      content: TermsAndConditions[];
      totalElements: number;
      totalPages: number;
    }>('/api/admin/terms', { params: { role, page, size } });
    return res.data;
  },

  getAcceptances: async (termsId: string, page = 0, size = 20) => {
    const res = await apiClient.get<{
      content: TermsAcceptance[];
      totalElements: number;
      totalPages: number;
    }>(`/api/admin/terms/${termsId}/acceptances`, { params: { page, size } });
    return res.data;
  },
};
