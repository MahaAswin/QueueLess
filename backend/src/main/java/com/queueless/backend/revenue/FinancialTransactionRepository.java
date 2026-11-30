package com.queueless.backend.revenue;

import com.queueless.backend.suspension.PaymentStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Repository
public interface FinancialTransactionRepository extends JpaRepository<FinancialTransaction, UUID> {

    List<FinancialTransaction> findByOrderId(UUID orderId);

    List<FinancialTransaction> findBySuspensionRecordId(UUID suspensionRecordId);

    @Query("""
        SELECT COALESCE(SUM(f.customerBrokerageAmount), 0)
        FROM FinancialTransaction f
        WHERE f.paymentStatus = 'PAID'
          AND (:start IS NULL OR f.createdAt >= :start)
          AND (:end IS NULL OR f.createdAt <= :end)
    """)
    BigDecimal sumCustomerBrokerageBetween(@Param("start") Instant start, @Param("end") Instant end);

    @Query("""
        SELECT COALESCE(SUM(f.shopBrokerageAmount), 0)
        FROM FinancialTransaction f
        WHERE f.paymentStatus = 'PAID'
          AND (:start IS NULL OR f.createdAt >= :start)
          AND (:end IS NULL OR f.createdAt <= :end)
    """)
    BigDecimal sumShopBrokerageBetween(@Param("start") Instant start, @Param("end") Instant end);

    @Query("""
        SELECT COALESCE(SUM(f.recoveryAmount), 0)
        FROM FinancialTransaction f
        WHERE f.transactionType = 'SUSPENSION_RECOVERY'
          AND f.paymentStatus = 'PAID'
          AND (:start IS NULL OR f.createdAt >= :start)
          AND (:end IS NULL OR f.createdAt <= :end)
    """)
    BigDecimal sumRecoveryCollectionsBetween(@Param("start") Instant start, @Param("end") Instant end);

    @Query("""
        SELECT COALESCE(SUM(f.grossAmount), 0)
        FROM FinancialTransaction f
        WHERE f.transactionType = 'REFUND'
          AND (:start IS NULL OR f.createdAt >= :start)
          AND (:end IS NULL OR f.createdAt <= :end)
    """)
    BigDecimal sumRefundsBetween(@Param("start") Instant start, @Param("end") Instant end);

    @Query("""
        SELECT f FROM FinancialTransaction f
        WHERE (:type IS NULL OR f.transactionType = :type)
          AND (:status IS NULL OR f.paymentStatus = :status)
          AND (:customerId IS NULL OR f.customerId = :customerId)
          AND (:shopId IS NULL OR f.shopId = :shopId)
          AND (:start IS NULL OR f.createdAt >= :start)
          AND (:end IS NULL OR f.createdAt <= :end)
        ORDER BY f.createdAt DESC
    """)
    Page<FinancialTransaction> findFiltered(
            @Param("type") FinancialTransactionType type,
            @Param("status") PaymentStatus status,
            @Param("customerId") UUID customerId,
            @Param("shopId") UUID shopId,
            @Param("start") Instant start,
            @Param("end") Instant end,
            Pageable pageable
    );
}
