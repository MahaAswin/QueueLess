package com.queueless.backend.payment;

import com.queueless.backend.audit.AdminAuditLogRepository;
import com.queueless.backend.notification.NotificationService;
import com.queueless.backend.notification.NotificationType;
import com.queueless.backend.order.Order;
import com.queueless.backend.order.OrderRepository;
import com.queueless.backend.order.OrderStatus;
import com.queueless.backend.payment.cashfree.CashfreeClient;
import com.queueless.backend.payment.cashfree.CashfreeConfig;
import com.queueless.backend.payment.cashfree.dto.CashfreeOrderResponse;
import com.queueless.backend.payment.cashfree.dto.CashfreePaymentAttemptResponse;
import com.queueless.backend.payment.cashfree.dto.CashfreeRefundResponse;
import com.queueless.backend.payment.dto.BrokeragePaymentStatusResponse;
import com.queueless.backend.payment.dto.InitiateBrokeragePaymentResponse;
import com.queueless.backend.payment.dto.VerifyBrokeragePaymentRequest;
import com.queueless.backend.revenue.FinancialTransactionRepository;
import com.queueless.backend.shop.Shop;
import com.queueless.backend.user.Role;
import com.queueless.backend.user.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CashfreePaymentServiceTest {

    @Mock
    private CashfreeClient cashfreeClient;

    @Mock
    private CashfreeConfig cashfreeConfig;

    @Mock
    private PaymentRecordRepository paymentRecordRepository;

    @Mock
    private OrderRepository orderRepository;

    @Mock
    private FinancialTransactionRepository financialTransactionRepository;

    @Mock
    private NotificationService notificationService;

    @Mock
    private AdminAuditLogRepository auditLogRepository;

    @InjectMocks
    private CashfreePaymentService paymentService;

    private User customer;
    private User shopOwner;
    private Shop shop;
    private Order order;
    private UUID orderId;

    @BeforeEach
    void setUp() {
        customer = User.builder()
                .id(UUID.randomUUID())
                .fullName("Test Customer")
                .email("customer@test.com")
                .phone("9876543210")
                .role(Role.CUSTOMER)
                .build();

        shopOwner = User.builder()
                .id(UUID.randomUUID())
                .fullName("Test Owner")
                .email("owner@test.com")
                .phone("9876543211")
                .role(Role.SHOP_OWNER)
                .build();

        shop = Shop.builder()
                .id(UUID.randomUUID())
                .shopName("Test Shop")
                .owner(shopOwner)
                .build();

        orderId = UUID.randomUUID();
        order = Order.builder()
                .id(orderId)
                .customer(customer)
                .shop(shop)
                .totalAmount(new BigDecimal("1000.00"))
                .customerBrokerageRate(new BigDecimal("0.50"))
                .customerBrokerageAmount(new BigDecimal("5.00"))
                .shopBrokerageRate(new BigDecimal("1.00"))
                .shopBrokerageAmount(new BigDecimal("10.00"))
                .status(OrderStatus.AWAITING_BROKERAGE)
                .customerBrokerageStatus(PaymentRecordStatus.PENDING)
                .shopBrokerageStatus(PaymentRecordStatus.PENDING)
                .build();
    }

    @Test
    void testInitiateBrokeragePayment_PendingOrder_ThrowsException() {
        order.setStatus(OrderStatus.PENDING);
        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));

        IllegalStateException ex = assertThrows(IllegalStateException.class,
                () -> paymentService.initiateBrokeragePayment(orderId, customer));

        assertTrue(ex.getMessage().contains("accepted the order"));
    }

    @Test
    void testInitiateBrokeragePayment_CustomerSuccess() {
        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));
        when(paymentRecordRepository.findTopByOrderIdAndAccountTypeOrderByCreatedAtDesc(orderId, Role.CUSTOMER))
                .thenReturn(Optional.empty());

        CashfreeOrderResponse cfResponse = CashfreeOrderResponse.builder()
                .cfOrderId("cf_ord_123")
                .orderId("ord_cust_test")
                .orderStatus("ACTIVE")
                .paymentSessionId("session_abc123")
                .orderAmount(new BigDecimal("5.00"))
                .orderCurrency("INR")
                .build();

        when(cashfreeClient.createOrder(any())).thenReturn(cfResponse);
        when(cashfreeConfig.getEnv()).thenReturn("SANDBOX");
        when(paymentRecordRepository.save(any(PaymentRecord.class))).thenAnswer(i -> i.getArgument(0));

        InitiateBrokeragePaymentResponse response = paymentService.initiateBrokeragePayment(orderId, customer);

        assertNotNull(response);
        assertEquals("session_abc123", response.getPaymentSessionId());
        assertEquals(new BigDecimal("5.00"), response.getBrokerageAmount());
        assertEquals("SANDBOX", response.getEnvironment());
        verify(paymentRecordRepository).save(any(PaymentRecord.class));
    }

    @Test
    void testVerifyBrokeragePayment_CustomerVerified_DetailsRemainLockedUntilShopPays() {
        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));

        PaymentRecord record = PaymentRecord.builder()
                .id(UUID.randomUUID())
                .orderId(orderId)
                .accountType(Role.CUSTOMER)
                .brokerageAmount(new BigDecimal("5.00"))
                .status(PaymentRecordStatus.PENDING)
                .gatewayOrderId("cf_order_cust")
                .build();

        when(paymentRecordRepository.findTopByOrderIdAndAccountTypeOrderByCreatedAtDesc(orderId, Role.CUSTOMER))
                .thenReturn(Optional.of(record));

        CashfreePaymentAttemptResponse attemptResponse = CashfreePaymentAttemptResponse.builder()
                .paymentStatus("SUCCESS")
                .cfPaymentId("cf_pay_999")
                .build();

        when(cashfreeClient.getOrderPayments("cf_order_cust")).thenReturn(List.of(attemptResponse));
        when(orderRepository.save(any(Order.class))).thenAnswer(i -> i.getArgument(0));

        VerifyBrokeragePaymentRequest req = VerifyBrokeragePaymentRequest.builder()
                .orderId(orderId)
                .gatewayOrderId("cf_order_cust")
                .gatewayPaymentId("cf_pay_999")
                .build();

        BrokeragePaymentStatusResponse status = paymentService.verifyBrokeragePayment(req, customer);

        assertNotNull(status);
        assertEquals(PaymentRecordStatus.SUCCESS, status.getCustomerBrokerageStatus());
        assertEquals(PaymentRecordStatus.PENDING, status.getShopBrokerageStatus());
        assertFalse(status.isBothBrokeragePaid());
        assertFalse(status.isDetailsUnlocked());
    }

    @Test
    void testVerifyBrokeragePayment_BothPaid_UnlocksDetailsAndTransitionsToConfirmed() {
        order.setCustomerBrokerageStatus(PaymentRecordStatus.SUCCESS);
        order.setCustomerBrokeragePaidAt(Instant.now());
        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));

        PaymentRecord shopRecord = PaymentRecord.builder()
                .id(UUID.randomUUID())
                .orderId(orderId)
                .accountType(Role.SHOP_OWNER)
                .brokerageAmount(new BigDecimal("10.00"))
                .status(PaymentRecordStatus.PENDING)
                .gatewayOrderId("cf_order_shop")
                .build();

        when(paymentRecordRepository.findTopByOrderIdAndAccountTypeOrderByCreatedAtDesc(orderId, Role.SHOP_OWNER))
                .thenReturn(Optional.of(shopRecord));

        CashfreePaymentAttemptResponse attemptResponse = CashfreePaymentAttemptResponse.builder()
                .paymentStatus("SUCCESS")
                .cfPaymentId("cf_pay_shop_999")
                .build();

        when(cashfreeClient.getOrderPayments("cf_order_shop")).thenReturn(List.of(attemptResponse));
        when(orderRepository.save(any(Order.class))).thenAnswer(i -> i.getArgument(0));

        VerifyBrokeragePaymentRequest req = VerifyBrokeragePaymentRequest.builder()
                .orderId(orderId)
                .gatewayOrderId("cf_order_shop")
                .gatewayPaymentId("cf_pay_shop_999")
                .build();

        BrokeragePaymentStatusResponse status = paymentService.verifyBrokeragePayment(req, shopOwner);

        assertNotNull(status);
        assertEquals(PaymentRecordStatus.SUCCESS, status.getShopBrokerageStatus());
        assertEquals(PaymentRecordStatus.SUCCESS, status.getCustomerBrokerageStatus());
        assertTrue(status.isBothBrokeragePaid());
        assertTrue(status.isDetailsUnlocked());
        assertNotNull(status.getDetailsUnlockedAt());
        assertEquals(OrderStatus.CONFIRMED, order.getStatus());

        verify(notificationService).createNotification(
                eq(shopOwner),
                eq(NotificationType.DETAILS_UNLOCKED),
                anyString(),
                anyString(),
                eq(orderId),
                eq(shop.getId())
        );
    }

    @Test
    void testProcessBrokerageRefundsOnCancellation_IndependentRefundCalculations() {
        // Both customer and shop have paid
        order.setCustomerBrokerageStatus(PaymentRecordStatus.SUCCESS);
        order.setShopBrokerageStatus(PaymentRecordStatus.SUCCESS);

        CashfreeRefundResponse refundSuccess = CashfreeRefundResponse.builder()
                .refundStatus("SUCCESS")
                .build();

        when(cashfreeClient.createRefund(anyString(), any())).thenReturn(refundSuccess);

        paymentService.processBrokerageRefundsOnCancellation(order, "Customer requested cancellation");

        // Customer refund should be 0.20% of 1000 = 2.00
        assertEquals(new BigDecimal("2.00"), order.getCustomerCancellationRefundAmount());
        assertEquals("REFUNDED", order.getCustomerCancellationRefundStatus());

        // Shop refund should be 0.50% of 1000 = 5.00
        assertEquals(new BigDecimal("5.00"), order.getShopCancellationRefundAmount());
        assertEquals("REFUNDED", order.getShopCancellationRefundStatus());
    }

    @Test
    void testProcessBrokerageRefundsOnCancellation_OnlyPaidPartyRefunded() {
        // Only customer paid, shop has not paid
        order.setCustomerBrokerageStatus(PaymentRecordStatus.SUCCESS);
        order.setShopBrokerageStatus(PaymentRecordStatus.PENDING);

        CashfreeRefundResponse refundSuccess = CashfreeRefundResponse.builder()
                .refundStatus("SUCCESS")
                .build();

        when(cashfreeClient.createRefund(anyString(), any())).thenReturn(refundSuccess);

        paymentService.processBrokerageRefundsOnCancellation(order, "Customer cancelled");

        // Customer gets refunded
        assertEquals(new BigDecimal("2.00"), order.getCustomerCancellationRefundAmount());
        assertEquals("REFUNDED", order.getCustomerCancellationRefundStatus());

        // Shop gets NO refund
        assertEquals(BigDecimal.ZERO, order.getShopCancellationRefundAmount());
        assertEquals("NONE", order.getShopCancellationRefundStatus());
    }

    @Test
    void testInitiateBrokeragePayment_PhoneNormalizationAndReturnUrl() {
        customer.setPhone("+919344179922");
        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));
        when(paymentRecordRepository.findTopByOrderIdAndAccountTypeOrderByCreatedAtDesc(orderId, Role.CUSTOMER))
                .thenReturn(Optional.empty());
        when(cashfreeConfig.getFrontendUrl()).thenReturn("http://localhost:5173");
        when(cashfreeConfig.getEnv()).thenReturn("SANDBOX");

        CashfreeOrderResponse cfResponse = CashfreeOrderResponse.builder()
                .cfOrderId("cf_123")
                .orderId("cf_cust_test")
                .paymentSessionId("session_123")
                .orderAmount(new BigDecimal("5.00"))
                .build();

        org.mockito.ArgumentCaptor<com.queueless.backend.payment.cashfree.dto.CashfreeCreateOrderRequest> captor =
                org.mockito.ArgumentCaptor.forClass(com.queueless.backend.payment.cashfree.dto.CashfreeCreateOrderRequest.class);

        when(cashfreeClient.createOrder(captor.capture())).thenReturn(cfResponse);
        when(paymentRecordRepository.save(any(PaymentRecord.class))).thenAnswer(i -> i.getArgument(0));

        InitiateBrokeragePaymentResponse response = paymentService.initiateBrokeragePayment(orderId, customer);

        assertNotNull(response);
        com.queueless.backend.payment.cashfree.dto.CashfreeCreateOrderRequest req = captor.getValue();
        assertEquals("9344179922", req.getCustomerDetails().getCustomerPhone(), "Phone should be normalized to 10 digits");
        assertEquals(new BigDecimal("5.00"), req.getOrderAmount(), "Brokerage amount must be 2-decimal scale");
        assertNotNull(req.getOrderMeta());
        assertTrue(req.getOrderMeta().getReturnUrl().contains("/customer/orders/" + orderId));
    }

    @Test
    void testInitiateBrokeragePayment_ShopOwnerOnePercent() {
        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));
        when(paymentRecordRepository.findTopByOrderIdAndAccountTypeOrderByCreatedAtDesc(orderId, Role.SHOP_OWNER))
                .thenReturn(Optional.empty());
        when(cashfreeConfig.getFrontendUrl()).thenReturn("http://localhost:5173");
        when(cashfreeConfig.getEnv()).thenReturn("SANDBOX");

        CashfreeOrderResponse cfResponse = CashfreeOrderResponse.builder()
                .cfOrderId("cf_shop_123")
                .orderId("cf_shop_test")
                .paymentSessionId("session_shop_123")
                .orderAmount(new BigDecimal("10.00"))
                .build();

        org.mockito.ArgumentCaptor<com.queueless.backend.payment.cashfree.dto.CashfreeCreateOrderRequest> captor =
                org.mockito.ArgumentCaptor.forClass(com.queueless.backend.payment.cashfree.dto.CashfreeCreateOrderRequest.class);

        when(cashfreeClient.createOrder(captor.capture())).thenReturn(cfResponse);
        when(paymentRecordRepository.save(any(PaymentRecord.class))).thenAnswer(i -> i.getArgument(0));

        InitiateBrokeragePaymentResponse response = paymentService.initiateBrokeragePayment(orderId, shopOwner);

        assertNotNull(response);
        assertEquals(new BigDecimal("10.00"), response.getBrokerageAmount(), "Shop brokerage should be 1.0% (10.00)");
        com.queueless.backend.payment.cashfree.dto.CashfreeCreateOrderRequest req = captor.getValue();
        assertTrue(req.getOrderMeta().getReturnUrl().contains("/shop/orders/" + orderId));
    }

    @Test
    void testVerifyBrokeragePayment_WhenAttemptsEmpty_ReturnsPendingWithout400Exception() {
        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));

        PaymentRecord record = PaymentRecord.builder()
                .id(UUID.randomUUID())
                .orderId(orderId)
                .accountType(Role.CUSTOMER)
                .brokerageAmount(new BigDecimal("5.00"))
                .status(PaymentRecordStatus.CREATED)
                .gatewayOrderId("cf_order_cust_pending")
                .paymentSessionId("session_live_real_cf")
                .build();

        when(paymentRecordRepository.findTopByOrderIdAndAccountTypeOrderByCreatedAtDesc(orderId, Role.CUSTOMER))
                .thenReturn(Optional.of(record));
        when(cashfreeClient.getOrderPayments("cf_order_cust_pending")).thenReturn(List.of());
        when(cashfreeConfig.isLive()).thenReturn(true);
        when(paymentRecordRepository.save(any(PaymentRecord.class))).thenAnswer(i -> i.getArgument(0));

        VerifyBrokeragePaymentRequest req = VerifyBrokeragePaymentRequest.builder()
                .orderId(orderId)
                .gatewayOrderId("cf_order_cust_pending")
                .build();

        // Must NOT throw IllegalStateException (which caused HTTP 400); must return status PENDING
        BrokeragePaymentStatusResponse status = paymentService.verifyBrokeragePayment(req, customer);

        assertNotNull(status);
        assertEquals(PaymentRecordStatus.PENDING, status.getCustomerBrokerageStatus());
        assertFalse(status.isBothBrokeragePaid());
        assertFalse(status.isDetailsUnlocked());
        assertEquals(PaymentRecordStatus.PENDING, record.getStatus());
    }

    @Test
    void testInitiateBrokeragePayment_IdempotencyReusesActiveSessionWithin15Minutes() {
        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));

        PaymentRecord existingRecord = PaymentRecord.builder()
                .id(UUID.randomUUID())
                .orderId(orderId)
                .accountType(Role.CUSTOMER)
                .brokerageRate(new BigDecimal("0.50"))
                .brokerageAmount(new BigDecimal("5.00"))
                .status(PaymentRecordStatus.CREATED)
                .gatewayOrderId("cf_existing_123")
                .paymentSessionId("session_existing_123")
                .createdAt(Instant.now().minusSeconds(120))
                .build();

        when(paymentRecordRepository.findTopByOrderIdAndAccountTypeOrderByCreatedAtDesc(orderId, Role.CUSTOMER))
                .thenReturn(Optional.of(existingRecord));
        when(cashfreeConfig.getEnv()).thenReturn("SANDBOX");

        InitiateBrokeragePaymentResponse response = paymentService.initiateBrokeragePayment(orderId, customer);

        assertNotNull(response);
        assertEquals("session_existing_123", response.getPaymentSessionId());
        assertEquals("cf_existing_123", response.getGatewayOrderId());
        verify(cashfreeClient, never()).createOrder(any());
    }
}
