package com.queueless.backend.order;

import com.queueless.backend.payment.PaymentRecordStatus;
import com.queueless.backend.shop.Shop;
import com.queueless.backend.user.User;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(
    name = "orders",
    indexes = {
        @Index(name = "idx_order_customer", columnList = "customer_id"),
        @Index(name = "idx_order_shop", columnList = "shop_id"),
        @Index(name = "idx_order_status", columnList = "status")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Order {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id", nullable = false)
    private User customer;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "shop_id", nullable = false)
    private Shop shop;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal totalAmount;

    @Builder.Default
    @Column(name = "customer_brokerage_rate", nullable = false, precision = 5, scale = 2)
    private BigDecimal customerBrokerageRate = new BigDecimal("0.50");

    @Builder.Default
    @Column(name = "customer_brokerage_amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal customerBrokerageAmount = BigDecimal.ZERO;

    @Builder.Default
    @Column(name = "shop_brokerage_rate", nullable = false, precision = 5, scale = 2)
    private BigDecimal shopBrokerageRate = new BigDecimal("1.00");

    @Builder.Default
    @Column(name = "shop_brokerage_amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal shopBrokerageAmount = BigDecimal.ZERO;

    @Builder.Default
    @Column(name = "net_shop_earnings", nullable = false, precision = 10, scale = 2)
    private BigDecimal netShopEarnings = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private OrderStatus status;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<OrderItem> items = new ArrayList<>();

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private Instant updatedAt;

    @Column(name = "hidden_for_customer", nullable = false, columnDefinition = "BOOLEAN DEFAULT FALSE")
    @Builder.Default
    private boolean hiddenForCustomer = false;

    @Column(name = "review_submitted", nullable = false, columnDefinition = "BOOLEAN DEFAULT FALSE")
    @Builder.Default
    private boolean reviewSubmitted = false;

    @Column(name = "review_skipped", nullable = false, columnDefinition = "BOOLEAN DEFAULT FALSE")
    @Builder.Default
    private boolean reviewSkipped = false;

    @Column(name = "review_rating")
    private Integer reviewRating;

    @Enumerated(EnumType.STRING)
    @Column(name = "customer_brokerage_status")
    @Builder.Default
    private PaymentRecordStatus customerBrokerageStatus = PaymentRecordStatus.PENDING;

    @Column(name = "customer_brokerage_paid_at")
    private Instant customerBrokeragePaidAt;

    @Column(name = "customer_brokerage_payment_id")
    private String customerBrokeragePaymentId;

    @Enumerated(EnumType.STRING)
    @Column(name = "shop_brokerage_status")
    @Builder.Default
    private PaymentRecordStatus shopBrokerageStatus = PaymentRecordStatus.PENDING;

    @Column(name = "shop_brokerage_paid_at")
    private Instant shopBrokeragePaidAt;

    @Column(name = "shop_brokerage_payment_id")
    private String shopBrokeragePaymentId;

    @Column(name = "details_unlocked_at")
    private Instant detailsUnlockedAt;

    @Column(name = "customer_cancellation_refund_amount", precision = 10, scale = 2)
    @Builder.Default
    private BigDecimal customerCancellationRefundAmount = BigDecimal.ZERO;

    @Column(name = "customer_cancellation_refund_status")
    @Builder.Default
    private String customerCancellationRefundStatus = "NONE";

    @Column(name = "customer_cancellation_refund_ref")
    private String customerCancellationRefundRef;

    @Column(name = "shop_cancellation_refund_amount", precision = 10, scale = 2)
    @Builder.Default
    private BigDecimal shopCancellationRefundAmount = BigDecimal.ZERO;

    @Column(name = "shop_cancellation_refund_status")
    @Builder.Default
    private String shopCancellationRefundStatus = "NONE";

    @Column(name = "shop_cancellation_refund_ref")
    private String shopCancellationRefundRef;

    public boolean isBrokerageFullyPaid() {
        return customerBrokerageStatus == PaymentRecordStatus.SUCCESS &&
               shopBrokerageStatus == PaymentRecordStatus.SUCCESS;
    }

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
        if (this.status == null) {
            this.status = OrderStatus.PENDING;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }
}
