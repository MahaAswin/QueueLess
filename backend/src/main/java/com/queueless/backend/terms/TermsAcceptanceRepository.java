package com.queueless.backend.terms;

import com.queueless.backend.user.Role;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface TermsAcceptanceRepository extends JpaRepository<TermsAcceptance, UUID> {

    Optional<TermsAcceptance> findTopByUserIdAndTargetRoleOrderByAcceptedAtDesc(UUID userId, Role targetRole);

    List<TermsAcceptance> findByUserIdOrderByAcceptedAtDesc(UUID userId);

    long countByTermsId(UUID termsId);

    boolean existsByUserIdAndTermsId(UUID userId, UUID termsId);

    org.springframework.data.domain.Page<TermsAcceptance> findByTermsIdOrderByAcceptedAtDesc(
            UUID termsId, org.springframework.data.domain.Pageable pageable);
}
