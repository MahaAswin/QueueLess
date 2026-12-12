package com.queueless.backend.user;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private String fullName;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false, unique = true)
    private String phone;

    @JsonIgnore
    @Column(nullable = false)
    private String password;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private AccountStatus accountStatus;

    @Builder.Default
    @Column(nullable = false, columnDefinition = "integer default 0")
    private int validComplaintCount = 0;

    @Builder.Default
    @Column(name = "suspension_count", nullable = false, columnDefinition = "integer default 0")
    private int suspensionCount = 0;

    @Column(name = "terms_accepted_version")
    private String termsAcceptedVersion;

    @Column(name = "terms_accepted_at")
    private Instant termsAcceptedAt;

    @Builder.Default
    @Column(nullable = false, columnDefinition = "boolean default false")
    private boolean emailVerified = false;

    @Column(name = "email_verified_at")
    private Instant emailVerifiedAt;

    @Column(name = "google_sub", unique = true)
    private String googleSub;

    @Enumerated(EnumType.STRING)
    @Column(name = "auth_provider")
    @Builder.Default
    private AuthProvider authProvider = AuthProvider.LOCAL;

    public static final long EMAIL_VERIFICATION_VALIDITY_DAYS = 30L;

    /**
     * Evaluates whether the user's email verification is currently valid.
     * Verification is valid only while email is verified, has a recorded verification timestamp,
     * and the elapsed time since verification is strictly less than 30 days.
     *
     * @param now The instant to evaluate against (enables precise boundary testing)
     * @return true if verified and within 30 days; false otherwise.
     */
    public boolean isEmailVerificationValid(Instant now) {
        if (!emailVerified || emailVerifiedAt == null) {
            return false;
        }
        Instant cutoff = now.minus(EMAIL_VERIFICATION_VALIDITY_DAYS, ChronoUnit.DAYS);
        return emailVerifiedAt.isAfter(cutoff);
    }

    /**
     * Default convenience check against the current system instant.
     */
    public boolean isEmailVerificationValid() {
        return isEmailVerificationValid(Instant.now());
    }


    @Column(nullable = false, updatable = false)
    private Instant createdAt;


    @Column(nullable = false)
    private Instant updatedAt;

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
        if (this.accountStatus == null) {
            this.accountStatus = AccountStatus.ACTIVE;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }
}
