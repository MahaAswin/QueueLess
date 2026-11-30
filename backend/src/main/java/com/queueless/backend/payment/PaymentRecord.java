package com.queueless.backend.payment;

import com.queueless.backend.user.Role;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
    name = "payment_records",
    indexes = {
        @Index(name = "idx_pay_order_id", columnList = "order_id"),
        @Index(name = "idx_pay_account_id", columnList = "account_id"),
        @Index(name = "idx_pay_gateway_order_id", columnList = "gateway_order_id"),
        @Index(name = "idx_pay_status", columnList = "status")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PaymentRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "order_id", nullable = false)
    private UUID orderId;

    @Column(name = "account_id", nullable = false)
    private UUID accountId;

    @Enumerated(EnumType.STRING)
    @Column(name = "account_type", nullable = false)
    private Role accountType;

    @Column(name = "brokerage_rate", nullable = false, precision = 5, scale = 2)
    private BigDecimal brokerageRate;

    @Column(name = "brokerage_amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal brokerageAmount;

    @Column(name = "gateway_order_id", nullable = false)
    private String gatewayOrderId;

    @Column(name = "gateway_payment_id")
    private String gatewayPaymentId;

    @Column(name = "payment_session_id", length = 500)
    private String paymentSessionId;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    @Builder.Default
    private PaymentRecordStatus status = PaymentRecordStatus.CREATED;

    @Column(name = "refund_status")
    @Builder.Default
    private String refundStatus = "NONE";

    @Column(name = "refund_amount", precision = 10, scale = 2)
    @Builder.Default
    private BigDecimal refundAmount = BigDecimal.ZERO;

    @Column(name = "refund_reference")
    private String refundReference;

    @Column(name = "refunded_at")
    private Instant refundedAt;

    @Column(name = "verified_at")
    private Instant verifiedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
        if (this.status == null) {
            this.status = PaymentRecordStatus.CREATED;
        }
        if (this.refundStatus == null) {
            this.refundStatus = "NONE";
        }
        if (this.refundAmount == null) {
            this.refundAmount = BigDecimal.ZERO;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }
}
