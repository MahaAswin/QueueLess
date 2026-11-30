package com.queueless.backend.payment;

import com.queueless.backend.user.Role;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface PaymentRecordRepository extends JpaRepository<PaymentRecord, UUID> {

    List<PaymentRecord> findByOrderId(UUID orderId);

    Optional<PaymentRecord> findTopByOrderIdAndAccountTypeOrderByCreatedAtDesc(UUID orderId, Role accountType);

    Optional<PaymentRecord> findByGatewayOrderId(String gatewayOrderId);

    Page<PaymentRecord> findByAccountType(Role accountType, Pageable pageable);

    Page<PaymentRecord> findByStatus(PaymentRecordStatus status, Pageable pageable);

    @Query("SELECT p FROM PaymentRecord p WHERE " +
           "(:accountType IS NULL OR p.accountType = :accountType) AND " +
           "(:status IS NULL OR p.status = :status) " +
           "ORDER BY p.createdAt DESC")
    Page<PaymentRecord> findFiltered(
            @Param("accountType") Role accountType,
            @Param("status") PaymentRecordStatus status,
            Pageable pageable
    );

    @Query("SELECT SUM(p.brokerageAmount) FROM PaymentRecord p WHERE p.status = 'SUCCESS'")
    BigDecimal sumTotalCollectedBrokerage();

    @Query("SELECT SUM(p.brokerageAmount) FROM PaymentRecord p WHERE p.accountType = 'CUSTOMER' AND p.status = 'SUCCESS'")
    BigDecimal sumCustomerCollectedBrokerage();

    @Query("SELECT SUM(p.brokerageAmount) FROM PaymentRecord p WHERE p.accountType = 'SHOP_OWNER' AND p.status = 'SUCCESS'")
    BigDecimal sumShopCollectedBrokerage();

    @Query("SELECT SUM(p.refundAmount) FROM PaymentRecord p WHERE p.status = 'REFUNDED' OR p.status = 'PARTIALLY_REFUNDED'")
    BigDecimal sumTotalRefundedBrokerage();

    long countByStatus(PaymentRecordStatus status);
}
