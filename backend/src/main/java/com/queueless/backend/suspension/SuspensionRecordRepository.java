package com.queueless.backend.suspension;

import com.queueless.backend.user.Role;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface SuspensionRecordRepository extends JpaRepository<SuspensionRecord, UUID> {

    List<SuspensionRecord> findByAccountIdOrderByCreatedAtDesc(UUID accountId);

    Optional<SuspensionRecord> findTopByAccountIdOrderByCreatedAtDesc(UUID accountId);

    Optional<SuspensionRecord> findByPaymentReference(String paymentReference);

    long countByAccountId(UUID accountId);

    @Query("""
        SELECT s FROM SuspensionRecord s
        WHERE (:accountType IS NULL OR s.accountType = :accountType)
          AND (:paymentStatus IS NULL OR s.paymentStatus = :paymentStatus)
          AND (:reactivationStatus IS NULL OR s.reactivationStatus = :reactivationStatus)
          AND (:search IS NULL OR
               LOWER(s.accountName) LIKE LOWER(CONCAT('%', :search, '%')) OR
               LOWER(s.accountEmail) LIKE LOWER(CONCAT('%', :search, '%')) OR
               LOWER(s.suspensionReason) LIKE LOWER(CONCAT('%', :search, '%')) OR
               LOWER(s.paymentReference) LIKE LOWER(CONCAT('%', :search, '%')))
        ORDER BY s.createdAt DESC
    """)
    Page<SuspensionRecord> findFiltered(
            @Param("accountType") Role accountType,
            @Param("paymentStatus") PaymentStatus paymentStatus,
            @Param("reactivationStatus") ReactivationStatus reactivationStatus,
            @Param("search") String search,
            Pageable pageable
    );
}
