export type PolicyType =
  | 'CUSTOMER_BROKERAGE'
  | 'SHOP_BROKERAGE'
  | 'CUSTOMER_SUSPENSION_FEE'
  | 'SHOP_SUSPENSION_FEE';

export type PolicyStatus = 'DRAFT' | 'SCHEDULED' | 'ACTIVE' | 'CANCELLED';

export interface PolicyConfiguration {
  id: string;
  policyType: PolicyType;
  targetRole: 'CUSTOMER' | 'SHOP_OWNER';
  versionNumber: number;
  status: PolicyStatus;
  previousValue?: number;
  newValue: number;
  effectiveAt: string;
  mandatoryReason: string;
  createdByAdminId?: string;
  publishedByAdminId?: string;
  cancelledByAdminId?: string;
  executedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CurrentPolicies {
  customerBrokerageRate: number;
  shopBrokerageRate: number;
  customerBaseSuspensionFee: number;
  shopBaseSuspensionFee: number;
}

export interface SchedulePolicyPayload {
  policyType: PolicyType;
  newValue: number;
  effectiveAt: string; // ISO string
  mandatoryReason: string;
}

export interface CancelPolicyPayload {
  reason: string;
}
