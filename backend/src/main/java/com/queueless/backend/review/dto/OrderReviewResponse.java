package com.queueless.backend.review.dto;

import com.queueless.backend.review.OrderReview;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OrderReviewResponse {
    private UUID id;
    private UUID orderId;
    private UUID shopId;
    private String customerName;
    private int rating;
    private String comment;
    private Instant createdAt;
    private Double shopRating;
    private int shopReviewCount;

    public static OrderReviewResponse fromEntity(OrderReview review) {
        return OrderReviewResponse.builder()
                .id(review.getId())
                .orderId(review.getOrder().getId())
                .shopId(review.getShop().getId())
                .customerName(review.getCustomer() != null ? review.getCustomer().getFullName() : "Customer")
                .rating(review.getRating())
                .comment(review.getComment())
                .createdAt(review.getCreatedAt())
                .shopRating(review.getShop().getRating())
                .shopReviewCount(review.getShop().getReviewCount())
                .build();
    }
}
