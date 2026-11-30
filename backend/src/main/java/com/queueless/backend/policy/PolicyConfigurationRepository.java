package com.queueless.backend.policy;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface PolicyConfigurationRepository extends JpaRepository<PolicyConfiguration, UUID> {

    Optional<PolicyConfiguration> findTopByPolicyTypeAndStatusOrderByEffectiveAtDesc(
            PolicyType policyType, PolicyStatus status);

    Optional<PolicyConfiguration> findTopByPolicyTypeOrderByVersionNumberDesc(PolicyType policyType);

    List<PolicyConfiguration> findByStatusAndEffectiveAtLessThanEqualOrderByEffectiveAtAsc(
            PolicyStatus status, Instant threshold);

    List<PolicyConfiguration> findByStatusOrderByEffectiveAtAsc(PolicyStatus status);

    List<PolicyConfiguration> findByPolicyTypeOrderByVersionNumberDesc(PolicyType policyType);

    @Query("""
        SELECT p FROM PolicyConfiguration p
        WHERE (:policyType IS NULL OR p.policyType = :policyType)
          AND (:status IS NULL OR p.status = :status)
        ORDER BY p.createdAt DESC
    """)
    Page<PolicyConfiguration> findFiltered(
            @Param("policyType") PolicyType policyType,
            @Param("status") PolicyStatus status,
            Pageable pageable
    );
}
