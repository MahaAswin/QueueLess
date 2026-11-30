package com.queueless.backend.payment;

public enum PaymentRecordStatus {
    CREATED,
    PENDING,
    SUCCESS,
    FAILED,
    EXPIRED,
    REFUND_PENDING,
    REFUNDED,
    PARTIALLY_REFUNDED
}
