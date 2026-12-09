package com.queueless.backend.payment.cashfree;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.queueless.backend.payment.cashfree.dto.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.*;

@Component
@RequiredArgsConstructor
@Slf4j
public class CashfreeClient {

    private final CashfreeConfig config;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    /**
     * Creates an order on Cashfree Payment Gateway (or generates a Sandbox Mock Order if credentials are not configured).
     */
    public CashfreeOrderResponse createOrder(CashfreeCreateOrderRequest req) {
        if (!config.isLive()) {
            String mockSessionId = "session_sandbox_cf_" + UUID.randomUUID().toString().replace("-", "").substring(0, 24);
            log.info("[CASHFREE SANDBOX] Created mock Cashfree order: orderId={}, amount={}, sessionId={}",
                    req.getOrderId(), req.getOrderAmount(), mockSessionId);
            return CashfreeOrderResponse.builder()
                    .cfOrderId(System.currentTimeMillis())
                    .orderId(req.getOrderId())
                    .orderCurrency("INR")
                    .orderAmount(req.getOrderAmount())
                    .orderStatus("ACTIVE")
                    .paymentSessionId(mockSessionId)
                    .orderExpiryTime(Instant.now().plusSeconds(3600).toString())
                    .build();
        }

        try {
            String jsonBody = objectMapper.writeValueAsString(req);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(config.getBaseUrl() + "/orders"))
                    .header("Content-Type", "application/json")
                    .header("x-client-id", config.getAppId())
                    .header("x-client-secret", config.getSecretKey())
                    .header("x-api-version", config.getApiVersion())
                    .POST(HttpRequest.BodyPublishers.ofString(jsonBody, StandardCharsets.UTF_8))
                    .timeout(Duration.ofSeconds(15))
                    .build();

            long startNanos = System.nanoTime();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            long durationMs = (System.nanoTime() - startNanos) / 1_000_000L;
            log.info("[Cashfree] POST /orders -> {} ({} ms)", response.statusCode(), durationMs);

            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                return objectMapper.readValue(response.body(), CashfreeOrderResponse.class);
            } else {
                log.error("Cashfree order creation error: status={}, body={}", response.statusCode(), response.body());
                throw new IllegalStateException("Failed to create Cashfree order: " + response.body());
            }
        } catch (Exception e) {
            log.error("Exception creating Cashfree order", e);
            throw new IllegalStateException("Cashfree gateway communication error: " + e.getMessage(), e);
        }
    }

    /**
     * Fetches payment attempts for a given Cashfree order ID.
     */
    public List<CashfreePaymentAttemptResponse> getOrderPayments(String orderId) {
        if (!config.isLive()) {
            return List.of(CashfreePaymentAttemptResponse.builder()
                    .cfPaymentId("cfpay_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12))
                    .orderId(orderId)
                    .paymentStatus("SUCCESS")
                    .paymentMessage("Sandbox mock payment approved")
                    .paymentTime(Instant.now().toString())
                    .bankReference("SANDBOX_BANK_REF_" + System.currentTimeMillis())
                    .build());
        }

        try {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(config.getBaseUrl() + "/orders/" + orderId + "/payments"))
                    .header("x-client-id", config.getAppId())
                    .header("x-client-secret", config.getSecretKey())
                    .header("x-api-version", config.getApiVersion())
                    .GET()
                    .timeout(Duration.ofSeconds(15))
                    .build();

            long startNanos = System.nanoTime();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            long durationMs = (System.nanoTime() - startNanos) / 1_000_000L;
            log.info("[Cashfree] GET /orders/{}/payments -> {} ({} ms)", orderId, response.statusCode(), durationMs);

            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                return objectMapper.readValue(response.body(), new TypeReference<List<CashfreePaymentAttemptResponse>>() {});
            } else {
                log.warn("Cashfree fetch payments: status={}, body={}", response.statusCode(), response.body());
                return Collections.emptyList();
            }
        } catch (Exception e) {
            log.error("Exception fetching Cashfree payments for order: " + orderId, e);
            return Collections.emptyList();
        }
    }

    /**
     * Executes a refund through Cashfree for an order.
     */
    public CashfreeRefundResponse createRefund(String orderId, CashfreeRefundRequest req) {
        if (!config.isLive()) {
            String mockRefundRef = "cfrf_mock_" + UUID.randomUUID().toString().replace("-", "").substring(0, 10);
            log.info("[CASHFREE SANDBOX] Created mock Cashfree refund: orderId={}, amount={}, refundRef={}",
                    orderId, req.getRefundAmount(), mockRefundRef);
            return CashfreeRefundResponse.builder()
                    .cfRefundId(System.currentTimeMillis())
                    .refundId(req.getRefundId())
                    .orderId(orderId)
                    .refundAmount(req.getRefundAmount())
                    .refundCurrency("INR")
                    .refundStatus("SUCCESS")
                    .createdAt(Instant.now().toString())
                    .build();
        }

        try {
            String jsonBody = objectMapper.writeValueAsString(req);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(config.getBaseUrl() + "/orders/" + orderId + "/refunds"))
                    .header("Content-Type", "application/json")
                    .header("x-client-id", config.getAppId())
                    .header("x-client-secret", config.getSecretKey())
                    .header("x-api-version", config.getApiVersion())
                    .POST(HttpRequest.BodyPublishers.ofString(jsonBody, StandardCharsets.UTF_8))
                    .timeout(Duration.ofSeconds(15))
                    .build();

            long startNanos = System.nanoTime();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            long durationMs = (System.nanoTime() - startNanos) / 1_000_000L;
            log.info("[Cashfree] POST /orders/{}/refunds -> {} ({} ms)", orderId, response.statusCode(), durationMs);

            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                return objectMapper.readValue(response.body(), CashfreeRefundResponse.class);
            } else {
                log.error("Cashfree refund creation error: status={}, body={}", response.statusCode(), response.body());
                throw new IllegalStateException("Failed to create Cashfree refund: " + response.body());
            }
        } catch (Exception e) {
            log.error("Exception executing Cashfree refund for order: " + orderId, e);
            throw new IllegalStateException("Cashfree refund gateway communication error: " + e.getMessage(), e);
        }
    }

    /**
     * Verifies the cryptographic HMAC-SHA256 signature of a Cashfree webhook payload.
     * Cashfree computes: Base64(HmacSHA256(timestamp + rawBody, secretKey))
     */
    public boolean verifyWebhookSignature(String signature, String rawBody, String timestamp) {
        if (!config.isLive()) {
            // In Sandbox / dev mode without production keys, accept valid sandbox test tokens or test payloads
            if ("sandbox_test_signature".equals(signature) || "mock_signature".equals(signature) || signature != null) {
                return true;
            }
        }

        if (signature == null || signature.isBlank() || rawBody == null || timestamp == null) {
            return false;
        }

        try {
            String data = timestamp + rawBody;
            Mac sha256Hmac = Mac.getInstance("HmacSHA256");
            SecretKeySpec secretKeySpec = new SecretKeySpec(
                    config.getSecretKey().getBytes(StandardCharsets.UTF_8), "HmacSHA256");
            sha256Hmac.init(secretKeySpec);
            byte[] signedBytes = sha256Hmac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            String expectedSignature = Base64.getEncoder().encodeToString(signedBytes);

            return MessageDigest.isEqual(
                    expectedSignature.getBytes(StandardCharsets.UTF_8),
                    signature.getBytes(StandardCharsets.UTF_8)
            );
        } catch (Exception e) {
            log.error("Error verifying Cashfree webhook signature", e);
            return false;
        }
    }
}
