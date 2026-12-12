import { apiClient } from '../api/axiosClient';

export interface OrderReviewItem {
  id: string;
  orderId: string;
  shopId: string;
  customerName: string;
  rating: number;
  comment?: string | null;
  createdAt: string;
  shopRating: number;
  shopReviewCount: number;
}

export const reviewService = {
  async submitReview(orderId: string, rating: number, comment?: string): Promise<OrderReviewItem> {
    const response = await apiClient.post<OrderReviewItem>(`/api/orders/${orderId}/review`, {
      rating,
      comment: comment?.trim() || undefined,
    });
    return response.data;
  },

  async skipReview(orderId: string): Promise<void> {
    await apiClient.post(`/api/orders/${orderId}/review/skip`);
  },

  async getShopReviews(shopId: string): Promise<OrderReviewItem[]> {
    const response = await apiClient.get<OrderReviewItem[]>(`/api/shops/${shopId}/reviews`);
    return response.data;
  },
};
