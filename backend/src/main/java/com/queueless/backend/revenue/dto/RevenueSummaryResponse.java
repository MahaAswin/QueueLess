package com.queueless.backend.revenue.dto;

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
public class RevenueSummaryResponse {
    private BigDecimal totalRevenue;
    private BigDecimal totalBrokerage;
    private BigDecimal customerBrokerageRevenue;
    private BigDecimal shopBrokerageRevenue;
    private BigDecimal totalRecoveryFeeCollections;
    private BigDecimal totalRefunds;
    private BigDecimal netRevenue;
    private long totalTransactions;
    private Instant periodStart;
    private Instant periodEnd;
}
