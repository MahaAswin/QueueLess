export type AuditAction =
  | 'SUSPEND_ACCOUNT'
  | 'PERMANENT_BAN'
  | 'REACTIVATE_ACCOUNT'
  | 'POLICY_SCHEDULED'
  | 'POLICY_UPDATED'
  | 'POLICY_CANCELLED'
  | 'TERMS_PUBLISHED'
  | 'TERMS_UPDATED'
  | 'MANUAL_PAYMENT_WAIVER';

export interface AdminAuditLog {
  id: string;
  adminId?: string;
  adminEmail?: string;
  actionType: AuditAction;
  entityType: string;
  entityId: string;
  previousValue?: string;
  newValue?: string;
  reason: string;
  createdAt: string;
}
