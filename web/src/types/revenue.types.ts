import type { PaymentStatus } from './suspension.types';

export type FinancialTransactionType = 'ORDER_BROKERAGE' | 'SUSPENSION_RECOVERY' | 'REFUND';

export interface RevenueSummary {
  totalRevenue: number;
  totalBrokerage: number;
  customerBrokerageRevenue: number;
  shopBrokerageRevenue: number;
  totalRecoveryFeeCollections: number;
  totalRefunds: number;
  netRevenue: number;
  totalTransactions: number;
  periodStart?: string;
  periodEnd?: string;
}

export interface DailyRevenuePoint {
  date: string;
  customerBrokerage: number;
  shopBrokerage: number;
  recoveryFees: number;
  totalRevenue: number;
  transactionCount: number;
}

export interface RevenueAnalytics {
  customerBrokerageSharePercentage: number;
  shopBrokerageSharePercentage: number;
  recoveryFeeSharePercentage: number;
  timeline: DailyRevenuePoint[];
}

export interface FinancialTransaction {
  id: string;
  transactionType: FinancialTransactionType;
  orderId?: string;
  suspensionRecordId?: string;
  customerId?: string;
  customerName?: string;
  customerEmail?: string;
  shopId?: string;
  shopName?: string;
  grossAmount: number;
  customerBrokerageRate?: number;
  customerBrokerageAmount: number;
  shopBrokerageRate?: number;
  shopBrokerageAmount: number;
  totalBrokerageAmount: number;
  recoveryAmount: number;
  paymentReference?: string;
  paymentStatus: PaymentStatus;
  createdAt: string;
}
