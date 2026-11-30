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
public class CreateRecoveryPaymentOrderRequest {

    @NotNull(message = "Suspension record ID is required")
    private UUID suspensionRecordId;
}
