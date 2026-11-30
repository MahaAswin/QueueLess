package com.queueless.backend.revenue;

import com.queueless.backend.order.Order;
import com.queueless.backend.policy.PolicyConfiguration;
import com.queueless.backend.policy.PolicyConfigurationRepository;
import com.queueless.backend.policy.PolicyStatus;
import com.queueless.backend.policy.PolicyType;
import com.queueless.backend.suspension.PaymentStatus;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Slf4j
public class BrokerageService {

    public static final BigDecimal DEFAULT_CUSTOMER_BROKERAGE_RATE = new BigDecimal("0.50");
    public static final BigDecimal DEFAULT_SHOP_BROKERAGE_RATE = new BigDecimal("1.00");
    public static final BigDecimal DEFAULT_CUSTOMER_CANCELLATION_REFUND_RATE = new BigDecimal("0.20");
    public static final BigDecimal DEFAULT_SHOP_CANCELLATION_REFUND_RATE = new BigDecimal("0.50");

    private final PolicyConfigurationRepository policyConfigurationRepository;
    private final FinancialTransactionRepository financialTransactionRepository;

    /**
     * Resolves the active customer brokerage percentage rate.
     */
    public BigDecimal getActiveCustomerBrokerageRate() {
        return policyConfigurationRepository
                .findTopByPolicyTypeAndStatusOrderByEffectiveAtDesc(
                        PolicyType.CUSTOMER_BROKERAGE, PolicyStatus.ACTIVE)
                .map(PolicyConfiguration::getNewValue)
                .orElse(DEFAULT_CUSTOMER_BROKERAGE_RATE);
    }

    /**
     * Resolves the active shop brokerage percentage rate.
     */
    public BigDecimal getActiveShopBrokerageRate() {
        return policyConfigurationRepository
                .findTopByPolicyTypeAndStatusOrderByEffectiveAtDesc(
                        PolicyType.SHOP_BROKERAGE, PolicyStatus.ACTIVE)
                .map(PolicyConfiguration::getNewValue)
                .orElse(DEFAULT_SHOP_BROKERAGE_RATE);
    }

    /**
     * Resolves the active customer cancellation refund percentage rate.
     */
    public BigDecimal getActiveCustomerCancellationRefundRate() {
        return policyConfigurationRepository
                .findTopByPolicyTypeAndStatusOrderByEffectiveAtDesc(
                        PolicyType.CUSTOMER_CANCELLATION_REFUND_RATE, PolicyStatus.ACTIVE)
                .map(PolicyConfiguration::getNewValue)
                .orElse(DEFAULT_CUSTOMER_CANCELLATION_REFUND_RATE);
    }

    /**
     * Resolves the active shop cancellation refund percentage rate.
     */
    public BigDecimal getActiveShopCancellationRefundRate() {
        return policyConfigurationRepository
                .findTopByPolicyTypeAndStatusOrderByEffectiveAtDesc(
                        PolicyType.SHOP_CANCELLATION_REFUND_RATE, PolicyStatus.ACTIVE)
                .map(PolicyConfiguration::getNewValue)
                .orElse(DEFAULT_SHOP_CANCELLATION_REFUND_RATE);
    }

    /**
     * Calculates customer brokerage fee on eligible order subtotal.
     * Formula: subtotal * (rate / 100), rounded HALF_UP to 2 decimal places.
     */
    public BigDecimal calculateCustomerBrokerage(BigDecimal subtotal, BigDecimal rate) {
        if (subtotal == null || subtotal.compareTo(BigDecimal.ZERO) <= 0 || rate == null) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        return subtotal.multiply(rate)
                .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
    }

    /**
     * Calculates shop brokerage fee on eligible order subtotal.
     * Formula: subtotal * (rate / 100), rounded HALF_UP to 2 decimal places.
     */
    public BigDecimal calculateShopBrokerage(BigDecimal subtotal, BigDecimal rate) {
        if (subtotal == null || subtotal.compareTo(BigDecimal.ZERO) <= 0 || rate == null) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        return subtotal.multiply(rate)
                .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
    }

    /**
     * Applies brokerage calculation and snapshot to order and persists financial transaction ledger entry.
     */
    @Transactional
    public void applyAndRecordOrderBrokerage(Order order) {
        BigDecimal subtotal = order.getTotalAmount();
        BigDecimal custRate = getActiveCustomerBrokerageRate();
        BigDecimal shopRate = getActiveShopBrokerageRate();

        BigDecimal custAmount = calculateCustomerBrokerage(subtotal, custRate);
        BigDecimal shopAmount = calculateShopBrokerage(subtotal, shopRate);
        BigDecimal netShopEarnings = subtotal.subtract(shopAmount).setScale(2, RoundingMode.HALF_UP);

        order.setCustomerBrokerageRate(custRate);
        order.setCustomerBrokerageAmount(custAmount);
        order.setShopBrokerageRate(shopRate);
        order.setShopBrokerageAmount(shopAmount);
        order.setNetShopEarnings(netShopEarnings);

        FinancialTransaction txn = FinancialTransaction.builder()
                .transactionType(FinancialTransactionType.ORDER_BROKERAGE)
                .orderId(order.getId())
                .customerId(order.getCustomer() != null ? order.getCustomer().getId() : null)
                .shopId(order.getShop() != null ? order.getShop().getId() : null)
                .grossAmount(subtotal)
                .customerBrokerageRate(custRate)
                .customerBrokerageAmount(custAmount)
                .shopBrokerageRate(shopRate)
                .shopBrokerageAmount(shopAmount)
                .totalBrokerageAmount(custAmount.add(shopAmount))
                .recoveryAmount(BigDecimal.ZERO)
                .paymentStatus(PaymentStatus.PAID)
                .build();

        financialTransactionRepository.save(txn);
        log.info("Recorded order brokerage: orderId={}, custFee={}, shopFee={}, netShop={}",
                order.getId(), custAmount, shopAmount, netShopEarnings);
    }
}
