package com.queueless.backend.review;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface OrderReviewRepository extends JpaRepository<OrderReview, UUID> {
    boolean existsByOrderId(UUID orderId);
    List<OrderReview> findTop20ByShopIdOrderByCreatedAtDesc(UUID shopId);
}
