package com.queueless.backend.policy;

import com.queueless.backend.audit.AdminAuditLog;
import com.queueless.backend.audit.AdminAuditLogRepository;
import com.queueless.backend.audit.AuditAction;
import com.queueless.backend.notification.NotificationService;
import com.queueless.backend.notification.NotificationType;
import com.queueless.backend.policy.dto.CancelPolicyRequest;
import com.queueless.backend.policy.dto.CurrentPoliciesResponse;
import com.queueless.backend.policy.dto.PolicyResponse;
import com.queueless.backend.policy.dto.SchedulePolicyRequest;
import com.queueless.backend.user.Role;
import com.queueless.backend.user.User;
import com.queueless.backend.user.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class PolicyService {

    public static final BigDecimal DEFAULT_CUSTOMER_BROKERAGE = new BigDecimal("0.50");
    public static final BigDecimal DEFAULT_SHOP_BROKERAGE = new BigDecimal("1.00");
    public static final BigDecimal DEFAULT_CUSTOMER_SUSPENSION_FEE = new BigDecimal("500.00");
    public static final BigDecimal DEFAULT_SHOP_SUSPENSION_FEE = new BigDecimal("1000.00");
    public static final BigDecimal DEFAULT_CUSTOMER_CANCELLATION_REFUND = new BigDecimal("0.20");
    public static final BigDecimal DEFAULT_SHOP_CANCELLATION_REFUND = new BigDecimal("0.50");

    private final PolicyConfigurationRepository policyConfigurationRepository;
    private final AdminAuditLogRepository auditLogRepository;
    private final NotificationService notificationService;
    private final UserRepository userRepository;

    @Transactional
    public PolicyResponse schedulePolicy(SchedulePolicyRequest req, UUID adminId, String adminEmail) {
        Role targetRole = resolveTargetRole(req.getPolicyType());

        int latestVersion = policyConfigurationRepository
                .findTopByPolicyTypeOrderByVersionNumberDesc(req.getPolicyType())
                .map(PolicyConfiguration::getVersionNumber)
                .orElse(0);
        int newVersion = latestVersion + 1;

        BigDecimal previousValue = getCurrentValueForType(req.getPolicyType());

        Instant now = Instant.now();
        boolean isImmediate = req.getEffectiveAt().isBefore(now.plusSeconds(30));
        PolicyStatus initialStatus = isImmediate ? PolicyStatus.ACTIVE : PolicyStatus.SCHEDULED;

        PolicyConfiguration policy = PolicyConfiguration.builder()
                .policyType(req.getPolicyType())
                .targetRole(targetRole)
                .versionNumber(newVersion)
                .status(initialStatus)
                .previousValue(previousValue)
                .newValue(req.getNewValue())
                .effectiveAt(req.getEffectiveAt())
                .mandatoryReason(req.getMandatoryReason())
                .createdByAdminId(adminId)
                .publishedByAdminId(adminId)
                .executedAt(isImmediate ? now : null)
                .build();

        PolicyConfiguration saved = policyConfigurationRepository.save(policy);

        auditLogRepository.save(AdminAuditLog.builder()
                .adminId(adminId)
                .adminEmail(adminEmail)
                .actionType(isImmediate ? AuditAction.POLICY_UPDATED : AuditAction.POLICY_SCHEDULED)
                .entityType("POLICY")
                .entityId(saved.getId().toString())
                .previousValue(previousValue != null ? previousValue.toString() : "None")
                .newValue(req.getNewValue().toString())
                .reason(req.getMandatoryReason())
                .build());

        if (isImmediate) {
            broadcastPolicyUpdateNotification(saved);
        } else {
            broadcastAdvanceNotification(saved);
        }

        return PolicyResponse.fromEntity(saved);
    }

    @Transactional
    public PolicyResponse cancelPolicy(UUID policyId, CancelPolicyRequest req, UUID adminId, String adminEmail) {
        PolicyConfiguration policy = policyConfigurationRepository.findById(policyId)
                .orElseThrow(() -> new IllegalArgumentException("Policy configuration not found: " + policyId));

        if (policy.getStatus() != PolicyStatus.SCHEDULED) {
            throw new IllegalStateException("Only scheduled policies can be cancelled. Current status: " + policy.getStatus());
        }

        policy.setStatus(PolicyStatus.CANCELLED);
        policy.setCancelledByAdminId(adminId);
        policy.setMandatoryReason(policy.getMandatoryReason() + " [CANCELLED: " + req.getReason() + "]");
        PolicyConfiguration saved = policyConfigurationRepository.save(policy);

        auditLogRepository.save(AdminAuditLog.builder()
                .adminId(adminId)
                .adminEmail(adminEmail)
                .actionType(AuditAction.POLICY_CANCELLED)
                .entityType("POLICY")
                .entityId(saved.getId().toString())
                .reason(req.getReason())
                .build());

        return PolicyResponse.fromEntity(saved);
    }

    @Transactional(readOnly = true)
    public CurrentPoliciesResponse getCurrentPolicies() {
        return CurrentPoliciesResponse.builder()
                .customerBrokerageRate(getCurrentValueForType(PolicyType.CUSTOMER_BROKERAGE))
                .shopBrokerageRate(getCurrentValueForType(PolicyType.SHOP_BROKERAGE))
                .customerBaseSuspensionFee(getCurrentValueForType(PolicyType.CUSTOMER_SUSPENSION_FEE))
                .shopBaseSuspensionFee(getCurrentValueForType(PolicyType.SHOP_SUSPENSION_FEE))
                .build();
    }

    @Transactional(readOnly = true)
    public BigDecimal getCurrentValueForType(PolicyType type) {
        return policyConfigurationRepository
                .findTopByPolicyTypeAndStatusOrderByEffectiveAtDesc(type, PolicyStatus.ACTIVE)
                .map(PolicyConfiguration::getNewValue)
                .orElseGet(() -> getDefaultValueForType(type));
    }

    public BigDecimal getDefaultValueForType(PolicyType type) {
        return switch (type) {
            case CUSTOMER_BROKERAGE -> DEFAULT_CUSTOMER_BROKERAGE;
            case SHOP_BROKERAGE -> DEFAULT_SHOP_BROKERAGE;
            case CUSTOMER_SUSPENSION_FEE -> DEFAULT_CUSTOMER_SUSPENSION_FEE;
            case SHOP_SUSPENSION_FEE -> DEFAULT_SHOP_SUSPENSION_FEE;
            case CUSTOMER_CANCELLATION_REFUND_RATE -> DEFAULT_CUSTOMER_CANCELLATION_REFUND;
            case SHOP_CANCELLATION_REFUND_RATE -> DEFAULT_SHOP_CANCELLATION_REFUND;
        };
    }

    @Transactional(readOnly = true)
    public Page<PolicyResponse> getPolicies(PolicyType type, PolicyStatus status, Pageable pageable) {
        return policyConfigurationRepository.findFiltered(type, status, pageable)
                .map(PolicyResponse::fromEntity);
    }

    /**
     * Automatic background scheduler: executes every 60 seconds.
     * Evaluates all SCHEDULED policies whose effectiveAt <= Instant.now()
     * Supports automatic recovery after server downtime.
     */
    @Scheduled(fixedDelay = 60000)
    @Transactional
    public void executeDueScheduledPolicies() {
        Instant now = Instant.now();
        List<PolicyConfiguration> duePolicies = policyConfigurationRepository
                .findByStatusAndEffectiveAtLessThanEqualOrderByEffectiveAtAsc(PolicyStatus.SCHEDULED, now);

        for (PolicyConfiguration policy : duePolicies) {
            try {
                log.info("Activating scheduled policy: id={}, type={}, v={}",
                        policy.getId(), policy.getPolicyType(), policy.getVersionNumber());

                policy.setStatus(PolicyStatus.ACTIVE);
                policy.setExecutedAt(now);
                policyConfigurationRepository.save(policy);

                auditLogRepository.save(AdminAuditLog.builder()
                        .actionType(AuditAction.POLICY_UPDATED)
                        .entityType("POLICY")
                        .entityId(policy.getId().toString())
                        .newValue(policy.getNewValue().toString())
                        .reason("Scheduled execution reached effective time: " + policy.getEffectiveAt())
                        .build());

                broadcastPolicyUpdateNotification(policy);
            } catch (Exception e) {
                log.error("Failed to activate scheduled policy id=" + policy.getId(), e);
            }
        }
    }

    private Role resolveTargetRole(PolicyType type) {
        return switch (type) {
            case CUSTOMER_BROKERAGE, CUSTOMER_SUSPENSION_FEE, CUSTOMER_CANCELLATION_REFUND_RATE -> Role.CUSTOMER;
            case SHOP_BROKERAGE, SHOP_SUSPENSION_FEE, SHOP_CANCELLATION_REFUND_RATE -> Role.SHOP_OWNER;
        };
    }

    private void broadcastPolicyUpdateNotification(PolicyConfiguration policy) {
        NotificationType notifType = (policy.getPolicyType() == PolicyType.CUSTOMER_BROKERAGE ||
                policy.getPolicyType() == PolicyType.SHOP_BROKERAGE)
                ? NotificationType.POLICY_BROKERAGE_UPDATED
                : NotificationType.POLICY_SUSPENSION_FEE_UPDATED;

        String title = "Policy Update: " + formatPolicyName(policy.getPolicyType());
        String message = String.format("The %s has been updated to %s. Effective immediately. Reason: %s",
                formatPolicyName(policy.getPolicyType()), policy.getNewValue(), policy.getMandatoryReason());

        List<User> targets = userRepository.findByRole(policy.getTargetRole());
        for (User u : targets) {
            try {
                notificationService.createNotification(u, notifType, title, message, policy.getId(), null);
            } catch (Exception ignored) {}
        }
    }

    private void broadcastAdvanceNotification(PolicyConfiguration policy) {
        NotificationType notifType = (policy.getPolicyType() == PolicyType.CUSTOMER_BROKERAGE ||
                policy.getPolicyType() == PolicyType.SHOP_BROKERAGE)
                ? NotificationType.POLICY_BROKERAGE_UPDATED
                : NotificationType.POLICY_SUSPENSION_FEE_UPDATED;

        String title = "Scheduled Policy Notice: " + formatPolicyName(policy.getPolicyType());
        String message = String.format("A policy update is scheduled for %s. New value: %s. Effective at: %s. Reason: %s",
                formatPolicyName(policy.getPolicyType()), policy.getNewValue(), policy.getEffectiveAt(), policy.getMandatoryReason());

        List<User> targets = userRepository.findByRole(policy.getTargetRole());
        for (User u : targets) {
            try {
                notificationService.createNotification(u, notifType, title, message, policy.getId(), null);
            } catch (Exception ignored) {}
        }
    }

    private String formatPolicyName(PolicyType type) {
        return switch (type) {
            case CUSTOMER_BROKERAGE -> "Customer Brokerage Fee";
            case SHOP_BROKERAGE -> "Shop Owner Brokerage Fee";
            case CUSTOMER_SUSPENSION_FEE -> "Customer Base Suspension Recovery Fee";
            case SHOP_SUSPENSION_FEE -> "Shop Owner Base Suspension Recovery Fee";
            case CUSTOMER_CANCELLATION_REFUND_RATE -> "Customer Cancellation Refund Rate";
            case SHOP_CANCELLATION_REFUND_RATE -> "Shop Owner Cancellation Refund Rate";
        };
    }
}
