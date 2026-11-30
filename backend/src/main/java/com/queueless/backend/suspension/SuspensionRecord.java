package com.queueless.backend.suspension;

import com.queueless.backend.user.Role;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
    name = "suspension_records",
    indexes = {
        @Index(name = "idx_susp_account", columnList = "account_id"),
        @Index(name = "idx_susp_account_type", columnList = "account_type"),
        @Index(name = "idx_susp_payment_status", columnList = "payment_status"),
        @Index(name = "idx_susp_reactivation_status", columnList = "reactivation_status"),
        @Index(name = "idx_susp_created_at", columnList = "created_at")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SuspensionRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "account_id", nullable = false)
    private UUID accountId;

    @Enumerated(EnumType.STRING)
    @Column(name = "account_type", nullable = false)
    private Role accountType;

    @Column(name = "account_name")
    private String accountName;

    @Column(name = "account_email")
    private String accountEmail;

    @Column(name = "suspension_reason", nullable = false, columnDefinition = "TEXT")
    private String suspensionReason;

    @Column(name = "suspension_count", nullable = false)
    private int suspensionCount;

    @Column(name = "base_recovery_fee", nullable = false, precision = 10, scale = 2)
    private BigDecimal baseRecoveryFee;

    @Column(name = "calculated_recovery_amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal calculatedRecoveryAmount;

    @Column(name = "suspended_by_admin_id")
    private UUID suspendedByAdminId;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", nullable = false)
    @Builder.Default
    private PaymentStatus paymentStatus = PaymentStatus.UNPAID;

    @Enumerated(EnumType.STRING)
    @Column(name = "reactivation_status", nullable = false)
    @Builder.Default
    private ReactivationStatus reactivationStatus = ReactivationStatus.SUSPENDED;

    @Column(name = "payment_reference")
    private String paymentReference;

    @Column(name = "payment_verified_at")
    private Instant paymentVerifiedAt;

    @Column(name = "reactivated_at")
    private Instant reactivatedAt;

    @Column(name = "reactivated_by_admin_id")
    private UUID reactivatedByAdminId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
        if (this.paymentStatus == null) {
            this.paymentStatus = PaymentStatus.UNPAID;
        }
        if (this.reactivationStatus == null) {
            this.reactivationStatus = ReactivationStatus.SUSPENDED;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public BigDecimal getFinalRecoveryFee() {
        return this.calculatedRecoveryAmount;
    }

    public void setFinalRecoveryFee(BigDecimal fee) {
        this.calculatedRecoveryAmount = fee;
    }

    public boolean isPermanentlyBanned() {
        return this.reactivationStatus == ReactivationStatus.PERMANENTLY_BANNED || this.suspensionCount >= 4;
    }

    public void setPaidAt(Instant paidAt) {
        this.paymentVerifiedAt = paidAt;
    }

    public Instant getPaidAt() {
        return this.paymentVerifiedAt;
    }
}
