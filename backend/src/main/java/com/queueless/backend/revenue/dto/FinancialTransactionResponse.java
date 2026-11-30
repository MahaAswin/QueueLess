package com.queueless.backend.revenue.dto;

import com.queueless.backend.revenue.FinancialTransactionType;
import com.queueless.backend.suspension.PaymentStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FinancialTransactionResponse {
    private UUID id;
    private FinancialTransactionType transactionType;
    private UUID orderId;
    private UUID suspensionRecordId;
    private UUID customerId;
    private String customerName;
    private String customerEmail;
    private UUID shopId;
    private String shopName;
    private BigDecimal grossAmount;
    private BigDecimal customerBrokerageRate;
    private BigDecimal customerBrokerageAmount;
    private BigDecimal shopBrokerageRate;
    private BigDecimal shopBrokerageAmount;
    private BigDecimal totalBrokerageAmount;
    private BigDecimal recoveryAmount;
    private String paymentReference;
    private PaymentStatus paymentStatus;
    private Instant createdAt;
}
