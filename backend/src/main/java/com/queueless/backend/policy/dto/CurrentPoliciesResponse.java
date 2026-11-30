package com.queueless.backend.policy.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CurrentPoliciesResponse {
    private BigDecimal customerBrokerageRate;
    private BigDecimal shopBrokerageRate;
    private BigDecimal customerBaseSuspensionFee;
    private BigDecimal shopBaseSuspensionFee;
}
