package com.queueless.backend.payment.dto;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class VerifyBrokeragePaymentRequest {

    @NotNull(message = "Order ID is mandatory")
    private UUID orderId;

    private String gatewayOrderId;

    private String gatewayPaymentId;
}
