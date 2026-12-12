export type OrderStatus =
  | 'PENDING'
  | 'AWAITING_BROKERAGE'
  | 'CONFIRMED'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'READY_FOR_PICKUP'
  | 'COLLECTED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REJECTED';

export interface OrderItem {
  id: string;
  productId: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
}

export interface OrderPickupSlotInfo {
  id?: string;
  slotId?: string;
  pickupDate?: string;
  startTime?: string;
  endTime?: string;
  requestedStartTime?: string;
  requestedEndTime?: string;
  proposedDate?: string;
  proposedStartTime?: string;
  proposedEndTime?: string;
  finalPickupDate?: string;
  finalStartTime?: string;
  finalEndTime?: string;
  agreedStartTime?: string;
  agreedEndTime?: string;
  status?: string;
}

export interface Order {
  id: string;
  customerId: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  shopId: string;
  shopName?: string;
  shopPhone?: string;
  status: OrderStatus;
  totalAmount: number;
  customerBrokerageRate?: number;
  customerBrokerageAmount?: number;
  shopBrokerageRate?: number;
  shopBrokerageAmount?: number;
  netShopEarnings?: number;
  customerBrokerageStatus?: 'CREATED' | 'PENDING' | 'SUCCESS' | 'FAILED' | 'EXPIRED' | 'REFUND_PENDING' | 'REFUNDED' | 'PARTIALLY_REFUNDED';
  shopBrokerageStatus?: 'CREATED' | 'PENDING' | 'SUCCESS' | 'FAILED' | 'EXPIRED' | 'REFUND_PENDING' | 'REFUNDED' | 'PARTIALLY_REFUNDED';
  detailsUnlocked?: boolean;
  detailsUnlockedAt?: string;
  customerCancellationRefundAmount?: number;
  customerCancellationRefundStatus?: string;
  shopCancellationRefundAmount?: number;
  shopCancellationRefundStatus?: string;
  items: OrderItem[];
  pickupSlot?: OrderPickupSlotInfo;
  reviewSubmitted?: boolean;
  reviewSkipped?: boolean;
  reviewRating?: number;
  createdAt: string;
  updatedAt?: string;
}

export interface OrderPageResponse {
  content: Order[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface CustomerExpenseSummary {
  totalSpent: number;
  completedOrders: number;
  totalOrders?: number;
  activeOrders?: number;
  averageOrderValue: number;
}
