package com.queueless.backend.suspension;

public enum ReactivationStatus {
    SUSPENDED,
    PENDING,
    ELIGIBLE,
    PENDING_ADMIN_APPROVAL,
    REACTIVATED,
    DENIED,
    PERMANENTLY_BANNED
}
