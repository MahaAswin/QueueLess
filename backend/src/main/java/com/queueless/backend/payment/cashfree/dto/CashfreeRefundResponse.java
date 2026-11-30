package com.queueless.backend.payment.cashfree.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = true)
public class CashfreeRefundResponse {

    @JsonProperty("cf_refund_id")
    private Object cfRefundId;

    @JsonProperty("refund_id")
    private String refundId;

    @JsonProperty("order_id")
    private String orderId;

    @JsonProperty("refund_amount")
    private BigDecimal refundAmount;

    @JsonProperty("refund_currency")
    private String refundCurrency;

    @JsonProperty("refund_status")
    private String refundStatus;

    @JsonProperty("created_at")
    private String createdAt;
}
