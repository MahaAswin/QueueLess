package com.queueless.backend.audit;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface AdminAuditLogRepository extends JpaRepository<AdminAuditLog, UUID> {

    @Query("""
        SELECT a FROM AdminAuditLog a
        WHERE (:actionType IS NULL OR a.actionType = :actionType)
          AND (:entityType IS NULL OR a.entityType = :entityType)
          AND (:search IS NULL OR
               LOWER(a.adminEmail) LIKE LOWER(CONCAT('%', :search, '%')) OR
               LOWER(a.entityId) LIKE LOWER(CONCAT('%', :search, '%')) OR
               LOWER(a.reason) LIKE LOWER(CONCAT('%', :search, '%')))
        ORDER BY a.createdAt DESC
    """)
    Page<AdminAuditLog> findFiltered(
            @Param("actionType") AuditAction actionType,
            @Param("entityType") String entityType,
            @Param("search") String search,
            Pageable pageable
    );
}
