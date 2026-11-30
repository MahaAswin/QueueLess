package com.queueless.backend.suspension.dto;

import com.queueless.backend.suspension.PaymentStatus;
import com.queueless.backend.suspension.ReactivationStatus;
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
public class SuspensionStatusResponse {

    private boolean isSuspended;
    private boolean isPermanentlyBanned;
    private UUID suspensionRecordId;
    private String suspensionReason;
    private Instant suspensionDate;
    private int suspensionCount;
    private BigDecimal recoveryAmount;
    private PaymentStatus paymentStatus;
    private ReactivationStatus reactivationStatus;
    private boolean canPayRecovery;
    private String instructions;
}
