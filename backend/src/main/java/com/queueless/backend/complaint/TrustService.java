package com.queueless.backend.complaint;

import com.queueless.backend.common.ShopNotFoundException;
import com.queueless.backend.shop.Shop;
import com.queueless.backend.shop.ShopRepository;
import com.queueless.backend.shop.ShopStatus;
import com.queueless.backend.suspension.SuspensionService;
import com.queueless.backend.suspension.dto.ReactivateAccountRequest;
import com.queueless.backend.suspension.dto.SuspendAccountRequest;
import com.queueless.backend.user.AccountStatus;
import com.queueless.backend.user.Role;
import com.queueless.backend.user.User;
import com.queueless.backend.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Lazy;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class TrustService {

    private final UserRepository userRepository;
    private final ShopRepository shopRepository;
    private final com.queueless.backend.admin.AdminSettingsService adminSettingsService;
    @Lazy
    private final SuspensionService suspensionService;

    @Transactional
    public void processValidComplaint(Complaint complaint) {
        int userThreshold = adminSettingsService.getUserSuspensionThreshold();
        int shopThreshold = adminSettingsService.getShopSuspensionThreshold();

        User reportedUser = complaint.getReportedUser();
        boolean userWasSuspended = reportedUser.getAccountStatus() == AccountStatus.SUSPENDED;
        reportedUser.setValidComplaintCount(reportedUser.getValidComplaintCount() + 1);
        userRepository.save(reportedUser);

        if (reportedUser.getValidComplaintCount() >= userThreshold && !userWasSuspended) {
            suspensionService.suspendAccount(
                    SuspendAccountRequest.builder()
                            .accountId(reportedUser.getId())
                            .accountType(Role.CUSTOMER)
                            .reason("Automated suspension: valid complaint threshold reached (" + reportedUser.getValidComplaintCount() + "/" + userThreshold + ")")
                            .build(),
                    null,
                    "SYSTEM"
            );
        }

        Shop reportedShop = complaint.getReportedShop();
        if (reportedShop != null) {
            boolean shopWasSuspended = reportedShop.getStatus() == ShopStatus.SUSPENDED;
            reportedShop.setValidComplaintCount(reportedShop.getValidComplaintCount() + 1);
            shopRepository.save(reportedShop);

            if (reportedShop.getValidComplaintCount() >= shopThreshold && !shopWasSuspended) {
                suspensionService.suspendAccount(
                        SuspendAccountRequest.builder()
                                .accountId(reportedShop.getId())
                                .accountType(Role.SHOP_OWNER)
                                .reason("Automated suspension: valid complaint threshold reached (" + reportedShop.getValidComplaintCount() + "/" + shopThreshold + ")")
                                .build(),
                        null,
                        "SYSTEM"
                );
            }
        }
    }

    @Transactional
    public void suspendUser(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UsernameNotFoundException("User not found with ID: " + userId));

        if (user.getRole() == Role.ADMIN) {
            throw new IllegalStateException("The single default Admin account is protected and cannot be suspended or deactivated.");
        }

        suspensionService.suspendAccount(
                SuspendAccountRequest.builder()
                        .accountId(userId)
                        .accountType(Role.CUSTOMER)
                        .reason("Suspended by Administrator")
                        .build(),
                null,
                "ADMIN"
        );
    }

    @Transactional
    public void reinstateUser(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UsernameNotFoundException("User not found with ID: " + userId));

        if (user.getRole() == Role.ADMIN) {
            throw new IllegalStateException("The single default Admin account is protected.");
        }

        suspensionService.reactivateAccount(
                ReactivateAccountRequest.builder()
                        .accountId(userId)
                        .accountType(Role.CUSTOMER)
                        .reason("Reinstated by Administrator")
                        .waiveFee(true)
                        .build(),
                null,
                "ADMIN"
        );
    }

    @Transactional
    public void suspendShop(UUID shopId) {
        Shop shop = shopRepository.findById(shopId)
                .orElseThrow(() -> new ShopNotFoundException("Shop not found with ID: " + shopId));

        suspensionService.suspendAccount(
                SuspendAccountRequest.builder()
                        .accountId(shopId)
                        .accountType(Role.SHOP_OWNER)
                        .reason("Suspended by Administrator")
                        .build(),
                null,
                "ADMIN"
        );
    }

    @Transactional
    public void reinstateShop(UUID shopId) {
        Shop shop = shopRepository.findById(shopId)
                .orElseThrow(() -> new ShopNotFoundException("Shop not found with ID: " + shopId));

        suspensionService.reactivateAccount(
                ReactivateAccountRequest.builder()
                        .accountId(shopId)
                        .accountType(Role.SHOP_OWNER)
                        .reason("Reinstated by Administrator")
                        .waiveFee(true)
                        .build(),
                null,
                "ADMIN"
        );
    }
}

