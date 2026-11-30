export type PaymentStatus = 'UNPAID' | 'PAID' | 'WAIVED' | 'FAILED' | 'REFUNDED';
export type ReactivationStatus = 'PENDING' | 'ELIGIBLE' | 'REACTIVATED' | 'DENIED' | 'PERMANENTLY_BANNED';

export interface SuspensionRecord {
  id: string;
  accountId: string;
  accountType: 'CUSTOMER' | 'SHOP_OWNER';
  suspensionReason: string;
  suspensionCount: number;
  initialRecoveryFee: number;
  penaltyPercentage: number;
  penaltyAmount: number;
  finalRecoveryFee: number;
  paymentStatus: PaymentStatus;
  reactivationStatus: ReactivationStatus;
  permanentlyBanned: boolean;
  suspendedAt: string;
  paidAt?: string;
  reactivatedAt?: string;
  adminNotes?: string;
  createdByName?: string;
}

export interface SuspensionStatusResponse {
  suspended: boolean;
  permanentlyBanned: boolean;
  suspensionCount: number;
  reason?: string;
  recoveryFee?: number;
  paymentStatus?: PaymentStatus;
  paymentAllowed: boolean;
  activeSuspensionRecordId?: string;
  suspendedAt?: string;
}

export interface SuspendAccountPayload {
  accountId: string;
  accountType: 'CUSTOMER' | 'SHOP_OWNER';
  reason: string;
  adminNotes?: string;
}

export interface PermanentBanPayload {
  accountId: string;
  accountType: 'CUSTOMER' | 'SHOP_OWNER';
  reason: string;
  adminNotes?: string;
}

export interface ReactivateAccountPayload {
  suspensionRecordId: string;
  paymentVerified: boolean;
  notes?: string;
}
