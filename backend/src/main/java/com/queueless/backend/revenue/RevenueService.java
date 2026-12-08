package com.queueless.backend.revenue;

import com.queueless.backend.order.Order;
import com.queueless.backend.order.OrderRepository;
import com.queueless.backend.payment.PaymentRecordStatus;
import com.queueless.backend.revenue.dto.FinancialTransactionResponse;
import com.queueless.backend.revenue.dto.RevenueAnalyticsResponse;
import com.queueless.backend.revenue.dto.RevenueSummaryResponse;
import com.queueless.backend.shop.Shop;
import com.queueless.backend.shop.ShopRepository;
import com.queueless.backend.suspension.PaymentStatus;
import com.queueless.backend.user.User;
import com.queueless.backend.user.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class RevenueService {

    private final FinancialTransactionRepository financialTransactionRepository;
    private final UserRepository userRepository;
    private final ShopRepository shopRepository;
    private final OrderRepository orderRepository;

    @EventListener(ApplicationReadyEvent.class)
    public void onApplicationReady() {
        try {
            syncMissingOrderBrokerageTransactions();
        } catch (Exception e) {
            log.warn("Initial sync of order brokerage transactions encountered an error: {}", e.getMessage());
        }
    }

    @Transactional
    public void syncMissingOrderBrokerageTransactions() {
        List<Order> orders = orderRepository.findAll();
        for (Order order : orders) {
            if (order.getCustomerBrokerageStatus() == PaymentRecordStatus.SUCCESS
                    && order.getCustomer() != null && order.getShop() != null) {
                boolean hasCustTxn = financialTransactionRepository.findByOrderId(order.getId()).stream()
                        .anyMatch(t -> t.getCustomerBrokerageAmount() != null
                                && t.getCustomerBrokerageAmount().compareTo(BigDecimal.ZERO) > 0);
                if (!hasCustTxn) {
                    BigDecimal custAmt = (order.getCustomerBrokerageAmount() != null && order.getCustomerBrokerageAmount().compareTo(BigDecimal.ZERO) > 0)
                            ? order.getCustomerBrokerageAmount()
                            : (order.getTotalAmount() != null
                                    ? order.getTotalAmount().multiply(new BigDecimal("0.50")).divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP)
                                    : BigDecimal.ZERO);
                    financialTransactionRepository.save(FinancialTransaction.builder()
                            .transactionType(FinancialTransactionType.ORDER_BROKERAGE)
                            .orderId(order.getId())
                            .customerId(order.getCustomer().getId())
                            .shopId(order.getShop().getId())
                            .grossAmount(order.getTotalAmount() != null ? order.getTotalAmount() : BigDecimal.ZERO)
                            .customerBrokerageRate(order.getCustomerBrokerageRate() != null ? order.getCustomerBrokerageRate() : new BigDecimal("0.50"))
                            .customerBrokerageAmount(custAmt)
                            .shopBrokerageRate(order.getShopBrokerageRate() != null ? order.getShopBrokerageRate() : new BigDecimal("1.00"))
                            .shopBrokerageAmount(BigDecimal.ZERO)
                            .totalBrokerageAmount(custAmt)
                            .paymentReference(order.getCustomerBrokeragePaymentId() != null ? order.getCustomerBrokeragePaymentId() : "SYNC_CUST_" + order.getId().toString().substring(0, 8))
                            .paymentStatus(PaymentStatus.PAID)
                            .createdAt(order.getCustomerBrokeragePaidAt() != null ? order.getCustomerBrokeragePaidAt() : (order.getCreatedAt() != null ? order.getCreatedAt() : Instant.now()))
                            .build());
                    log.info("Synchronized missing customer brokerage transaction for order {}", order.getId());
                }
            }

            if (order.getShopBrokerageStatus() == PaymentRecordStatus.SUCCESS
                    && order.getCustomer() != null && order.getShop() != null) {
                boolean hasShopTxn = financialTransactionRepository.findByOrderId(order.getId()).stream()
                        .anyMatch(t -> t.getShopBrokerageAmount() != null
                                && t.getShopBrokerageAmount().compareTo(BigDecimal.ZERO) > 0);
                if (!hasShopTxn) {
                    BigDecimal shopAmt = (order.getShopBrokerageAmount() != null && order.getShopBrokerageAmount().compareTo(BigDecimal.ZERO) > 0)
                            ? order.getShopBrokerageAmount()
                            : (order.getTotalAmount() != null
                                    ? order.getTotalAmount().multiply(new BigDecimal("1.00")).divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP)
                                    : BigDecimal.ZERO);
                    financialTransactionRepository.save(FinancialTransaction.builder()
                            .transactionType(FinancialTransactionType.ORDER_BROKERAGE)
                            .orderId(order.getId())
                            .customerId(order.getCustomer().getId())
                            .shopId(order.getShop().getId())
                            .grossAmount(order.getTotalAmount() != null ? order.getTotalAmount() : BigDecimal.ZERO)
                            .customerBrokerageRate(order.getCustomerBrokerageRate() != null ? order.getCustomerBrokerageRate() : new BigDecimal("0.50"))
                            .customerBrokerageAmount(BigDecimal.ZERO)
                            .shopBrokerageRate(order.getShopBrokerageRate() != null ? order.getShopBrokerageRate() : new BigDecimal("1.00"))
                            .shopBrokerageAmount(shopAmt)
                            .totalBrokerageAmount(shopAmt)
                            .paymentReference(order.getShopBrokeragePaymentId() != null ? order.getShopBrokeragePaymentId() : "SYNC_SHOP_" + order.getId().toString().substring(0, 8))
                            .paymentStatus(PaymentStatus.PAID)
                            .createdAt(order.getShopBrokeragePaidAt() != null ? order.getShopBrokeragePaidAt() : (order.getCreatedAt() != null ? order.getCreatedAt() : Instant.now()))
                            .build());
                    log.info("Synchronized missing shop brokerage transaction for order {}", order.getId());
                }
            }
        }
    }

    @Transactional(readOnly = true)
    public RevenueSummaryResponse getRevenueSummary(Instant start, Instant end) {
        Instant effectiveStart = start != null ? start : Instant.EPOCH;
        Instant effectiveEnd = end != null ? end : Instant.now().plus(1, java.time.temporal.ChronoUnit.DAYS);

        BigDecimal custBrokerage = Optional.ofNullable(financialTransactionRepository.sumCustomerBrokerageBetween(effectiveStart, effectiveEnd))
                .orElse(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        BigDecimal shopBrokerage = Optional.ofNullable(financialTransactionRepository.sumShopBrokerageBetween(effectiveStart, effectiveEnd))
                .orElse(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        BigDecimal recoveryCollections = Optional.ofNullable(financialTransactionRepository.sumRecoveryCollectionsBetween(effectiveStart, effectiveEnd))
                .orElse(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        BigDecimal refunds = Optional.ofNullable(financialTransactionRepository.sumRefundsBetween(effectiveStart, effectiveEnd))
                .orElse(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        BigDecimal totalBrokerage = custBrokerage.add(shopBrokerage).setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalRevenue = totalBrokerage.add(recoveryCollections).setScale(2, RoundingMode.HALF_UP);
        BigDecimal netRevenue = totalRevenue.subtract(refunds).setScale(2, RoundingMode.HALF_UP);

        long count = financialTransactionRepository.count();

        return RevenueSummaryResponse.builder()
                .totalRevenue(totalRevenue)
                .totalBrokerage(totalBrokerage)
                .customerBrokerageRevenue(custBrokerage)
                .shopBrokerageRevenue(shopBrokerage)
                .totalRecoveryFeeCollections(recoveryCollections)
                .totalRefunds(refunds)
                .netRevenue(netRevenue)
                .totalTransactions(count)
                .periodStart(start)
                .periodEnd(end)
                .build();
    }

    @Transactional(readOnly = true)
    public RevenueAnalyticsResponse getRevenueAnalytics(Instant start, Instant end) {
        RevenueSummaryResponse summary = getRevenueSummary(start, end);
        BigDecimal totalRev = summary.getTotalRevenue();

        BigDecimal custShare = BigDecimal.ZERO;
        BigDecimal shopShare = BigDecimal.ZERO;
        BigDecimal recoveryShare = BigDecimal.ZERO;

        if (totalRev.compareTo(BigDecimal.ZERO) > 0) {
            custShare = summary.getCustomerBrokerageRevenue()
                    .multiply(BigDecimal.valueOf(100))
                    .divide(totalRev, 2, RoundingMode.HALF_UP);
            shopShare = summary.getShopBrokerageRevenue()
                    .multiply(BigDecimal.valueOf(100))
                    .divide(totalRev, 2, RoundingMode.HALF_UP);
            recoveryShare = summary.getTotalRecoveryFeeCollections()
                    .multiply(BigDecimal.valueOf(100))
                    .divide(totalRev, 2, RoundingMode.HALF_UP);
        }

        // Timeline generation from transactions
        List<FinancialTransaction> txns = financialTransactionRepository.findAll().stream()
                .filter(t -> (start == null || !t.getCreatedAt().isBefore(start)) &&
                             (end == null || !t.getCreatedAt().isAfter(end)))
                .toList();

        DateTimeFormatter dtf = DateTimeFormatter.ofPattern("yyyy-MM-dd").withZone(ZoneId.of("Asia/Kolkata"));
        Map<String, List<FinancialTransaction>> byDate = txns.stream()
                .collect(Collectors.groupingBy(t -> dtf.format(t.getCreatedAt()), TreeMap::new, Collectors.toList()));

        List<RevenueAnalyticsResponse.DailyRevenuePoint> timeline = byDate.entrySet().stream().map(entry -> {
            String date = entry.getKey();
            List<FinancialTransaction> dayTxns = entry.getValue();

            BigDecimal dayCust = dayTxns.stream()
                    .map(FinancialTransaction::getCustomerBrokerageAmount)
                    .filter(Objects::nonNull)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            BigDecimal dayShop = dayTxns.stream()
                    .map(FinancialTransaction::getShopBrokerageAmount)
                    .filter(Objects::nonNull)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            BigDecimal dayRec = dayTxns.stream()
                    .map(FinancialTransaction::getRecoveryAmount)
                    .filter(Objects::nonNull)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            BigDecimal dayTotal = dayCust.add(dayShop).add(dayRec);

            return RevenueAnalyticsResponse.DailyRevenuePoint.builder()
                    .date(date)
                    .customerBrokerage(dayCust)
                    .shopBrokerage(dayShop)
                    .recoveryFees(dayRec)
                    .totalRevenue(dayTotal)
                    .transactionCount(dayTxns.size())
                    .build();
        }).collect(Collectors.toList());

        return RevenueAnalyticsResponse.builder()
                .customerBrokerageSharePercentage(custShare)
                .shopBrokerageSharePercentage(shopShare)
                .recoveryFeeSharePercentage(recoveryShare)
                .timeline(timeline)
                .build();
    }

    @Transactional(readOnly = true)
    public Page<FinancialTransactionResponse> getTransactions(
            FinancialTransactionType type,
            PaymentStatus status,
            UUID customerId,
            UUID shopId,
            Instant start,
            Instant end,
            Pageable pageable) {

        Instant effectiveStart = start != null ? start : Instant.EPOCH;
        Instant effectiveEnd = end != null ? end : Instant.now().plus(1, java.time.temporal.ChronoUnit.DAYS);

        Page<FinancialTransaction> page = financialTransactionRepository.findFiltered(
                type, status, customerId, shopId, effectiveStart, effectiveEnd, pageable);

        Set<UUID> userIds = page.getContent().stream()
                .map(FinancialTransaction::getCustomerId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Set<UUID> shopIds = page.getContent().stream()
                .map(FinancialTransaction::getShopId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<UUID, User> userMap = userRepository.findAllById(userIds).stream()
                .collect(Collectors.toMap(User::getId, u -> u));

        Map<UUID, Shop> shopMap = shopRepository.findAllById(shopIds).stream()
                .collect(Collectors.toMap(Shop::getId, s -> s));

        return page.map(txn -> {
            User cust = txn.getCustomerId() != null ? userMap.get(txn.getCustomerId()) : null;
            Shop shop = txn.getShopId() != null ? shopMap.get(txn.getShopId()) : null;

            return FinancialTransactionResponse.builder()
                    .id(txn.getId())
                    .transactionType(txn.getTransactionType())
                    .orderId(txn.getOrderId())
                    .suspensionRecordId(txn.getSuspensionRecordId())
                    .customerId(txn.getCustomerId())
                    .customerName(cust != null ? cust.getFullName() : null)
                    .customerEmail(cust != null ? cust.getEmail() : null)
                    .shopId(txn.getShopId())
                    .shopName(shop != null ? shop.getShopName() : null)
                    .grossAmount(txn.getGrossAmount())
                    .customerBrokerageRate(txn.getCustomerBrokerageRate())
                    .customerBrokerageAmount(txn.getCustomerBrokerageAmount())
                    .shopBrokerageRate(txn.getShopBrokerageRate())
                    .shopBrokerageAmount(txn.getShopBrokerageAmount())
                    .totalBrokerageAmount(txn.getTotalBrokerageAmount())
                    .recoveryAmount(txn.getRecoveryAmount())
                    .paymentReference(txn.getPaymentReference())
                    .paymentStatus(txn.getPaymentStatus())
                    .createdAt(txn.getCreatedAt())
                    .build();
        });
    }
}
