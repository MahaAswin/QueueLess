package com.queueless.backend.payment.cashfree.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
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
@JsonInclude(JsonInclude.Include.NON_NULL)
public class CashfreeCreateOrderRequest {

    @JsonProperty("order_id")
    private String orderId;

    @JsonProperty("order_amount")
    private BigDecimal orderAmount;

    @JsonProperty("order_currency")
    @Builder.Default
    private String orderCurrency = "INR";

    @JsonProperty("customer_details")
    private CustomerDetails customerDetails;

    @JsonProperty("order_meta")
    private OrderMeta orderMeta;

    @JsonProperty("order_note")
    private String orderNote;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public static class CustomerDetails {
        @JsonProperty("customer_id")
        private String customerId;

        @JsonProperty("customer_name")
        private String customerName;

        @JsonProperty("customer_email")
        private String customerEmail;

        @JsonProperty("customer_phone")
        private String customerPhone;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public static class OrderMeta {
        @JsonProperty("return_url")
        private String returnUrl;

        @JsonProperty("notify_url")
        private String notifyUrl;
    }
}
