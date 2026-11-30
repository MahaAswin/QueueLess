package com.queueless.backend.suspension;

import com.queueless.backend.audit.AdminAuditLog;
import com.queueless.backend.audit.AdminAuditLogRepository;
import com.queueless.backend.audit.AuditAction;
import com.queueless.backend.common.ShopNotFoundException;
import com.queueless.backend.notification.NotificationService;
import com.queueless.backend.notification.NotificationType;
import com.queueless.backend.policy.PolicyConfiguration;
import com.queueless.backend.policy.PolicyConfigurationRepository;
import com.queueless.backend.policy.PolicyStatus;
import com.queueless.backend.policy.PolicyType;
import com.queueless.backend.shop.Shop;
import com.queueless.backend.shop.ShopRepository;
import com.queueless.backend.shop.ShopStatus;
import com.queueless.backend.suspension.dto.PermanentBanRequest;
import com.queueless.backend.suspension.dto.ReactivateAccountRequest;
import com.queueless.backend.suspension.dto.SuspendAccountRequest;
import com.queueless.backend.suspension.dto.SuspensionRecordResponse;
import com.queueless.backend.suspension.dto.SuspensionStatusResponse;
import com.queueless.backend.user.AccountStatus;
import com.queueless.backend.user.Role;
import com.queueless.backend.user.User;
import com.queueless.backend.user.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class SuspensionService {

    public static final BigDecimal DEFAULT_CUSTOMER_BASE_FEE = new BigDecimal("500.00");
    public static final BigDecimal DEFAULT_SHOP_BASE_FEE = new BigDecimal("1000.00");

    private final SuspensionRecordRepository suspensionRecordRepository;
    private final PolicyConfigurationRepository policyConfigurationRepository;
    private final UserRepository userRepository;
    private final ShopRepository shopRepository;
    private final NotificationService notificationService;
    private final AdminAuditLogRepository auditLogRepository;

    /**
     * Calculates the recovery fee based on progressive suspension penalties:
     * - 1st suspension: Base Fee
     * - 2nd suspension: Base Fee + 10% (Base * 1.10)
     * - 3rd suspension: Base Fee + 20% (Base * 1.20)
     * - 4th suspension: Permanent ban (0.00 / payment disabled)
     */
    public BigDecimal calculateRecoveryFee(Role accountType, int suspensionCount, BigDecimal baseFee) {
        if (baseFee == null || baseFee.compareTo(BigDecimal.ZERO) < 0) {
            baseFee = (accountType == Role.SHOP_OWNER) ? DEFAULT_SHOP_BASE_FEE : DEFAULT_CUSTOMER_BASE_FEE;
        }

        if (suspensionCount <= 1) {
            return baseFee.setScale(2, RoundingMode.HALF_UP);
        } else if (suspensionCount == 2) {
            return baseFee.multiply(new BigDecimal("1.10")).setScale(2, RoundingMode.HALF_UP);
        } else if (suspensionCount == 3) {
            return baseFee.multiply(new BigDecimal("1.20")).setScale(2, RoundingMode.HALF_UP);
        } else {
            // 4th suspension and beyond is a permanent ban
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
    }

    /**
     * Retrieves the currently active base recovery fee for an account type.
     */
    public BigDecimal getActiveBaseRecoveryFee(Role accountType) {
        PolicyType pType = (accountType == Role.SHOP_OWNER)
                ? PolicyType.SHOP_SUSPENSION_FEE
                : PolicyType.CUSTOMER_SUSPENSION_FEE;

        return policyConfigurationRepository
                .findTopByPolicyTypeAndStatusOrderByEffectiveAtDesc(pType, PolicyStatus.ACTIVE)
                .map(PolicyConfiguration::getNewValue)
                .orElse(accountType == Role.SHOP_OWNER ? DEFAULT_SHOP_BASE_FEE : DEFAULT_CUSTOMER_BASE_FEE);
    }

    /**
     * Suspends a customer or shop-owner account with progressive penalty calculation.
     */
    @Transactional
    public SuspensionRecordResponse suspendAccount(SuspendAccountRequest request, UUID adminId, String adminEmail) {
        if (request.getAccountType() == Role.CUSTOMER) {
            return suspendCustomer(request, adminId, adminEmail);
        } else {
            return suspendShopOwner(request, adminId, adminEmail);
        }
    }

    private SuspensionRecordResponse suspendCustomer(SuspendAccountRequest request, UUID adminId, String adminEmail) {
        User user = userRepository.findById(request.getAccountId())
                .orElseThrow(() -> new UsernameNotFoundException("Customer not found with ID: " + request.getAccountId()));

        if (user.getRole() == Role.ADMIN) {
            throw new IllegalStateException("The single default Admin account is protected and cannot be suspended.");
        }

        if (user.getAccountStatus() == AccountStatus.PERMANENTLY_BANNED) {
            throw new IllegalStateException("This account is permanently banned and cannot be suspended again.");
        }

        // Prevent duplicate active suspension records
        if (user.getAccountStatus() == AccountStatus.SUSPENDED) {
            Optional<SuspensionRecord> existing = suspensionRecordRepository.findTopByAccountIdOrderByCreatedAtDesc(user.getId());
            if (existing.isPresent() && existing.get().getReactivationStatus() == ReactivationStatus.SUSPENDED) {
                return SuspensionRecordResponse.fromEntity(existing.get());
            }
        }

        // Increment cumulative suspension count (never reset)
        int newCount = user.getSuspensionCount() + 1;
        user.setSuspensionCount(newCount);

        BigDecimal baseFee = getActiveBaseRecoveryFee(Role.CUSTOMER);
        BigDecimal recoveryAmount = calculateRecoveryFee(Role.CUSTOMER, newCount, baseFee);

        boolean isPermanentBan = newCount >= 4;
        user.setAccountStatus(isPermanentBan ? AccountStatus.PERMANENTLY_BANNED : AccountStatus.SUSPENDED);
        userRepository.save(user);

        SuspensionRecord record = SuspensionRecord.builder()
                .accountId(user.getId())
                .accountType(Role.CUSTOMER)
                .accountName(user.getFullName())
                .accountEmail(user.getEmail())
                .suspensionReason(request.getReason())
                .suspensionCount(newCount)
                .baseRecoveryFee(baseFee)
                .calculatedRecoveryAmount(recoveryAmount)
                .suspendedByAdminId(adminId)
                .paymentStatus(PaymentStatus.UNPAID)
                .reactivationStatus(isPermanentBan ? ReactivationStatus.PERMANENTLY_BANNED : ReactivationStatus.SUSPENDED)
                .build();

        SuspensionRecord saved = suspensionRecordRepository.save(record);

        // Record Audit Log
        auditLogRepository.save(AdminAuditLog.builder()
                .adminId(adminId)
                .adminEmail(adminEmail)
                .actionType(isPermanentBan ? AuditAction.PERMANENT_BAN : AuditAction.SUSPEND_ACCOUNT)
                .entityType("CUSTOMER")
                .entityId(user.getId().toString())
                .previousValue("Count: " + (newCount - 1) + ", Status: ACTIVE")
                .newValue("Count: " + newCount + ", Status: " + user.getAccountStatus() + ", Recovery: " + recoveryAmount)
                .reason(request.getReason())
                .build());

        // Dispatch Notification
        notificationService.createNotification(
                user,
                isPermanentBan ? NotificationType.PERMANENT_BAN : NotificationType.ACCOUNT_SUSPENDED,
                isPermanentBan ? "Account Permanently Banned" : "Account Suspended",
                isPermanentBan
                        ? "Your account has been permanently banned due to repeated policy violations (Suspension #" + newCount + "). Reason: " + request.getReason()
                        : "Your account has been suspended (Suspension #" + newCount + "). Recovery fee: ₹" + recoveryAmount + ". Reason: " + request.getReason(),
                null,
                null
        );

        return SuspensionRecordResponse.fromEntity(saved);
    }

    private SuspensionRecordResponse suspendShopOwner(SuspendAccountRequest request, UUID adminId, String adminEmail) {
        Shop shop = shopRepository.findById(request.getAccountId())
                .orElseThrow(() -> new ShopNotFoundException("Shop not found with ID: " + request.getAccountId()));

        if (shop.getStatus() == ShopStatus.PERMANENTLY_BANNED) {
            throw new IllegalStateException("This shop is permanently banned and cannot be suspended again.");
        }

        // Prevent duplicate active suspension records
        if (shop.getStatus() == ShopStatus.SUSPENDED) {
            Optional<SuspensionRecord> existing = suspensionRecordRepository.findTopByAccountIdOrderByCreatedAtDesc(shop.getId());
            if (existing.isPresent() && existing.get().getReactivationStatus() == ReactivationStatus.SUSPENDED) {
                return SuspensionRecordResponse.fromEntity(existing.get());
            }
        }

        int newCount = shop.getSuspensionCount() + 1;
        shop.setSuspensionCount(newCount);

        BigDecimal baseFee = getActiveBaseRecoveryFee(Role.SHOP_OWNER);
        BigDecimal recoveryAmount = calculateRecoveryFee(Role.SHOP_OWNER, newCount, baseFee);

        boolean isPermanentBan = newCount >= 4;
        shop.setStatus(isPermanentBan ? ShopStatus.PERMANENTLY_BANNED : ShopStatus.SUSPENDED);
        shopRepository.save(shop);

        SuspensionRecord record = SuspensionRecord.builder()
                .accountId(shop.getId())
                .accountType(Role.SHOP_OWNER)
                .accountName(shop.getShopName())
                .accountEmail(shop.getEmail() != null ? shop.getEmail() : shop.getOwner().getEmail())
                .suspensionReason(request.getReason())
                .suspensionCount(newCount)
                .baseRecoveryFee(baseFee)
                .calculatedRecoveryAmount(recoveryAmount)
                .suspendedByAdminId(adminId)
                .paymentStatus(PaymentStatus.UNPAID)
                .reactivationStatus(isPermanentBan ? ReactivationStatus.PERMANENTLY_BANNED : ReactivationStatus.SUSPENDED)
                .build();

        SuspensionRecord saved = suspensionRecordRepository.save(record);

        // Record Audit Log
        auditLogRepository.save(AdminAuditLog.builder()
                .adminId(adminId)
                .adminEmail(adminEmail)
                .actionType(isPermanentBan ? AuditAction.PERMANENT_BAN : AuditAction.SUSPEND_ACCOUNT)
                .entityType("SHOP_OWNER")
                .entityId(shop.getId().toString())
                .previousValue("Count: " + (newCount - 1) + ", Status: ACTIVE")
                .newValue("Count: " + newCount + ", Status: " + shop.getStatus() + ", Recovery: " + recoveryAmount)
                .reason(request.getReason())
                .build());

        // Dispatch Notification to Shop Owner
        notificationService.createNotification(
                shop.getOwner(),
                isPermanentBan ? NotificationType.PERMANENT_BAN : NotificationType.SHOP_SUSPENDED,
                isPermanentBan ? "Shop Permanently Banned" : "Shop Suspended",
                isPermanentBan
                        ? "Your shop [" + shop.getShopName() + "] has been permanently banned due to repeated policy violations (Suspension #" + newCount + ")."
                        : "Your shop [" + shop.getShopName() + "] has been suspended (Suspension #" + newCount + "). Recovery fee: ₹" + recoveryAmount + ".",
                null,
                shop.getId()
        );

        return SuspensionRecordResponse.fromEntity(saved);
    }

    /**
     * Permanently bans an account immediately upon explicit administrative action.
     */
    @Transactional
    public SuspensionRecordResponse permanentlyBanAccount(PermanentBanRequest request, UUID adminId, String adminEmail) {
        String name = "";
        String email = "";
        int currentCount = 0;

        if (request.getAccountType() == Role.CUSTOMER) {
            User user = userRepository.findById(request.getAccountId())
                    .orElseThrow(() -> new UsernameNotFoundException("Customer not found with ID: " + request.getAccountId()));
            if (user.getRole() == Role.ADMIN) {
                throw new IllegalStateException("The Admin account cannot be banned.");
            }
            name = user.getFullName();
            email = user.getEmail();
            user.setSuspensionCount(Math.max(4, user.getSuspensionCount() + 1));
            currentCount = user.getSuspensionCount();
            user.setAccountStatus(AccountStatus.PERMANENTLY_BANNED);
            userRepository.save(user);

            notificationService.createNotification(
                    user,
                    NotificationType.PERMANENT_BAN,
                    "Account Permanently Banned",
                    "Your account has been permanently banned by an administrator. Reason: " + request.getReason(),
                    null,
                    null
            );
        } else {
            Shop shop = shopRepository.findById(request.getAccountId())
                    .orElseThrow(() -> new ShopNotFoundException("Shop not found with ID: " + request.getAccountId()));
            name = shop.getShopName();
            email = shop.getEmail() != null ? shop.getEmail() : shop.getOwner().getEmail();
            shop.setSuspensionCount(Math.max(4, shop.getSuspensionCount() + 1));
            currentCount = shop.getSuspensionCount();
            shop.setStatus(ShopStatus.PERMANENTLY_BANNED);
            shopRepository.save(shop);

            notificationService.createNotification(
                    shop.getOwner(),
                    NotificationType.PERMANENT_BAN,
                    "Shop Permanently Banned",
                    "Your shop [" + shop.getShopName() + "] has been permanently banned by an administrator. Reason: " + request.getReason(),
                    null,
                    shop.getId()
            );
        }

        BigDecimal baseFee = getActiveBaseRecoveryFee(request.getAccountType());

        SuspensionRecord record = SuspensionRecord.builder()
                .accountId(request.getAccountId())
                .accountType(request.getAccountType())
                .accountName(name)
                .accountEmail(email)
                .suspensionReason(request.getReason())
                .suspensionCount(currentCount)
                .baseRecoveryFee(baseFee)
                .calculatedRecoveryAmount(BigDecimal.ZERO)
                .suspendedByAdminId(adminId)
                .paymentStatus(PaymentStatus.UNPAID)
                .reactivationStatus(ReactivationStatus.PERMANENTLY_BANNED)
                .build();

        SuspensionRecord saved = suspensionRecordRepository.save(record);

        auditLogRepository.save(AdminAuditLog.builder()
                .adminId(adminId)
                .adminEmail(adminEmail)
                .actionType(AuditAction.PERMANENT_BAN)
                .entityType(request.getAccountType().name())
                .entityId(request.getAccountId().toString())
                .previousValue("Status before ban")
                .newValue("PERMANENTLY_BANNED")
                .reason(request.getReason())
                .build());

        return SuspensionRecordResponse.fromEntity(saved);
    }

    /**
     * Reactivates a suspended account upon verified payment or explicit administrative waiver.
     */
    @Transactional
    public SuspensionRecordResponse reactivateAccount(ReactivateAccountRequest request, UUID adminId, String adminEmail) {
        SuspensionRecord record = suspensionRecordRepository
                .findTopByAccountIdOrderByCreatedAtDesc(request.getAccountId())
                .orElseThrow(() -> new IllegalStateException("No suspension record found for account ID: " + request.getAccountId()));

        if (record.getReactivationStatus() == ReactivationStatus.PERMANENTLY_BANNED) {
            throw new IllegalStateException("Permanently banned accounts cannot be reactivated through payment or standard reactivation.");
        }

        if (!request.isWaiveFee() && record.getPaymentStatus() != PaymentStatus.PAID) {
            throw new IllegalStateException("Cannot reactivate account: Recovery fee is unpaid and has not been waived.");
        }

        if (request.isWaiveFee()) {
            record.setPaymentStatus(PaymentStatus.WAIVED);
        }

        record.setReactivationStatus(ReactivationStatus.REACTIVATED);
        record.setReactivatedAt(Instant.now());
        record.setReactivatedByAdminId(adminId);
        SuspensionRecord updatedRecord = suspensionRecordRepository.save(record);

        if (request.getAccountType() == Role.CUSTOMER) {
            User user = userRepository.findById(request.getAccountId())
                    .orElseThrow(() -> new UsernameNotFoundException("Customer not found: " + request.getAccountId()));
            user.setAccountStatus(AccountStatus.ACTIVE);
            userRepository.save(user);

            notificationService.createNotification(
                    user,
                    NotificationType.ACCOUNT_REINSTATED,
                    "Account Reactivated",
                    "Your account has been successfully reactivated. Welcome back!",
                    null,
                    null
            );
        } else {
            Shop shop = shopRepository.findById(request.getAccountId())
                    .orElseThrow(() -> new ShopNotFoundException("Shop not found: " + request.getAccountId()));
            shop.setStatus(ShopStatus.ACTIVE);
            shopRepository.save(shop);

            notificationService.createNotification(
                    shop.getOwner(),
                    NotificationType.SHOP_REINSTATED,
                    "Shop Reactivated",
                    "Your shop [" + shop.getShopName() + "] has been reactivated.",
                    null,
                    shop.getId()
            );
        }

        auditLogRepository.save(AdminAuditLog.builder()
                .adminId(adminId)
                .adminEmail(adminEmail)
                .actionType(AuditAction.REACTIVATE_ACCOUNT)
                .entityType(request.getAccountType().name())
                .entityId(request.getAccountId().toString())
                .previousValue("Status: SUSPENDED, PaymentStatus: " + record.getPaymentStatus())
                .newValue("Status: ACTIVE, ReactivatedAt: " + record.getReactivatedAt())
                .reason(request.getReason() != null ? request.getReason() : (request.isWaiveFee() ? "Fee waived by admin" : "Recovery payment verified"))
                .build());

        return SuspensionRecordResponse.fromEntity(updatedRecord);
    }

    /**
     * Retrieves suspension status and recovery instructions for an authenticated account.
     */
    @Transactional(readOnly = true)
    public SuspensionStatusResponse getAccountSuspensionStatus(UUID accountId, Role accountType) {
        boolean isSuspended = false;
        boolean isBanned = false;
        int count = 0;

        if (accountType == Role.CUSTOMER) {
            Optional<User> uOpt = userRepository.findById(accountId);
            if (uOpt.isPresent()) {
                isSuspended = uOpt.get().getAccountStatus() == AccountStatus.SUSPENDED;
                isBanned = uOpt.get().getAccountStatus() == AccountStatus.PERMANENTLY_BANNED;
                count = uOpt.get().getSuspensionCount();
            }
        } else {
            Optional<Shop> sOpt = shopRepository.findById(accountId);
            if (sOpt.isPresent()) {
                isSuspended = sOpt.get().getStatus() == ShopStatus.SUSPENDED;
                isBanned = sOpt.get().getStatus() == ShopStatus.PERMANENTLY_BANNED;
                count = sOpt.get().getSuspensionCount();
            }
        }

        Optional<SuspensionRecord> latest = suspensionRecordRepository.findTopByAccountIdOrderByCreatedAtDesc(accountId);

        if (!isSuspended && !isBanned) {
            return SuspensionStatusResponse.builder()
                    .isSuspended(false)
                    .isPermanentlyBanned(false)
                    .suspensionCount(count)
                    .canPayRecovery(false)
                    .instructions("Account is active and in good standing.")
                    .build();
        }

        if (isBanned) {
            return SuspensionStatusResponse.builder()
                    .isSuspended(true)
                    .isPermanentlyBanned(true)
                    .suspensionRecordId(latest.map(SuspensionRecord::getId).orElse(null))
                    .suspensionReason(latest.map(SuspensionRecord::getSuspensionReason).orElse("Repeated violations of platform policies."))
                    .suspensionDate(latest.map(SuspensionRecord::getCreatedAt).orElse(Instant.now()))
                    .suspensionCount(count)
                    .recoveryAmount(BigDecimal.ZERO)
                    .paymentStatus(latest.map(SuspensionRecord::getPaymentStatus).orElse(PaymentStatus.UNPAID))
                    .reactivationStatus(ReactivationStatus.PERMANENTLY_BANNED)
                    .canPayRecovery(false)
                    .instructions("This account is permanently banned due to reaching the maximum suspension threshold or severe policy violations. Reactivation is not permitted.")
                    .build();
        }

        final int currentCount = count;
        BigDecimal recoveryAmount = latest.map(SuspensionRecord::getCalculatedRecoveryAmount)
                .orElseGet(() -> calculateRecoveryFee(accountType, currentCount, getActiveBaseRecoveryFee(accountType)));

        PaymentStatus pStatus = latest.map(SuspensionRecord::getPaymentStatus).orElse(PaymentStatus.UNPAID);
        ReactivationStatus rStatus = latest.map(SuspensionRecord::getReactivationStatus).orElse(ReactivationStatus.SUSPENDED);

        return SuspensionStatusResponse.builder()
                .isSuspended(true)
                .isPermanentlyBanned(false)
                .suspensionRecordId(latest.map(SuspensionRecord::getId).orElse(null))
                .suspensionReason(latest.map(SuspensionRecord::getSuspensionReason).orElse("Policy violation."))
                .suspensionDate(latest.map(SuspensionRecord::getCreatedAt).orElse(Instant.now()))
                .suspensionCount(count)
                .recoveryAmount(recoveryAmount)
                .paymentStatus(pStatus)
                .reactivationStatus(rStatus)
                .canPayRecovery(pStatus != PaymentStatus.PAID && rStatus != ReactivationStatus.PERMANENTLY_BANNED)
                .instructions("Please pay the applicable recovery fee to reactivate your account. Successful payment will restore your account access.")
                .build();
    }

    @Transactional(readOnly = true)
    public List<SuspensionRecordResponse> getAccountSuspensionHistory(UUID accountId) {
        return suspensionRecordRepository.findByAccountIdOrderByCreatedAtDesc(accountId)
                .stream()
                .map(SuspensionRecordResponse::fromEntity)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public Page<SuspensionRecordResponse> getAdminSuspensionRecords(
            Role accountType,
            PaymentStatus paymentStatus,
            ReactivationStatus reactivationStatus,
            String search,
            Pageable pageable
    ) {
        String cleanSearch = (search != null && !search.isBlank()) ? search.trim() : null;
        return suspensionRecordRepository
                .findFiltered(accountType, paymentStatus, reactivationStatus, cleanSearch, pageable)
                .map(SuspensionRecordResponse::fromEntity);
    }
}
