import { apiClient } from './axiosClient';
import type {
  SuspensionRecord,
  SuspensionStatusResponse,
  SuspendAccountPayload,
  PermanentBanPayload,
  ReactivateAccountPayload,
} from '../types/suspension.types';

export const suspensionApi = {
  getSuspensionRecords: async (accountType?: string, page = 0, size = 20) => {
    const res = await apiClient.get('/api/admin/suspensions', {
      params: { accountType, page, size },
    });
    return res.data;
  },

  getAccountSuspensions: async (accountId: string) => {
    const res = await apiClient.get<SuspensionRecord[]>(`/api/admin/suspensions/account/${accountId}`);
    return res.data;
  },

  suspendAccount: async (payload: SuspendAccountPayload) => {
    const res = await apiClient.post<SuspensionRecord>('/api/admin/suspensions/suspend', payload);
    return res.data;
  },

  permanentlyBanAccount: async (payload: PermanentBanPayload) => {
    const res = await apiClient.post<SuspensionRecord>('/api/admin/suspensions/permanent-ban', payload);
    return res.data;
  },

  reactivateAccount: async (payload: ReactivateAccountPayload) => {
    const res = await apiClient.post<SuspensionRecord>('/api/admin/suspensions/reactivate', payload);
    return res.data;
  },

  getSuspensionStatus: async (email?: string) => {
    const res = await apiClient.get<SuspensionStatusResponse>('/api/suspension/status', {
      params: { email },
    });
    return res.data;
  },
};
