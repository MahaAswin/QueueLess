package com.queueless.backend.payment.cashfree;

import lombok.Getter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
@Getter
public class CashfreeConfig {

    @Value("${queueless.payment.cashfree.app-id:}")
    private String appId;

    @Value("${queueless.payment.cashfree.secret-key:}")
    private String secretKey;

    @Value("${queueless.payment.cashfree.env:SANDBOX}")
    private String env;

    @Value("${queueless.payment.cashfree.api-version:2023-08-01}")
    private String apiVersion;

    @Value("${queueless.frontend.url:http://localhost:5173}")
    private String frontendUrl;

    public String getBaseUrl() {
        if ("PRODUCTION".equalsIgnoreCase(env) || "PROD".equalsIgnoreCase(env)) {
            return "https://api.cashfree.com/pg";
        }
        return "https://sandbox.cashfree.com/pg";
    }

    public boolean isLive() {
        return appId != null && !appId.isBlank() && secretKey != null && !secretKey.isBlank();
    }
}
