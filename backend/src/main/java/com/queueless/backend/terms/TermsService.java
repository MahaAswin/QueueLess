package com.queueless.backend.terms;

import com.queueless.backend.audit.AdminAuditLog;
import com.queueless.backend.audit.AdminAuditLogRepository;
import com.queueless.backend.audit.AuditAction;
import com.queueless.backend.notification.NotificationService;
import com.queueless.backend.notification.NotificationType;
import com.queueless.backend.terms.dto.*;
import com.queueless.backend.user.Role;
import com.queueless.backend.user.User;
import com.queueless.backend.user.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class TermsService {

    private final TermsAndConditionsRepository termsRepository;
    private final TermsAcceptanceRepository acceptanceRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final AdminAuditLogRepository auditLogRepository;

    @Transactional
    public TermsResponse getCurrentTerms(Role targetRole) {
        return termsRepository.findTopByTargetRoleAndStatusOrderByVersionNumberDesc(targetRole, TermsStatus.ACTIVE)
                .map(t -> TermsResponse.fromEntity(t, acceptanceRepository.countByTermsId(t.getId())))
                .orElseGet(() -> seedDefaultTerms(targetRole));
    }

    @Transactional
    public TermsResponse publishTerms(PublishTermsRequest req, UUID adminId, String adminEmail) {
        int latestVersion = termsRepository.findTopByTargetRoleOrderByVersionNumberDesc(req.getTargetRole())
                .map(TermsAndConditions::getVersionNumber)
                .orElse(0);
        int newVersion = latestVersion + 1;

        // Archive previously active terms
        termsRepository.findTopByTargetRoleAndStatusOrderByVersionNumberDesc(req.getTargetRole(), TermsStatus.ACTIVE)
                .ifPresent(active -> {
                    active.setStatus(TermsStatus.ARCHIVED);
                    termsRepository.save(active);
                });

        Instant now = Instant.now();
        TermsAndConditions newTerms = TermsAndConditions.builder()
                .targetRole(req.getTargetRole())
                .versionNumber(newVersion)
                .title(req.getTitle())
                .contentHtml(req.getContentHtml())
                .summaryOfChanges(req.getSummaryOfChanges())
                .status(TermsStatus.ACTIVE)
                .publishedAt(now)
                .publishedByAdminId(adminId)
                .requiresReacceptance(req.isRequiresReacceptance())
                .build();

        TermsAndConditions saved = termsRepository.save(newTerms);

        auditLogRepository.save(AdminAuditLog.builder()
                .adminId(adminId)
                .adminEmail(adminEmail)
                .actionType(AuditAction.TERMS_UPDATED)
                .entityType("TERMS")
                .entityId(saved.getId().toString())
                .newValue("v" + newVersion + ": " + req.getTitle())
                .reason(req.getSummaryOfChanges() != null ? req.getSummaryOfChanges() : "New terms version published")
                .build());

        if (req.isRequiresReacceptance()) {
            notifyUsersOfTermsUpdate(saved);
        }

        return TermsResponse.fromEntity(saved, 0);
    }

    @Transactional
    public void recordAcceptance(UUID userId, AcceptTermsRequest req, String ipAddress, String userAgent) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + userId));

        TermsAndConditions terms = termsRepository.findById(req.getTermsId())
                .orElseThrow(() -> new IllegalArgumentException("Terms not found: " + req.getTermsId()));

        TermsAcceptance acceptance = TermsAcceptance.builder()
                .userId(user.getId())
                .targetRole(terms.getTargetRole())
                .termsId(terms.getId())
                .termsVersion(terms.getVersionNumber())
                .acceptedAt(Instant.now())
                .ipAddress(ipAddress)
                .userAgent(userAgent)
                .build();

        acceptanceRepository.save(acceptance);

        user.setTermsAcceptedVersion(String.valueOf(terms.getVersionNumber()));
        user.setTermsAcceptedAt(Instant.now());
        userRepository.save(user);

        log.info("Recorded terms acceptance: user={}, role={}, version={}",
                user.getEmail(), terms.getTargetRole(), terms.getVersionNumber());
    }

    @Transactional(readOnly = true)
    public Page<TermsResponse> getTermsHistory(Role targetRole, Pageable pageable) {
        return termsRepository.findByTargetRoleOrderByVersionNumberDesc(targetRole, pageable)
                .map(t -> TermsResponse.fromEntity(t, acceptanceRepository.countByTermsId(t.getId())));
    }

    @Transactional(readOnly = true)
    public Page<TermsAcceptanceResponse> getTermsAcceptances(UUID termsId, Pageable pageable) {
        Page<TermsAcceptance> page = acceptanceRepository.findByTermsIdOrderByAcceptedAtDesc(termsId, pageable);

        Set<UUID> userIds = page.getContent().stream()
                .map(TermsAcceptance::getUserId)
                .collect(Collectors.toSet());

        Map<UUID, User> userMap = userRepository.findAllById(userIds).stream()
                .collect(Collectors.toMap(User::getId, u -> u));

        return page.map(a -> {
            User u = userMap.get(a.getUserId());
            return TermsAcceptanceResponse.builder()
                    .id(a.getId())
                    .userId(a.getUserId())
                    .userFullName(u != null ? u.getFullName() : "Unknown User")
                    .userEmail(u != null ? u.getEmail() : "Unknown Email")
                    .targetRole(a.getTargetRole().name())
                    .termsId(a.getTermsId())
                    .termsVersion(a.getTermsVersion())
                    .acceptedAt(a.getAcceptedAt())
                    .ipAddress(a.getIpAddress())
                    .userAgent(a.getUserAgent())
                    .build();
        });
    }

    private void notifyUsersOfTermsUpdate(TermsAndConditions terms) {
        List<User> targetUsers = userRepository.findByRole(terms.getTargetRole());
        String title = "Important: Updated " + (terms.getTargetRole() == Role.CUSTOMER ? "Customer" : "Shop Owner") + " Terms & Conditions";
        String message = "We have updated our Terms and Conditions (v" + terms.getVersionNumber() + "). Please review and accept them to continue uninterrupted service.";

        for (User u : targetUsers) {
            try {
                notificationService.createNotification(
                        u,
                        NotificationType.TERMS_UPDATED_ACCEPTANCE_REQUIRED,
                        title,
                        message,
                        terms.getId(),
                        null
                );
            } catch (Exception ignored) {}
        }
    }

    private TermsResponse seedDefaultTerms(Role role) {
        String title = (role == Role.CUSTOMER)
                ? "Customer Agreement & Terms of Service"
                : "Shop Owner Merchant Partner Agreement";
        String content = (role == Role.CUSTOMER)
                ? """
                  <p>Welcome to QueueLess. By creating a customer account, you agree to the following core terms:</p>
                  <ul>
                    <li><strong>Platform Role:</strong> QueueLess coordinates pre-orders and scheduled pickup slots. Shops are solely responsible for product quality, pricing, and stock availability.</li>
                    <li><strong>Brokerage &amp; Order Settlement:</strong> QueueLess charges a <strong>0.50%</strong> customer brokerage fee on eligible orders (paid via Cashfree after shop acceptance). The actual order amount is settled directly between you and the shop outside QueueLess.</li>
                    <li><strong>Contact Privacy &amp; Unlock:</strong> Personal phone numbers are masked until both customer and shop-owner brokerage payments are verified.</li>
                    <li><strong>Cancellations &amp; Refunds:</strong> Eligible cancellations follow active brokerage refund rules configured by the platform.</li>
                    <li><strong>Loyalty Rewards:</strong> Every <strong>10</strong> eligible completed orders automatically awards <strong>2 free orders</strong> with 100% customer brokerage waived.</li>
                    <li><strong>Suspensions &amp; Permanent Bans:</strong> Repeated valid violations may suspend your account (reinstatement fee applies, default ₹500). Reaching <strong>4 suspensions</strong> results in a permanent ban.</li>
                    <li><strong>Policy Updates:</strong> Scheduled fee or terms updates are announced in advance via in-app notifications.</li>
                  </ul>
                  """
                : """
                  <p>Welcome to the QueueLess Merchant Partner Network. By creating a shop-owner account, you agree to the following core terms:</p>
                  <ul>
                    <li><strong>Verification &amp; Approval:</strong> Email verification does not activate your store. Admin approval of your shop details and KYC documents is required before accepting orders.</li>
                    <li><strong>Brokerage &amp; Order Settlement:</strong> QueueLess charges a <strong>1.00%</strong> shop-owner brokerage fee on eligible orders (paid via Cashfree after order acceptance). Actual order amounts are settled directly between you and the customer outside QueueLess.</li>
                    <li><strong>Contact Unlock &amp; Fulfillment:</strong> Customer contact details unlock only after both parties' brokerage payments are verified. You must confirm pickup slots and verify QR/OTP at handover.</li>
                    <li><strong>Loyalty Rewards:</strong> Every <strong>25</strong> eligible completed orders automatically awards <strong>5 free orders</strong> with 100% shop-owner brokerage waived.</li>
                    <li><strong>Suspensions &amp; Permanent Bans:</strong> Repeated valid complaints or unfulfilled orders may suspend your account/shop (reinstatement fee applies, default ₹1,000). Reaching <strong>4 suspensions</strong> results in a permanent ban.</li>
                    <li><strong>Policy Updates:</strong> Scheduled commission or agreement updates are announced in advance via in-app notifications.</li>
                  </ul>
                  """;

        TermsAndConditions initial = TermsAndConditions.builder()
                .targetRole(role)
                .versionNumber(1)
                .title(title)
                .contentHtml(content)
                .summaryOfChanges("Initial official QueueLess legal terms release")
                .status(TermsStatus.ACTIVE)
                .publishedAt(Instant.now())
                .requiresReacceptance(false)
                .build();

        TermsAndConditions saved = termsRepository.save(initial);
        return TermsResponse.fromEntity(saved, 0);
    }
}
