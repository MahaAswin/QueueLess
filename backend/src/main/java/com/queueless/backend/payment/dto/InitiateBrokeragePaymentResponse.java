package com.queueless.backend.payment.dto;

import com.queueless.backend.user.Role;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InitiateBrokeragePaymentResponse {

    private UUID paymentRecordId;
    private UUID orderId;
    private Role accountType;
    private BigDecimal brokerageRate;
    private BigDecimal brokerageAmount;
    private String gatewayOrderId;
    private String paymentSessionId;
    private String environment;
    private String provider;
}
