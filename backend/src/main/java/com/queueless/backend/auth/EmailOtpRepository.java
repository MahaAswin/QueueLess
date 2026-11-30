package com.queueless.backend.auth;

import com.queueless.backend.auth.dto.EmailOtpPurpose;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface EmailOtpRepository extends JpaRepository<EmailOtp, UUID> {

    Optional<EmailOtp> findTopByEmailIgnoreCaseAndPurposeAndUsedFalseOrderByCreatedAtDesc(
            String email,
            EmailOtpPurpose purpose
    );

    List<EmailOtp> findByEmailIgnoreCaseAndPurposeAndUsedFalse(
            String email,
            EmailOtpPurpose purpose
    );

    @Modifying
    @Query("UPDATE EmailOtp o SET o.used = true WHERE LOWER(o.email) = LOWER(:email) AND o.purpose = :purpose AND o.used = false")
    void invalidatePreviousOtps(
            @Param("email") String email,
            @Param("purpose") EmailOtpPurpose purpose
    );
}
