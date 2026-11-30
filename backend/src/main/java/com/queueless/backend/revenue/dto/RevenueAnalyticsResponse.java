package com.queueless.backend.revenue.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RevenueAnalyticsResponse {

    private BigDecimal customerBrokerageSharePercentage;
    private BigDecimal shopBrokerageSharePercentage;
    private BigDecimal recoveryFeeSharePercentage;

    private List<DailyRevenuePoint> timeline;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DailyRevenuePoint {
        private String date; // YYYY-MM-DD
        private BigDecimal customerBrokerage;
        private BigDecimal shopBrokerage;
        private BigDecimal recoveryFees;
        private BigDecimal totalRevenue;
        private long transactionCount;
    }
}
