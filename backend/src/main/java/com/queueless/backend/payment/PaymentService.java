package com.queueless.backend.payment;

import com.queueless.backend.audit.AdminAuditLog;
import com.queueless.backend.audit.AdminAuditLogRepository;
import com.queueless.backend.audit.AuditAction;
import com.queueless.backend.notification.NotificationService;
import com.queueless.backend.notification.NotificationType;
import com.queueless.backend.payment.dto.*;
import com.queueless.backend.revenue.FinancialTransaction;
import com.queueless.backend.revenue.FinancialTransactionRepository;
import com.queueless.backend.revenue.FinancialTransactionType;
import com.queueless.backend.shop.Shop;
import com.queueless.backend.shop.ShopRepository;
import com.queueless.backend.suspension.PaymentStatus;
import com.queueless.backend.suspension.ReactivationStatus;
import com.queueless.backend.suspension.SuspensionRecord;
import com.queueless.backend.suspension.SuspensionRecordRepository;
import com.queueless.backend.suspension.SuspensionService;
import com.queueless.backend.suspension.dto.ReactivateAccountRequest;
import com.queueless.backend.user.Role;
import com.queueless.backend.user.User;
import com.queueless.backend.user.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.HexFormat;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class PaymentService {

    private final SuspensionRecordRepository suspensionRecordRepository;
    private final SuspensionService suspensionService;
    private final FinancialTransactionRepository financialTransactionRepository;
    private final UserRepository userRepository;
    private final ShopRepository shopRepository;
    private final NotificationService notificationService;
    private final AdminAuditLogRepository auditLogRepository;

    @Value("${queueless.payment.razorpay.key-id:}")
    private String razorpayKeyId;

    @Value("${queueless.payment.razorpay.key-secret:}")
    private String razorpayKeySecret;

    @Transactional
    public RecoveryPaymentOrderResponse createRecoveryOrder(CreateRecoveryPaymentOrderRequest req) {
        SuspensionRecord record = suspensionRecordRepository.findById(req.getSuspensionRecordId())
                .orElseThrow(() -> new IllegalArgumentException("Suspension record not found: " + req.getSuspensionRecordId()));

        if (record.isPermanentlyBanned() || record.getSuspensionCount() >= 4) {
            throw new IllegalStateException("Permanently banned accounts cannot be reactivated through payment.");
        }

        if (record.getPaymentStatus() == PaymentStatus.PAID) {
            throw new IllegalStateException("Recovery fee for this suspension has already been paid.");
        }

        BigDecimal fee = record.getFinalRecoveryFee();
        if (fee == null || fee.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalStateException("No valid recovery fee amount configured for this suspension.");
        }

        boolean useRazorpay = razorpayKeyId != null && !razorpayKeyId.isBlank() &&
                              razorpayKeySecret != null && !razorpayKeySecret.isBlank();

        String orderId = useRazorpay
                ? "order_rzp_" + UUID.randomUUID().toString().replace("-", "").substring(0, 14)
                : "mock_rec_order_" + UUID.randomUUID().toString().replace("-", "").substring(0, 10);

        String provider = useRazorpay ? "RAZORPAY" : "MOCK";
        String key = useRazorpay ? razorpayKeyId : "mock_public_key";

        log.info("Created recovery payment order: recordId={}, amount={}, provider={}",
                record.getId(), fee, provider);

        return RecoveryPaymentOrderResponse.builder()
                .orderId(orderId)
                .amount(fee)
                .currency("INR")
                .keyId(key)
                .provider(provider)
                .suspensionRecordId(record.getId())
                .build();
    }

    @Transactional
    public VerifyPaymentResponse verifyRecoveryPayment(VerifyRecoveryPaymentRequest req) {
        SuspensionRecord record = suspensionRecordRepository.findById(req.getSuspensionRecordId())
                .orElseThrow(() -> new IllegalArgumentException("Suspension record not found: " + req.getSuspensionRecordId()));

        if (record.isPermanentlyBanned() || record.getSuspensionCount() >= 4) {
            throw new IllegalStateException("Permanently banned accounts cannot be reactivated.");
        }

        boolean useRazorpay = razorpayKeyId != null && !razorpayKeyId.isBlank() &&
                              razorpayKeySecret != null && !razorpayKeySecret.isBlank();

        if (useRazorpay) {
            validateRazorpaySignature(req.getOrderId(), req.getPaymentId(), req.getSignature());
        }

        // 1. Mark suspension record paid
        Instant now = Instant.now();
        record.setPaymentStatus(PaymentStatus.PAID);
        record.setPaidAt(now);
        record.setPaymentReference(req.getPaymentId());
        record.setReactivationStatus(ReactivationStatus.ELIGIBLE);
        suspensionRecordRepository.save(record);

        // 2. Reactivate the account
        ReactivateAccountRequest reactivateReq = ReactivateAccountRequest.builder()
                .accountId(record.getAccountId())
                .accountType(record.getAccountType())
                .reason("Reactivated automatically upon successful payment reference: " + req.getPaymentId())
                .waiveFee(false)
                .build();

        suspensionService.reactivateAccount(reactivateReq, null, "SYSTEM_PAYMENT_GATEWAY");

        // 3. Persist financial transaction ledger record
        FinancialTransaction txn = FinancialTransaction.builder()
                .transactionType(FinancialTransactionType.SUSPENSION_RECOVERY)
                .suspensionRecordId(record.getId())
                .customerId(record.getAccountType() == Role.CUSTOMER ? record.getAccountId() : null)
                .shopId(record.getAccountType() == Role.SHOP_OWNER ? record.getAccountId() : null)
                .grossAmount(record.getFinalRecoveryFee())
                .recoveryAmount(record.getFinalRecoveryFee())
                .paymentReference(req.getPaymentId())
                .paymentStatus(PaymentStatus.PAID)
                .build();

        FinancialTransaction savedTxn = financialTransactionRepository.save(txn);

        // 4. Notify user
        notifyPaymentSuccess(record, req.getPaymentId());

        return VerifyPaymentResponse.builder()
                .success(true)
                .message("Payment verified successfully. Account has been reactivated.")
                .transactionId(savedTxn.getId())
                .reactivated(true)
                .build();
    }

    private void validateRazorpaySignature(String orderId, String paymentId, String signature) {
        if (signature == null || signature.isBlank()) {
            throw new IllegalArgumentException("Razorpay signature is required.");
        }
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            SecretKeySpec secretKey = new SecretKeySpec(razorpayKeySecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
            mac.init(secretKey);
            String payload = orderId + "|" + paymentId;
            byte[] hash = mac.doFinal(payload.getBytes(StandardCharsets.UTF_8));
            String generatedSignature = HexFormat.of().formatHex(hash);

            if (!generatedSignature.equalsIgnoreCase(signature)) {
                log.warn("Invalid payment signature: expected={}, provided={}", generatedSignature, signature);
                throw new IllegalArgumentException("Invalid payment signature.");
            }
        } catch (Exception e) {
            log.error("Signature verification error", e);
            throw new IllegalArgumentException("Signature verification failed: " + e.getMessage());
        }
    }

    private void notifyPaymentSuccess(SuspensionRecord record, String paymentId) {
        try {
            User targetUser = null;
            if (record.getAccountType() == Role.CUSTOMER) {
                targetUser = userRepository.findById(record.getAccountId()).orElse(null);
            } else if (record.getAccountType() == Role.SHOP_OWNER) {
                Shop shop = shopRepository.findById(record.getAccountId()).orElse(null);
                if (shop != null) {
                    targetUser = shop.getOwner();
                }
            }

            if (targetUser != null) {
                notificationService.createNotification(
                        targetUser,
                        NotificationType.RECOVERY_PAYMENT_SUCCESSFUL,
                        "Account Reactivated",
                        String.format("Your payment of ₹%s (Ref: %s) has been received. Your QueueLess account has been reactivated.",
                                record.getFinalRecoveryFee(), paymentId),
                        record.getId(),
                        null
                );
            }
        } catch (Exception e) {
            log.error("Failed to notify payment success", e);
        }
    }
}
