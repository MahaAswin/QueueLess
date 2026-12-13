package com.queueless.backend.review;

import com.queueless.backend.common.OrderNotFoundException;
import com.queueless.backend.order.Order;
import com.queueless.backend.order.OrderRepository;
import com.queueless.backend.order.OrderStatus;
import com.queueless.backend.review.dto.OrderReviewResponse;
import com.queueless.backend.review.dto.SubmitReviewRequest;
import com.queueless.backend.shop.Shop;
import com.queueless.backend.shop.ShopRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OrderReviewService {

    private final OrderReviewRepository orderReviewRepository;
    private final OrderRepository orderRepository;
    private final ShopRepository shopRepository;

    @Transactional
    public OrderReviewResponse submitReview(UUID orderId, SubmitReviewRequest request, String customerEmail) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new OrderNotFoundException("Order not found"));

        if (!order.getCustomer().getEmail().equalsIgnoreCase(customerEmail)) {
            throw new AccessDeniedException("You can only review your own orders");
        }

        if (order.getStatus() != OrderStatus.COMPLETED && order.getStatus() != OrderStatus.COLLECTED) {
            throw new IllegalStateException("Only completed orders can be reviewed");
        }

        if (order.isReviewSubmitted() || orderReviewRepository.existsByOrderId(orderId)) {
            throw new IllegalStateException("Review has already been submitted for this order");
        }

        int stars = request.getRating();
        String trimmedComment = request.getComment() != null ? request.getComment().trim() : null;
        if (trimmedComment != null && trimmedComment.isEmpty()) {
            trimmedComment = null;
        }

        Shop shop = order.getShop();
        int updatedCount = shop.getReviewCount() + 1;
        int updatedSum = shop.getRatingSum() + stars;
        double updatedRating = Math.round(((double) updatedSum / updatedCount) * 10.0) / 10.0;

        shop.setReviewCount(updatedCount);
        shop.setRatingSum(updatedSum);
        shop.setRating(updatedRating);
        shopRepository.save(shop);

        order.setReviewSubmitted(true);
        order.setReviewSkipped(false);
        order.setReviewRating(stars);
        orderRepository.save(order);

        OrderReview review = orderReviewRepository.save(OrderReview.builder()
                .order(order)
                .shop(shop)
                .customer(order.getCustomer())
                .rating(stars)
                .comment(trimmedComment)
                .build());

        return OrderReviewResponse.fromEntity(review);
    }

    @Transactional
    public void skipReview(UUID orderId, String customerEmail) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new OrderNotFoundException("Order not found"));

        if (!order.getCustomer().getEmail().equalsIgnoreCase(customerEmail)) {
            throw new AccessDeniedException("You can only update your own orders");
        }

        if (order.getStatus() != OrderStatus.COMPLETED && order.getStatus() != OrderStatus.COLLECTED) {
            throw new IllegalStateException("Only completed orders can skip review");
        }

        if (!order.isReviewSubmitted() && !order.isReviewSkipped()) {
            order.setReviewSkipped(true);
            orderRepository.save(order);
        }
    }

    @Transactional(readOnly = true)
    public List<OrderReviewResponse> getShopReviews(UUID shopId, Authentication authentication) {
        Shop shop = shopRepository.findById(shopId).orElse(null);
        if (shop == null) {
            return List.of();
        }
        if (!shop.isShowReviewsPublicly()) {
            boolean isOwnerOrAdmin = false;
            if (authentication != null && authentication.isAuthenticated()) {
                String callerEmail = authentication.getName();
                boolean isOwner = shop.getOwner() != null && shop.getOwner().getEmail().equalsIgnoreCase(callerEmail);
                boolean isAdmin = authentication.getAuthorities().stream()
                        .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
                isOwnerOrAdmin = isOwner || isAdmin;
            }
            if (!isOwnerOrAdmin) {
                return List.of();
            }
        }
        return orderReviewRepository.findTop20ByShopIdOrderByCreatedAtDesc(shopId)
                .stream()
                .map(OrderReviewResponse::fromEntity)
                .toList();
    }
}
