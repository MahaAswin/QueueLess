package com.queueless.backend.policy.dto;

import com.queueless.backend.policy.PolicyConfiguration;
import com.queueless.backend.policy.PolicyStatus;
import com.queueless.backend.policy.PolicyType;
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
public class PolicyResponse {

    private UUID id;
    private PolicyType policyType;
    private Role targetRole;
    private int versionNumber;
    private PolicyStatus status;
    private BigDecimal previousValue;
    private BigDecimal newValue;
    private Instant effectiveAt;
    private String mandatoryReason;
    private UUID createdByAdminId;
    private UUID publishedByAdminId;
    private UUID cancelledByAdminId;
    private Instant executedAt;
    private Instant createdAt;
    private Instant updatedAt;

    public static PolicyResponse fromEntity(PolicyConfiguration p) {
        return PolicyResponse.builder()
                .id(p.getId())
                .policyType(p.getPolicyType())
                .targetRole(p.getTargetRole())
                .versionNumber(p.getVersionNumber())
                .status(p.getStatus())
                .previousValue(p.getPreviousValue())
                .newValue(p.getNewValue())
                .effectiveAt(p.getEffectiveAt())
                .mandatoryReason(p.getMandatoryReason())
                .createdByAdminId(p.getCreatedByAdminId())
                .publishedByAdminId(p.getPublishedByAdminId())
                .cancelledByAdminId(p.getCancelledByAdminId())
                .executedAt(p.getExecutedAt())
                .createdAt(p.getCreatedAt())
                .updatedAt(p.getUpdatedAt())
                .build();
    }
}
