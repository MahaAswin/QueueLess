export type NotificationType =
  | 'ORDER_PLACED'
  | 'ORDER_CONFIRMED'
  | 'ORDER_REJECTED'
  | 'ORDER_CANCELLED'
  | 'PICKUP_SLOT_REQUESTED'
  | 'PICKUP_SLOT_ACCEPTED'
  | 'PICKUP_SLOT_REJECTED'
  | 'PICKUP_SLOT_COUNTER_PROPOSED'
  | 'PICKUP_SLOT_CUSTOMER_ACCEPTED'
  | 'PICKUP_SLOT_CUSTOMER_REJECTED'
  | 'ORDER_PREPARING'
  | 'ORDER_READY_FOR_PICKUP'
  | 'ORDER_COLLECTED'
  | 'COMPLAINT_SUBMITTED'
  | 'COMPLAINT_REVIEWED'
  | 'ACCOUNT_SUSPENDED'
  | 'ACCOUNT_REINSTATED'
  | 'SHOP_SUSPENDED'
  | 'SHOP_REINSTATED'
  | 'POLICY_BROKERAGE_UPDATED'
  | 'POLICY_SUSPENSION_FEE_UPDATED'
  | 'RECOVERY_PAYMENT_INITIATED'
  | 'RECOVERY_PAYMENT_SUCCESSFUL'
  | 'RECOVERY_PAYMENT_FAILED'
  | 'PERMANENT_BAN'
  | 'TERMS_UPDATED_ACCEPTANCE_REQUIRED'
  | 'BROKERAGE_PAYMENT_REQUIRED'
  | 'BROKERAGE_PAYMENT_SUCCESSFUL'
  | 'BROKERAGE_PAYMENT_FAILED'
  | 'DETAILS_UNLOCKED'
  | 'BROKERAGE_REFUND_PROCESSED';

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedOrderId?: string;
  relatedShopId?: string;
  read: boolean;
  createdAt: string;
  readAt?: string;
}

export interface NotificationPageResponse {
  content: NotificationItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
}

export interface UnreadCountResponse {
  unreadCount: number;
}
