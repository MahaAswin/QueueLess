package com.queueless.backend.payment.dto;

import com.queueless.backend.payment.PaymentRecord;
import com.queueless.backend.payment.PaymentRecordStatus;
import com.queueless.backend.user.Role;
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
public class BrokeragePaymentAdminRecordResponse {

    private UUID id;
    private UUID orderId;
    private UUID accountId;
    private Role accountType;
    private BigDecimal brokerageRate;
    private BigDecimal brokerageAmount;
    private String gatewayOrderId;
    private String gatewayPaymentId;
    private PaymentRecordStatus status;
    private String refundStatus;
    private BigDecimal refundAmount;
    private String refundReference;
    private Instant refundedAt;
    private Instant verifiedAt;
    private Instant createdAt;

    public static BrokeragePaymentAdminRecordResponse fromEntity(PaymentRecord entity) {
        return BrokeragePaymentAdminRecordResponse.builder()
                .id(entity.getId())
                .orderId(entity.getOrderId())
                .accountId(entity.getAccountId())
                .accountType(entity.getAccountType())
                .brokerageRate(entity.getBrokerageRate())
                .brokerageAmount(entity.getBrokerageAmount())
                .gatewayOrderId(entity.getGatewayOrderId())
                .gatewayPaymentId(entity.getGatewayPaymentId())
                .status(entity.getStatus())
                .refundStatus(entity.getRefundStatus())
                .refundAmount(entity.getRefundAmount())
                .refundReference(entity.getRefundReference())
                .refundedAt(entity.getRefundedAt())
                .verifiedAt(entity.getVerifiedAt())
                .createdAt(entity.getCreatedAt())
                .build();
    }
}
