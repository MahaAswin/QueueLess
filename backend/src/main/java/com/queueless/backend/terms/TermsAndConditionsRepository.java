package com.queueless.backend.terms;

import com.queueless.backend.user.Role;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface TermsAndConditionsRepository extends JpaRepository<TermsAndConditions, UUID> {

    Optional<TermsAndConditions> findTopByTargetRoleAndStatusOrderByVersionNumberDesc(Role targetRole, TermsStatus status);

    Optional<TermsAndConditions> findTopByTargetRoleOrderByVersionNumberDesc(Role targetRole);

    List<TermsAndConditions> findByTargetRoleOrderByVersionNumberDesc(Role targetRole);

    Page<TermsAndConditions> findByTargetRoleOrderByVersionNumberDesc(Role targetRole, Pageable pageable);
}
