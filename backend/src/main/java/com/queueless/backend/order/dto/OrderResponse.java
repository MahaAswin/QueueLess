package com.queueless.backend.order.dto;

import com.queueless.backend.order.Order;
import com.queueless.backend.order.OrderStatus;
import com.queueless.backend.payment.PaymentRecordStatus;
import com.queueless.backend.slot.dto.PickupSlotResponse;
import com.queueless.backend.user.Role;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Getter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OrderResponse {

    private UUID id;
    private UUID customerId;
    private String customerName;
    private String customerPhone;
    private String customerEmail;
    private UUID shopId;
    private String shopName;
    private String shopPhone;
    private BigDecimal totalAmount;
    private BigDecimal customerBrokerageRate;
    private BigDecimal customerBrokerageAmount;
    private BigDecimal shopBrokerageRate;
    private BigDecimal shopBrokerageAmount;
    private BigDecimal netShopEarnings;
    private OrderStatus status;

    private PaymentRecordStatus customerBrokerageStatus;
    private PaymentRecordStatus shopBrokerageStatus;
    private boolean detailsUnlocked;
    private Instant detailsUnlockedAt;

    private BigDecimal customerCancellationRefundAmount;
    private String customerCancellationRefundStatus;
    private BigDecimal shopCancellationRefundAmount;
    private String shopCancellationRefundStatus;

    private List<OrderItemResponse> items;
    private PickupSlotResponse pickupSlot;
    private boolean reviewSubmitted;
    private boolean reviewSkipped;
    private Integer reviewRating;
    private Instant createdAt;
    private Instant updatedAt;

    public static OrderResponse fromEntity(Order order) {
        return fromEntity(order, null, null);
    }

    public static OrderResponse fromEntity(Order order, PickupSlotResponse pickupSlot) {
        return fromEntity(order, pickupSlot, null);
    }

    public static OrderResponse fromEntity(Order order, PickupSlotResponse pickupSlot, Role viewerRole) {
        List<OrderItemResponse> itemResponses = order.getItems().stream()
                .map(OrderItemResponse::fromEntity)
                .collect(Collectors.toList());

        boolean isFullyPaid = order.isBrokerageFullyPaid();
        String customerName;
        String customerPhone = null;
        String customerEmail = null;
        boolean detailsUnlocked = isFullyPaid;

        if (viewerRole == Role.SHOP_OWNER) {
            if (isFullyPaid) {
                customerName = order.getCustomer().getFullName();
                customerPhone = order.getCustomer().getPhone();
                customerEmail = order.getCustomer().getEmail();
                detailsUnlocked = true;
            } else {
                customerName = "Customer (Protected until brokerage verified)";
                customerPhone = null;
                customerEmail = null;
                detailsUnlocked = false;
            }
        } else {
            // Customer or Admin viewing
            customerName = order.getCustomer().getFullName();
            customerPhone = order.getCustomer().getPhone();
            customerEmail = order.getCustomer().getEmail();
        }

        String shopPhone = order.getShop() != null ? order.getShop().getPhone() : null;

        return OrderResponse.builder()
                .id(order.getId())
                .customerId(order.getCustomer().getId())
                .customerName(customerName)
                .customerPhone(customerPhone)
                .customerEmail(customerEmail)
                .shopId(order.getShop() != null ? order.getShop().getId() : null)
                .shopName(order.getShop() != null ? order.getShop().getShopName() : null)
                .shopPhone(shopPhone)
                .totalAmount(order.getTotalAmount())
                .customerBrokerageRate(order.getCustomerBrokerageRate())
                .customerBrokerageAmount(order.getCustomerBrokerageAmount())
                .shopBrokerageRate(order.getShopBrokerageRate())
                .shopBrokerageAmount(order.getShopBrokerageAmount())
                .netShopEarnings(order.getNetShopEarnings())
                .status(order.getStatus())
                .customerBrokerageStatus(order.getCustomerBrokerageStatus())
                .shopBrokerageStatus(order.getShopBrokerageStatus())
                .detailsUnlocked(detailsUnlocked)
                .detailsUnlockedAt(order.getDetailsUnlockedAt())
                .customerCancellationRefundAmount(order.getCustomerCancellationRefundAmount())
                .customerCancellationRefundStatus(order.getCustomerCancellationRefundStatus())
                .shopCancellationRefundAmount(order.getShopCancellationRefundAmount())
                .shopCancellationRefundStatus(order.getShopCancellationRefundStatus())
                .items(itemResponses)
                .pickupSlot(pickupSlot)
                .reviewSubmitted(order.isReviewSubmitted())
                .reviewSkipped(order.isReviewSkipped())
                .reviewRating(order.getReviewRating())
                .createdAt(order.getCreatedAt())
                .updatedAt(order.getUpdatedAt())
                .build();
    }
}
