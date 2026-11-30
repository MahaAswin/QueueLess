package com.queueless.backend.policy.dto;

import com.queueless.backend.policy.PolicyType;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SchedulePolicyRequest {

    @NotNull(message = "Policy type is required")
    private PolicyType policyType;

    @NotNull(message = "New policy value is required")
    @DecimalMin(value = "0.00", message = "Policy value cannot be negative")
    private BigDecimal newValue;

    @NotNull(message = "Effective date/time is required")
    private Instant effectiveAt;

    @NotBlank(message = "Mandatory justification reason is required")
    private String mandatoryReason;
}
