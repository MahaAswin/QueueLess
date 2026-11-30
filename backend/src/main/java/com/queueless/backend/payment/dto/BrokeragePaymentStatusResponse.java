package com.queueless.backend.payment.dto;

import com.queueless.backend.payment.PaymentRecordStatus;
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
public class BrokeragePaymentStatusResponse {

    private UUID orderId;
    private PaymentRecordStatus customerBrokerageStatus;
    private BigDecimal customerBrokerageAmount;
    private Instant customerPaidAt;

    private PaymentRecordStatus shopBrokerageStatus;
    private BigDecimal shopBrokerageAmount;
    private Instant shopPaidAt;

    private boolean bothBrokeragePaid;
    private boolean detailsUnlocked;
    private Instant detailsUnlockedAt;

    private String customerRefundStatus;
    private BigDecimal customerRefundAmount;

    private String shopRefundStatus;
    private BigDecimal shopRefundAmount;
}
