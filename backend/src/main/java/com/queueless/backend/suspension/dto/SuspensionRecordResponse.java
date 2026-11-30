package com.queueless.backend.suspension.dto;

import com.queueless.backend.suspension.PaymentStatus;
import com.queueless.backend.suspension.ReactivationStatus;
import com.queueless.backend.suspension.SuspensionRecord;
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
public class SuspensionRecordResponse {

    private UUID id;
    private UUID accountId;
    private Role accountType;
    private String accountName;
    private String accountEmail;
    private String suspensionReason;
    private int suspensionCount;
    private BigDecimal baseRecoveryFee;
    private BigDecimal calculatedRecoveryAmount;
    private UUID suspendedByAdminId;
    private PaymentStatus paymentStatus;
    private ReactivationStatus reactivationStatus;
    private String paymentReference;
    private Instant paymentVerifiedAt;
    private Instant reactivatedAt;
    private UUID reactivatedByAdminId;
    private Instant createdAt;
    private Instant updatedAt;

    public static SuspensionRecordResponse fromEntity(SuspensionRecord record) {
        if (record == null) return null;
        return SuspensionRecordResponse.builder()
                .id(record.getId())
                .accountId(record.getAccountId())
                .accountType(record.getAccountType())
                .accountName(record.getAccountName())
                .accountEmail(record.getAccountEmail())
                .suspensionReason(record.getSuspensionReason())
                .suspensionCount(record.getSuspensionCount())
                .baseRecoveryFee(record.getBaseRecoveryFee())
                .calculatedRecoveryAmount(record.getCalculatedRecoveryAmount())
                .suspendedByAdminId(record.getSuspendedByAdminId())
                .paymentStatus(record.getPaymentStatus())
                .reactivationStatus(record.getReactivationStatus())
                .paymentReference(record.getPaymentReference())
                .paymentVerifiedAt(record.getPaymentVerifiedAt())
                .reactivatedAt(record.getReactivatedAt())
                .reactivatedByAdminId(record.getReactivatedByAdminId())
                .createdAt(record.getCreatedAt())
                .updatedAt(record.getUpdatedAt())
                .build();
    }
}
