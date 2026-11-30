package com.queueless.backend.payment.cashfree.dto;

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
public class CashfreeRefundRequest {

    @JsonProperty("refund_amount")
    private BigDecimal refundAmount;

    @JsonProperty("refund_id")
    private String refundId;

    @JsonProperty("refund_note")
    private String refundNote;
}
