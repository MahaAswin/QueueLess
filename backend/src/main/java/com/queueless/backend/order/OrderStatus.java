package com.queueless.backend.order;

public enum OrderStatus {
    PENDING,
    AWAITING_BROKERAGE,
    CONFIRMED,
    REJECTED,
    PREPARING,
    READY_FOR_PICKUP,
    COLLECTED,
    COMPLETED, CANCELLED
}
