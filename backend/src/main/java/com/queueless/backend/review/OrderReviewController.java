package com.queueless.backend.review;

import com.queueless.backend.review.dto.OrderReviewResponse;
import com.queueless.backend.review.dto.SubmitReviewRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class OrderReviewController {

    private final OrderReviewService orderReviewService;

    @PostMapping("/api/orders/{orderId}/review")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ResponseEntity<OrderReviewResponse> submitReview(
            @PathVariable UUID orderId,
            @Valid @RequestBody SubmitReviewRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(
                orderReviewService.submitReview(orderId, request, authentication.getName())
        );
    }

    @PostMapping("/api/orders/{orderId}/review/skip")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ResponseEntity<Void> skipReview(
            @PathVariable UUID orderId,
            Authentication authentication) {
        orderReviewService.skipReview(orderId, authentication.getName());
        return ResponseEntity.ok().build();
    }

    @GetMapping("/api/shops/{shopId}/reviews")
    public ResponseEntity<List<OrderReviewResponse>> getShopReviews(
            @PathVariable UUID shopId,
            Authentication authentication) {
        return ResponseEntity.ok(orderReviewService.getShopReviews(shopId, authentication));
    }
}
