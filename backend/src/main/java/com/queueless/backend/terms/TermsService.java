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
        String title = (role == Role.CUSTOMER) ? "Customer Agreement & Terms of Service" : "Shop Owner Merchant Partner Agreement";
        String content = (role == Role.CUSTOMER)
                ? "<p>Welcome to QueueLess. By creating an account and placing orders, you agree to our fair usage policy, timely order pickups, customer brokerage fees, and progressive penalty policies for repeated order abandonments.</p>"
                : "<p>Welcome to QueueLess Partner Network. As an approved shop merchant, you agree to maintain accurate inventory, honor scheduled customer pickups, pay standard shop brokerage commissions, and comply with merchant standards.</p>";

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
