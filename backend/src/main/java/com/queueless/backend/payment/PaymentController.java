package com.queueless.backend.payment;

import com.queueless.backend.payment.dto.*;
import com.queueless.backend.user.Role;
import com.queueless.backend.user.User;
import com.queueless.backend.user.UserRepository;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentService recoveryPaymentService;
    private final CashfreePaymentService cashfreePaymentService;
    private final UserRepository userRepository;

    // ============================================================
    // SUSPENSION RECOVERY FEE PAYMENTS
    // ============================================================

    @PostMapping("/api/payment/recovery/create-order")
    public ResponseEntity<RecoveryPaymentOrderResponse> createRecoveryOrder(
            @Valid @RequestBody CreateRecoveryPaymentOrderRequest req) {
        return ResponseEntity.ok(recoveryPaymentService.createRecoveryOrder(req));
    }

    @PostMapping("/api/payment/recovery/verify")
    public ResponseEntity<VerifyPaymentResponse> verifyRecoveryPayment(
            @Valid @RequestBody VerifyRecoveryPaymentRequest req) {
        return ResponseEntity.ok(recoveryPaymentService.verifyRecoveryPayment(req));
    }

    // ============================================================
    // CASHFREE ORDER BROKERAGE PAYMENTS
    // ============================================================

    @PostMapping("/api/payment/brokerage/initiate")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<InitiateBrokeragePaymentResponse> initiateBrokeragePayment(
            @Valid @RequestBody InitiateBrokeragePaymentRequest req,
            Authentication authentication) {
        User user = getUser(authentication.getName());
        InitiateBrokeragePaymentResponse res = cashfreePaymentService.initiateBrokeragePayment(req.getOrderId(), user);
        return ResponseEntity.ok(res);
    }

    @PostMapping("/api/payment/brokerage/verify")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<BrokeragePaymentStatusResponse> verifyBrokeragePayment(
            @Valid @RequestBody VerifyBrokeragePaymentRequest req,
            Authentication authentication) {
        User user = getUser(authentication.getName());
        BrokeragePaymentStatusResponse res = cashfreePaymentService.verifyBrokeragePayment(req, user);
        return ResponseEntity.ok(res);
    }

    @GetMapping("/api/payment/brokerage/status/{orderId}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<BrokeragePaymentStatusResponse> getBrokerageStatus(
            @PathVariable UUID orderId) {
        return ResponseEntity.ok(cashfreePaymentService.getBrokerageStatus(orderId));
    }

    // ============================================================
    // CASHFREE ASYNCHRONOUS WEBHOOK
    // ============================================================

    @PostMapping("/api/payment/cashfree/webhook")
    public ResponseEntity<String> handleCashfreeWebhook(
            @RequestBody String rawPayload,
            @RequestHeader(value = "x-webhook-signature", required = false) String signature,
            @RequestHeader(value = "x-webhook-timestamp", required = false) String timestamp) {
        boolean handled = cashfreePaymentService.handleWebhook(rawPayload, signature, timestamp);
        if (handled) {
            return ResponseEntity.ok("OK");
        }
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body("Invalid webhook signature or payload");
    }

    // ============================================================
    // ADMIN PAYMENT MANAGEMENT
    // ============================================================

    @GetMapping("/api/admin/payments/records")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Page<BrokeragePaymentAdminRecordResponse>> getAdminPaymentRecords(
            @RequestParam(required = false) Role accountType,
            @RequestParam(required = false) PaymentRecordStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        Page<BrokeragePaymentAdminRecordResponse> res = cashfreePaymentService.getAdminPaymentRecords(
                accountType, status, PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt")));
        return ResponseEntity.ok(res);
    }

    @GetMapping("/api/admin/payments/summary")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> getAdminPaymentSummary() {
        return ResponseEntity.ok(cashfreePaymentService.getAdminPaymentSummary());
    }

    private User getUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new UsernameNotFoundException("User not found with email: " + email));
    }
}
