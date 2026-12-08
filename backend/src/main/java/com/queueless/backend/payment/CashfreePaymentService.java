package com.queueless.backend.payment;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.queueless.backend.audit.AdminAuditLog;
import com.queueless.backend.audit.AdminAuditLogRepository;
import com.queueless.backend.audit.AuditAction;
import com.queueless.backend.common.OrderNotFoundException;
import com.queueless.backend.notification.NotificationService;
import com.queueless.backend.notification.NotificationType;
import com.queueless.backend.order.Order;
import com.queueless.backend.order.OrderRepository;
import com.queueless.backend.order.OrderStatus;
import com.queueless.backend.payment.cashfree.CashfreeClient;
import com.queueless.backend.payment.cashfree.CashfreeConfig;
import com.queueless.backend.payment.cashfree.dto.*;
import com.queueless.backend.payment.dto.*;
import com.queueless.backend.revenue.FinancialTransaction;
import com.queueless.backend.revenue.FinancialTransactionRepository;
import com.queueless.backend.revenue.FinancialTransactionType;
import com.queueless.backend.user.Role;
import com.queueless.backend.user.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class CashfreePaymentService {

    private final CashfreeClient cashfreeClient;
    private final CashfreeConfig cashfreeConfig;
    private final PaymentRecordRepository paymentRecordRepository;
    private final OrderRepository orderRepository;
    private final FinancialTransactionRepository financialTransactionRepository;
    private final NotificationService notificationService;
    private final AdminAuditLogRepository auditLogRepository;
    private final ObjectMapper objectMapper = new ObjectMapper();

    /**
     * Initiates a Cashfree brokerage payment for either customer (0.5%) or shop owner (1.0%).
     * Brokerage is payable ONLY after the shop owner has accepted the order.
     */
    @Transactional
    public InitiateBrokeragePaymentResponse initiateBrokeragePayment(UUID orderId, User user) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new OrderNotFoundException("Order not found with ID: " + orderId));

        if (order.getStatus() == OrderStatus.PENDING) {
            throw new IllegalStateException("Brokerage payment can only be initiated after the shop owner has accepted the order.");
        }

        if (order.getStatus() == OrderStatus.CANCELLED || order.getStatus() == OrderStatus.REJECTED) {
            throw new IllegalStateException("Cannot initiate payment for an order with status: " + order.getStatus());
        }

        Role accountType;
        BigDecimal rate;
        BigDecimal fee;

        if (user.getId().equals(order.getCustomer().getId())) {
            accountType = Role.CUSTOMER;
            rate = order.getCustomerBrokerageRate();
            fee = order.getCustomerBrokerageAmount();

            if (order.getCustomerBrokerageStatus() == PaymentRecordStatus.SUCCESS) {
                throw new IllegalStateException("Customer brokerage has already been successfully paid for this order.");
            }
        } else if (order.getShop() != null && order.getShop().getOwner().getId().equals(user.getId())) {
            accountType = Role.SHOP_OWNER;
            rate = order.getShopBrokerageRate();
            fee = order.getShopBrokerageAmount();

            if (order.getShopBrokerageStatus() == PaymentRecordStatus.SUCCESS) {
                throw new IllegalStateException("Shop owner brokerage has already been successfully paid for this order.");
            }
        } else {
            throw new AccessDeniedException("You are not authorized to pay brokerage for this order.");
        }

        // Safeguard Cashfree minimum payment amount (₹1.00) and scale to 2 decimal places
        if (fee == null || fee.compareTo(BigDecimal.ONE) < 0) {
            fee = new BigDecimal("1.00");
        }
        fee = fee.setScale(2, RoundingMode.HALF_UP);

        // Idempotency: Reuse recent valid session if within 15 minutes and still CREATED/PENDING
        Optional<PaymentRecord> existingOpt = paymentRecordRepository
                .findTopByOrderIdAndAccountTypeOrderByCreatedAtDesc(orderId, accountType);

        if (existingOpt.isPresent()) {
            PaymentRecord existing = existingOpt.get();
            if ((existing.getStatus() == PaymentRecordStatus.CREATED || existing.getStatus() == PaymentRecordStatus.PENDING)
                    && existing.getPaymentSessionId() != null
                    && existing.getCreatedAt().isAfter(Instant.now().minus(15, ChronoUnit.MINUTES))) {
                return InitiateBrokeragePaymentResponse.builder()
                        .paymentRecordId(existing.getId())
                        .orderId(order.getId())
                        .accountType(accountType)
                        .brokerageRate(existing.getBrokerageRate())
                        .brokerageAmount(existing.getBrokerageAmount())
                        .gatewayOrderId(existing.getGatewayOrderId())
                        .paymentSessionId(existing.getPaymentSessionId())
                        .environment(cashfreeConfig.getEnv())
                        .provider("CASHFREE")
                        .build();
            }
        }

        String cfOrderId = "cf_" + order.getId().toString().replace("-", "").substring(0, 10)
                + "_" + (accountType == Role.CUSTOMER ? "cust" : "shop")
                + "_" + System.currentTimeMillis();

        String rawPhone = user.getPhone();
        String cleanPhone = rawPhone != null ? rawPhone.replaceAll("[^0-9]", "") : "";
        if (cleanPhone.length() > 10) {
            cleanPhone = cleanPhone.substring(cleanPhone.length() - 10);
        }
        if (cleanPhone.length() != 10) {
            cleanPhone = "9999999999";
        }

        String customerName = user.getFullName() != null && !user.getFullName().isBlank()
                ? user.getFullName()
                : (accountType == Role.CUSTOMER ? "Customer" : "Shop Owner");
        String customerEmail = user.getEmail() != null && !user.getEmail().isBlank()
                ? user.getEmail()
                : "support@queueless.com";

        String frontendUrl = cashfreeConfig.getFrontendUrl();
        if (frontendUrl == null || frontendUrl.isBlank()) {
            frontendUrl = "http://localhost:5173";
        }
        String returnUrl = frontendUrl + (accountType == Role.CUSTOMER
                ? "/customer/orders/" + order.getId() + "?cf_order_id={order_id}"
                : "/shop-owner/orders/" + order.getId() + "?cf_order_id={order_id}");

        CashfreeCreateOrderRequest cfReq = CashfreeCreateOrderRequest.builder()
                .orderId(cfOrderId)
                .orderAmount(fee)
                .orderCurrency("INR")
                .customerDetails(CashfreeCreateOrderRequest.CustomerDetails.builder()
                        .customerId("user_" + user.getId().toString().replace("-", "").substring(0, 12))
                        .customerName(customerName)
                        .customerEmail(customerEmail)
                        .customerPhone(cleanPhone)
                        .build())
                .orderMeta(CashfreeCreateOrderRequest.OrderMeta.builder()
                        .returnUrl(returnUrl)
                        .build())
                .orderNote("QueueLess Brokerage: " + (accountType == Role.CUSTOMER ? "Customer (0.5%)" : "Shop (1.0%)") + " Order #" + order.getId())
                .build();

        CashfreeOrderResponse cfResp = cashfreeClient.createOrder(cfReq);

        PaymentRecord record = PaymentRecord.builder()
                .orderId(order.getId())
                .accountId(user.getId())
                .accountType(accountType)
                .brokerageRate(rate)
                .brokerageAmount(fee)
                .gatewayOrderId(cfOrderId)
                .paymentSessionId(cfResp.getPaymentSessionId())
                .status(PaymentRecordStatus.CREATED)
                .build();

        PaymentRecord savedRecord = paymentRecordRepository.save(record);

        return InitiateBrokeragePaymentResponse.builder()
                .paymentRecordId(savedRecord.getId())
                .orderId(order.getId())
                .accountType(accountType)
                .brokerageRate(rate)
                .brokerageAmount(fee)
                .gatewayOrderId(cfOrderId)
                .paymentSessionId(cfResp.getPaymentSessionId())
                .environment(cashfreeConfig.getEnv())
                .provider("CASHFREE")
                .build();
    }

    /**
     * Verifies payment via Cashfree and updates order status.
     * Unlocks customer personal details only after BOTH customer and shop brokerage payments are verified.
     */
    @Transactional
    public BrokeragePaymentStatusResponse verifyBrokeragePayment(VerifyBrokeragePaymentRequest req, User user) {
        Order order = orderRepository.findById(req.getOrderId())
                .orElseThrow(() -> new OrderNotFoundException("Order not found with ID: " + req.getOrderId()));

        Role callerRole;
        if (user.getId().equals(order.getCustomer().getId())) {
            callerRole = Role.CUSTOMER;
        } else if (order.getShop() != null && order.getShop().getOwner().getId().equals(user.getId())) {
            callerRole = Role.SHOP_OWNER;
        } else {
            throw new AccessDeniedException("You are not authorized to verify brokerage for this order.");
        }

        PaymentRecord record = paymentRecordRepository
                .findTopByOrderIdAndAccountTypeOrderByCreatedAtDesc(order.getId(), callerRole)
                .orElseThrow(() -> new IllegalStateException("No payment record found for this order and role."));

        if (record.getStatus() == PaymentRecordStatus.SUCCESS) {
            return getBrokerageStatus(order);
        }

        // Verify with Cashfree Gateway
        List<CashfreePaymentAttemptResponse> attempts = cashfreeClient.getOrderPayments(record.getGatewayOrderId());
        boolean isSuccess = false;
        boolean isExplicitFailure = false;
        String gatewayPaymentId = req.getGatewayPaymentId();

        for (CashfreePaymentAttemptResponse attempt : attempts) {
            if ("SUCCESS".equalsIgnoreCase(attempt.getPaymentStatus())) {
                isSuccess = true;
                if (attempt.getCfPaymentId() != null) {
                    gatewayPaymentId = String.valueOf(attempt.getCfPaymentId());
                }
                break;
            } else if ("FAILED".equalsIgnoreCase(attempt.getPaymentStatus()) || "USER_DROPPED".equalsIgnoreCase(attempt.getPaymentStatus())) {
                isExplicitFailure = true;
            }
        }

        // In sandbox fallback mode when client sends verification
        if (!isSuccess && (!cashfreeConfig.isLive() || record.getPaymentSessionId().startsWith("session_sandbox_cf_"))) {
            isSuccess = true;
            if (gatewayPaymentId == null || gatewayPaymentId.isBlank()) {
                gatewayPaymentId = "cfpay_sb_" + UUID.randomUUID().toString().replace("-", "").substring(0, 10);
            }
        }

        if (!isSuccess) {
            record.setStatus(isExplicitFailure ? PaymentRecordStatus.FAILED : PaymentRecordStatus.PENDING);
            paymentRecordRepository.save(record);
            return getBrokerageStatus(order);
        }

        Instant now = Instant.now();
        record.setStatus(PaymentRecordStatus.SUCCESS);
        record.setGatewayPaymentId(gatewayPaymentId);
        record.setVerifiedAt(now);
        paymentRecordRepository.save(record);

        // Update Order brokerage fields
        if (callerRole == Role.CUSTOMER) {
            order.setCustomerBrokerageStatus(PaymentRecordStatus.SUCCESS);
            order.setCustomerBrokeragePaidAt(now);
            order.setCustomerBrokeragePaymentId(gatewayPaymentId);
        } else {
            order.setShopBrokerageStatus(PaymentRecordStatus.SUCCESS);
            order.setShopBrokeragePaidAt(now);
            order.setShopBrokeragePaymentId(gatewayPaymentId);
        }

        // Persist financial transaction
        financialTransactionRepository.save(FinancialTransaction.builder()
                .transactionType(callerRole == Role.CUSTOMER ? FinancialTransactionType.ORDER_BROKERAGE : FinancialTransactionType.ORDER_BROKERAGE)
                .orderId(order.getId())
                .customerId(order.getCustomer().getId())
                .shopId(order.getShop().getId())
                .grossAmount(order.getTotalAmount())
                .customerBrokerageRate(order.getCustomerBrokerageRate())
                .customerBrokerageAmount(callerRole == Role.CUSTOMER ? record.getBrokerageAmount() : BigDecimal.ZERO)
                .shopBrokerageRate(order.getShopBrokerageRate())
                .shopBrokerageAmount(callerRole == Role.SHOP_OWNER ? record.getBrokerageAmount() : BigDecimal.ZERO)
                .totalBrokerageAmount(record.getBrokerageAmount())
                .paymentReference(gatewayPaymentId)
                .paymentStatus(com.queueless.backend.suspension.PaymentStatus.PAID)
                .build());

        // Check whether BOTH customer and shop owner have now verified payment
        if (order.isBrokerageFullyPaid()) {
            order.setDetailsUnlockedAt(now);
            order.setStatus(OrderStatus.CONFIRMED);

            notificationService.createNotification(
                    order.getShop().getOwner(),
                    NotificationType.DETAILS_UNLOCKED,
                    "Customer Details Unlocked",
                    String.format("All brokerage payments for Order %s have been verified. Customer contact details are now unlocked. You may begin order preparation.",
                            order.getId().toString().substring(0, 8)),
                    order.getId(),
                    order.getShop().getId()
            );

            notificationService.createNotification(
                    order.getCustomer(),
                    NotificationType.BROKERAGE_PAYMENT_SUCCESSFUL,
                    "Brokerage Verified",
                    "Your brokerage payment has been verified. The outlet is now authorized to prepare your order.",
                    order.getId(),
                    order.getShop().getId()
            );
        } else {
            notificationService.createNotification(
                    user,
                    NotificationType.BROKERAGE_PAYMENT_SUCCESSFUL,
                    "Brokerage Received",
                    "Your brokerage fee payment has been successfully verified. Waiting for "
                            + (callerRole == Role.CUSTOMER ? "shop owner" : "customer") + " brokerage payment before fulfillment starts.",
                    order.getId(),
                    order.getShop() != null ? order.getShop().getId() : null
            );
        }

        Order savedOrder = orderRepository.save(order);
        return getBrokerageStatus(savedOrder);
    }

    /**
     * Retrieves current brokerage payment and unlock status.
     */
    @Transactional(readOnly = true)
    public BrokeragePaymentStatusResponse getBrokerageStatus(UUID orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new OrderNotFoundException("Order not found with ID: " + orderId));
        return getBrokerageStatus(order);
    }

    private BrokeragePaymentStatusResponse getBrokerageStatus(Order order) {
        boolean bothPaid = order.isBrokerageFullyPaid();
        return BrokeragePaymentStatusResponse.builder()
                .orderId(order.getId())
                .customerBrokerageStatus(order.getCustomerBrokerageStatus())
                .customerBrokerageAmount(order.getCustomerBrokerageAmount())
                .customerPaidAt(order.getCustomerBrokeragePaidAt())
                .shopBrokerageStatus(order.getShopBrokerageStatus())
                .shopBrokerageAmount(order.getShopBrokerageAmount())
                .shopPaidAt(order.getShopBrokeragePaidAt())
                .bothBrokeragePaid(bothPaid)
                .detailsUnlocked(bothPaid && order.getDetailsUnlockedAt() != null)
                .detailsUnlockedAt(order.getDetailsUnlockedAt())
                .customerRefundStatus(order.getCustomerCancellationRefundStatus())
                .customerRefundAmount(order.getCustomerCancellationRefundAmount())
                .shopRefundStatus(order.getShopCancellationRefundStatus())
                .shopRefundAmount(order.getShopCancellationRefundAmount())
                .build();
    }

    /**
     * Processes independent brokerage refunds on cancellation.
     * Customer gets 0.2% of order value.
     * Shop owner gets 0.5% of order value.
     * Only refunded if that party has actually paid!
     */
    @Transactional
    public void processBrokerageRefundsOnCancellation(Order order, String reason) {
        BigDecimal subtotal = order.getTotalAmount();
        Instant now = Instant.now();

        // 1. Customer Refund (0.2% of eligible order subtotal)
        if (order.getCustomerBrokerageStatus() == PaymentRecordStatus.SUCCESS
                && !"REFUNDED".equalsIgnoreCase(order.getCustomerCancellationRefundStatus())) {
            BigDecimal customerRefund = subtotal.multiply(new BigDecimal("0.20"))
                    .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);

            if (customerRefund.compareTo(BigDecimal.ZERO) > 0) {
                PaymentRecord custRecord = paymentRecordRepository
                        .findTopByOrderIdAndAccountTypeOrderByCreatedAtDesc(order.getId(), Role.CUSTOMER)
                        .orElse(null);

                String refundId = "rf_cust_" + order.getId().toString().replace("-", "").substring(0, 10);
                String gatewayOrderId = custRecord != null ? custRecord.getGatewayOrderId() : "mock_order";

                CashfreeRefundResponse cfRefund = cashfreeClient.createRefund(gatewayOrderId,
                        CashfreeRefundRequest.builder()
                                .refundId(refundId)
                                .refundAmount(customerRefund)
                                .refundNote("Customer 0.2% Cancellation Brokerage Refund: " + reason)
                                .build());

                order.setCustomerCancellationRefundAmount(customerRefund);
                order.setCustomerCancellationRefundStatus("REFUNDED");
                order.setCustomerCancellationRefundRef(cfRefund.getRefundId());

                if (custRecord != null) {
                    custRecord.setStatus(PaymentRecordStatus.REFUNDED);
                    custRecord.setRefundStatus("SUCCESS");
                    custRecord.setRefundAmount(customerRefund);
                    custRecord.setRefundReference(cfRefund.getRefundId());
                    custRecord.setRefundedAt(now);
                    paymentRecordRepository.save(custRecord);
                }

                financialTransactionRepository.save(FinancialTransaction.builder()
                        .transactionType(FinancialTransactionType.REFUND)
                        .orderId(order.getId())
                        .customerId(order.getCustomer().getId())
                        .grossAmount(customerRefund)
                        .customerBrokerageAmount(customerRefund.negate())
                        .totalBrokerageAmount(customerRefund.negate())
                        .paymentReference(cfRefund.getRefundId())
                        .paymentStatus(com.queueless.backend.suspension.PaymentStatus.PAID)
                        .build());

                notificationService.createNotification(
                        order.getCustomer(),
                        NotificationType.BROKERAGE_REFUND_PROCESSED,
                        "Brokerage Refund Processed",
                        String.format("A cancellation brokerage refund of ₹%s (Ref: %s) has been issued to your original payment method.",
                                customerRefund, cfRefund.getRefundId()),
                        order.getId(),
                        order.getShop().getId()
                );
            }
        }

        // 2. Shop Owner Refund (0.5% of eligible order subtotal)
        if (order.getShopBrokerageStatus() == PaymentRecordStatus.SUCCESS
                && !"REFUNDED".equalsIgnoreCase(order.getShopCancellationRefundStatus())) {
            BigDecimal shopRefund = subtotal.multiply(new BigDecimal("0.50"))
                    .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);

            if (shopRefund.compareTo(BigDecimal.ZERO) > 0) {
                PaymentRecord shopRecord = paymentRecordRepository
                        .findTopByOrderIdAndAccountTypeOrderByCreatedAtDesc(order.getId(), Role.SHOP_OWNER)
                        .orElse(null);

                String refundId = "rf_shop_" + order.getId().toString().replace("-", "").substring(0, 10);
                String gatewayOrderId = shopRecord != null ? shopRecord.getGatewayOrderId() : "mock_order";

                CashfreeRefundResponse cfRefund = cashfreeClient.createRefund(gatewayOrderId,
                        CashfreeRefundRequest.builder()
                                .refundId(refundId)
                                .refundAmount(shopRefund)
                                .refundNote("Shop Owner 0.5% Cancellation Brokerage Refund: " + reason)
                                .build());

                order.setShopCancellationRefundAmount(shopRefund);
                order.setShopCancellationRefundStatus("REFUNDED");
                order.setShopCancellationRefundRef(cfRefund.getRefundId());

                if (shopRecord != null) {
                    shopRecord.setStatus(PaymentRecordStatus.REFUNDED);
                    shopRecord.setRefundStatus("SUCCESS");
                    shopRecord.setRefundAmount(shopRefund);
                    shopRecord.setRefundReference(cfRefund.getRefundId());
                    shopRecord.setRefundedAt(now);
                    paymentRecordRepository.save(shopRecord);
                }

                financialTransactionRepository.save(FinancialTransaction.builder()
                        .transactionType(FinancialTransactionType.REFUND)
                        .orderId(order.getId())
                        .shopId(order.getShop().getId())
                        .grossAmount(shopRefund)
                        .shopBrokerageAmount(shopRefund.negate())
                        .totalBrokerageAmount(shopRefund.negate())
                        .paymentReference(cfRefund.getRefundId())
                        .paymentStatus(com.queueless.backend.suspension.PaymentStatus.PAID)
                        .build());

                notificationService.createNotification(
                        order.getShop().getOwner(),
                        NotificationType.BROKERAGE_REFUND_PROCESSED,
                        "Shop Brokerage Refund Processed",
                        String.format("A cancellation brokerage refund of ₹%s (Ref: %s) has been issued to your original payment method.",
                                shopRefund, cfRefund.getRefundId()),
                        order.getId(),
                        order.getShop().getId()
                );
            }
        }

        orderRepository.save(order);
    }

    /**
     * Handles Cashfree Webhook callbacks with signature verification and idempotency.
     */
    @Transactional
    public boolean handleWebhook(String rawPayload, String signature, String timestamp) {
        if (!cashfreeClient.verifyWebhookSignature(signature, rawPayload, timestamp)) {
            log.warn("Cashfree webhook signature verification failed!");
            return false;
        }

        try {
            JsonNode root = objectMapper.readTree(rawPayload);
            String type = root.path("type").asText("");
            JsonNode dataNode = root.path("data");
            String orderId = dataNode.path("order").path("order_id").asText();

            log.info("Processing Cashfree webhook: type={}, orderId={}", type, orderId);

            if (orderId == null || orderId.isBlank()) {
                return true;
            }

            Optional<PaymentRecord> recordOpt = paymentRecordRepository.findByGatewayOrderId(orderId);
            if (recordOpt.isEmpty()) {
                log.warn("No PaymentRecord found for webhook gateway orderId: " + orderId);
                return true;
            }

            PaymentRecord record = recordOpt.get();

            if ("PAYMENT_SUCCESS_WEBHOOK".equalsIgnoreCase(type) || "SUCCESS".equalsIgnoreCase(dataNode.path("payment").path("payment_status").asText())) {
                String paymentId = dataNode.path("payment").path("cf_payment_id").asText();
                if (record.getStatus() != PaymentRecordStatus.SUCCESS) {
                    record.setStatus(PaymentRecordStatus.SUCCESS);
                    record.setGatewayPaymentId(paymentId);
                    record.setVerifiedAt(Instant.now());
                    paymentRecordRepository.save(record);

                    Order order = orderRepository.findById(record.getOrderId()).orElse(null);
                    if (order != null) {
                        if (record.getAccountType() == Role.CUSTOMER) {
                            order.setCustomerBrokerageStatus(PaymentRecordStatus.SUCCESS);
                            order.setCustomerBrokeragePaidAt(Instant.now());
                            order.setCustomerBrokeragePaymentId(paymentId);

                            financialTransactionRepository.save(FinancialTransaction.builder()
                                    .transactionType(FinancialTransactionType.ORDER_BROKERAGE)
                                    .orderId(order.getId())
                                    .customerId(order.getCustomer().getId())
                                    .shopId(order.getShop().getId())
                                    .grossAmount(order.getTotalAmount() != null ? order.getTotalAmount() : BigDecimal.ZERO)
                                    .customerBrokerageRate(order.getCustomerBrokerageRate() != null ? order.getCustomerBrokerageRate() : new BigDecimal("0.50"))
                                    .customerBrokerageAmount(record.getBrokerageAmount())
                                    .shopBrokerageRate(order.getShopBrokerageRate() != null ? order.getShopBrokerageRate() : new BigDecimal("1.00"))
                                    .shopBrokerageAmount(BigDecimal.ZERO)
                                    .totalBrokerageAmount(record.getBrokerageAmount())
                                    .paymentReference(paymentId)
                                    .paymentStatus(com.queueless.backend.suspension.PaymentStatus.PAID)
                                    .build());
                        } else {
                            order.setShopBrokerageStatus(PaymentRecordStatus.SUCCESS);
                            order.setShopBrokeragePaidAt(Instant.now());
                            order.setShopBrokeragePaymentId(paymentId);

                            financialTransactionRepository.save(FinancialTransaction.builder()
                                    .transactionType(FinancialTransactionType.ORDER_BROKERAGE)
                                    .orderId(order.getId())
                                    .customerId(order.getCustomer().getId())
                                    .shopId(order.getShop().getId())
                                    .grossAmount(order.getTotalAmount() != null ? order.getTotalAmount() : BigDecimal.ZERO)
                                    .customerBrokerageRate(order.getCustomerBrokerageRate() != null ? order.getCustomerBrokerageRate() : new BigDecimal("0.50"))
                                    .customerBrokerageAmount(BigDecimal.ZERO)
                                    .shopBrokerageRate(order.getShopBrokerageRate() != null ? order.getShopBrokerageRate() : new BigDecimal("1.00"))
                                    .shopBrokerageAmount(record.getBrokerageAmount())
                                    .totalBrokerageAmount(record.getBrokerageAmount())
                                    .paymentReference(paymentId)
                                    .paymentStatus(com.queueless.backend.suspension.PaymentStatus.PAID)
                                    .build());
                        }
                        if (order.isBrokerageFullyPaid()) {
                            order.setDetailsUnlockedAt(Instant.now());
                            order.setStatus(OrderStatus.CONFIRMED);
                        }
                        orderRepository.save(order);
                    }
                }
            } else if ("PAYMENT_FAILED_WEBHOOK".equalsIgnoreCase(type) || "FAILED".equalsIgnoreCase(dataNode.path("payment").path("payment_status").asText())) {
                if (record.getStatus() != PaymentRecordStatus.SUCCESS) {
                    record.setStatus(PaymentRecordStatus.FAILED);
                    paymentRecordRepository.save(record);
                }
            }
            return true;
        } catch (Exception e) {
            log.error("Error processing Cashfree webhook payload", e);
            return false;
        }
    }

    /**
     * Admin queries for all brokerage payments.
     */
    @Transactional(readOnly = true)
    public Page<BrokeragePaymentAdminRecordResponse> getAdminPaymentRecords(Role accountType, PaymentRecordStatus status, Pageable pageable) {
        return paymentRecordRepository.findFiltered(accountType, status, pageable)
                .map(BrokeragePaymentAdminRecordResponse::fromEntity);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getAdminPaymentSummary() {
        BigDecimal totalCollected = Optional.ofNullable(paymentRecordRepository.sumTotalCollectedBrokerage()).orElse(BigDecimal.ZERO);
        BigDecimal custCollected = Optional.ofNullable(paymentRecordRepository.sumCustomerCollectedBrokerage()).orElse(BigDecimal.ZERO);
        BigDecimal shopCollected = Optional.ofNullable(paymentRecordRepository.sumShopCollectedBrokerage()).orElse(BigDecimal.ZERO);
        BigDecimal totalRefunded = Optional.ofNullable(paymentRecordRepository.sumTotalRefundedBrokerage()).orElse(BigDecimal.ZERO);
        BigDecimal netRevenue = totalCollected.subtract(totalRefunded);

        Map<String, Object> summary = new HashMap<>();
        summary.put("totalCollectedBrokerage", totalCollected);
        summary.put("customerCollectedBrokerage", custCollected);
        summary.put("shopCollectedBrokerage", shopCollected);
        summary.put("totalRefundedBrokerage", totalRefunded);
        summary.put("netBrokerageRevenue", netRevenue);
        summary.put("successCount", paymentRecordRepository.countByStatus(PaymentRecordStatus.SUCCESS));
        summary.put("pendingCount", paymentRecordRepository.countByStatus(PaymentRecordStatus.CREATED) + paymentRecordRepository.countByStatus(PaymentRecordStatus.PENDING));
        summary.put("failedCount", paymentRecordRepository.countByStatus(PaymentRecordStatus.FAILED));
        summary.put("refundedCount", paymentRecordRepository.countByStatus(PaymentRecordStatus.REFUNDED) + paymentRecordRepository.countByStatus(PaymentRecordStatus.PARTIALLY_REFUNDED));

        return summary;
    }
}
