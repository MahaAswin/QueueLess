import { apiClient } from './axiosClient';

export interface RecoveryOrderResponse {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  provider: 'MOCK' | 'RAZORPAY';
  suspensionRecordId: string;
}

export interface VerifyPaymentPayload {
  suspensionRecordId: string;
  orderId: string;
  paymentId: string;
  signature?: string;
}

export interface InitiateBrokeragePaymentResponse {
  paymentRecordId: string;
  orderId: string;
  accountType: 'CUSTOMER' | 'SHOP_OWNER';
  brokerageRate: number;
  brokerageAmount: number;
  gatewayOrderId: string;
  paymentSessionId: string;
  environment: string;
  provider: string;
}

export interface VerifyBrokeragePaymentPayload {
  orderId: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
}

export interface BrokeragePaymentStatusResponse {
  orderId: string;
  customerBrokerageStatus: string;
  customerBrokerageAmount: number;
  customerPaidAt?: string;
  shopBrokerageStatus: string;
  shopBrokerageAmount: number;
  shopPaidAt?: string;
  bothBrokeragePaid: boolean;
  detailsUnlocked: boolean;
  detailsUnlockedAt?: string;
  customerRefundStatus?: string;
  customerRefundAmount?: number;
  shopRefundStatus?: string;
  shopRefundAmount?: number;
}

export interface BrokerageAdminRecordResponse {
  id: string;
  orderId: string;
  accountType: string;
  customerName?: string;
  shopName?: string;
  brokerageRate: number;
  brokerageAmount: number;
  gatewayOrderId: string;
  gatewayPaymentId?: string;
  status: string;
  refundStatus?: string;
  refundAmount?: number;
  refundReference?: string;
  createdAt: string;
  paidAt?: string;
}

export const paymentApi = {
  createRecoveryOrder: async (suspensionRecordId: string) => {
    const res = await apiClient.post<RecoveryOrderResponse>('/api/payment/recovery/create-order', {
      suspensionRecordId,
    });
    return res.data;
  },

  verifyRecoveryPayment: async (payload: VerifyPaymentPayload) => {
    const res = await apiClient.post<{
      success: boolean;
      message: string;
      transactionId: string;
      reactivated: boolean;
    }>('/api/payment/recovery/verify', payload);
    return res.data;
  },

  // CASHFREE BROKERAGE PAYMENTS
  initiateBrokeragePayment: async (orderId: string) => {
    const res = await apiClient.post<InitiateBrokeragePaymentResponse>('/api/payment/brokerage/initiate', {
      orderId,
    });
    return res.data;
  },

  verifyBrokeragePayment: async (payload: VerifyBrokeragePaymentPayload) => {
    const res = await apiClient.post<BrokeragePaymentStatusResponse>('/api/payment/brokerage/verify', payload);
    return res.data;
  },

  getBrokerageStatus: async (orderId: string) => {
    const res = await apiClient.get<BrokeragePaymentStatusResponse>(`/api/payment/brokerage/status/${orderId}`);
    return res.data;
  },

  // ADMIN
  getAdminPaymentRecords: async (params?: { accountType?: string; status?: string; page?: number; size?: number }) => {
    const res = await apiClient.get<{
      content: BrokerageAdminRecordResponse[];
      totalElements: number;
      totalPages: number;
      number: number;
      size: number;
    }>('/api/admin/payments/records', { params });
    return res.data;
  },

  getAdminPaymentSummary: async () => {
    const res = await apiClient.get<Record<string, unknown>>('/api/admin/payments/summary');
    return res.data;
  },
};
