package com.queueless.backend.revenue;

import com.queueless.backend.suspension.PaymentStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
    name = "financial_transactions",
    indexes = {
        @Index(name = "idx_txn_type", columnList = "transaction_type"),
        @Index(name = "idx_txn_order_id", columnList = "order_id"),
        @Index(name = "idx_txn_customer_id", columnList = "customer_id"),
        @Index(name = "idx_txn_shop_id", columnList = "shop_id"),
        @Index(name = "idx_txn_created_at", columnList = "created_at"),
        @Index(name = "idx_txn_payment_status", columnList = "payment_status")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FinancialTransaction {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Enumerated(EnumType.STRING)
    @Column(name = "transaction_type", nullable = false)
    private FinancialTransactionType transactionType;

    @Column(name = "order_id")
    private UUID orderId;

    @Column(name = "suspension_record_id")
    private UUID suspensionRecordId;

    @Column(name = "customer_id")
    private UUID customerId;

    @Column(name = "shop_id")
    private UUID shopId;

    @Column(name = "gross_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal grossAmount;

    @Column(name = "customer_brokerage_rate", precision = 5, scale = 2)
    private BigDecimal customerBrokerageRate;

    @Column(name = "customer_brokerage_amount", precision = 10, scale = 2)
    @Builder.Default
    private BigDecimal customerBrokerageAmount = BigDecimal.ZERO;

    @Column(name = "shop_brokerage_rate", precision = 5, scale = 2)
    private BigDecimal shopBrokerageRate;

    @Column(name = "shop_brokerage_amount", precision = 10, scale = 2)
    @Builder.Default
    private BigDecimal shopBrokerageAmount = BigDecimal.ZERO;

    @Column(name = "total_brokerage_amount", precision = 10, scale = 2)
    @Builder.Default
    private BigDecimal totalBrokerageAmount = BigDecimal.ZERO;

    @Column(name = "recovery_amount", precision = 10, scale = 2)
    @Builder.Default
    private BigDecimal recoveryAmount = BigDecimal.ZERO;

    @Column(name = "payment_reference")
    private String paymentReference;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", nullable = false)
    @Builder.Default
    private PaymentStatus paymentStatus = PaymentStatus.PAID;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
    }
}
