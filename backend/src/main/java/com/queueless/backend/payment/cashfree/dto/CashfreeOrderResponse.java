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
public class CashfreeOrderResponse {

    @JsonProperty("cf_order_id")
    private Object cfOrderId;

    @JsonProperty("order_id")
    private String orderId;

    @JsonProperty("order_currency")
    private String orderCurrency;

    @JsonProperty("order_amount")
    private BigDecimal orderAmount;

    @JsonProperty("order_status")
    private String orderStatus;

    @JsonProperty("payment_session_id")
    private String paymentSessionId;

    @JsonProperty("order_expiry_time")
    private String orderExpiryTime;
}
