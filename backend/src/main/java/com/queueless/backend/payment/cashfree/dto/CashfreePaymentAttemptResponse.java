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
public class CashfreePaymentAttemptResponse {

    @JsonProperty("cf_payment_id")
    private Object cfPaymentId;

    @JsonProperty("order_id")
    private String orderId;

    @JsonProperty("payment_status")
    private String paymentStatus;

    @JsonProperty("payment_amount")
    private BigDecimal paymentAmount;

    @JsonProperty("payment_currency")
    private String paymentCurrency;

    @JsonProperty("payment_message")
    private String paymentMessage;

    @JsonProperty("payment_time")
    private String paymentTime;

    @JsonProperty("bank_reference")
    private String bankReference;
}
