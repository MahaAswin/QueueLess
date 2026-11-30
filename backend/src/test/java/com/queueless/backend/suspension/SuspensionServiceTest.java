package com.queueless.backend.suspension;

import com.queueless.backend.audit.AdminAuditLogRepository;
import com.queueless.backend.notification.NotificationService;
import com.queueless.backend.policy.PolicyConfigurationRepository;
import com.queueless.backend.shop.Shop;
import com.queueless.backend.shop.ShopRepository;
import com.queueless.backend.shop.ShopStatus;
import com.queueless.backend.suspension.dto.PermanentBanRequest;
import com.queueless.backend.suspension.dto.ReactivateAccountRequest;
import com.queueless.backend.suspension.dto.SuspendAccountRequest;
import com.queueless.backend.suspension.dto.SuspensionRecordResponse;
import com.queueless.backend.user.AccountStatus;
import com.queueless.backend.user.Role;
import com.queueless.backend.user.User;
import com.queueless.backend.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SuspensionServiceTest {

    @Mock
    private SuspensionRecordRepository suspensionRecordRepository;
    @Mock
    private PolicyConfigurationRepository policyConfigurationRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private ShopRepository shopRepository;
    @Mock
    private NotificationService notificationService;
    @Mock
    private AdminAuditLogRepository auditLogRepository;

    @InjectMocks
    private SuspensionService suspensionService;

    private User testUser;
    private Shop testShop;
    private final UUID adminId = UUID.randomUUID();
    private final String adminEmail = "admin@queueless.com";

    @BeforeEach
    void setUp() {
        testUser = User.builder()
                .id(UUID.randomUUID())
                .fullName("Test Customer")
                .email("customer@test.com")
                .phone("9876543210")
                .role(Role.CUSTOMER)
                .accountStatus(AccountStatus.ACTIVE)
                .suspensionCount(0)
                .build();

        testShop = Shop.builder()
                .id(UUID.randomUUID())
                .shopName("Test Bakery")
                .status(ShopStatus.ACTIVE)
                .suspensionCount(0)
                .owner(testUser)
                .build();
    }

    @Test
    @DisplayName("1. First suspension calculation: Exactly Base Fee")
    void firstSuspensionFeeCalculation() {
        BigDecimal base = new BigDecimal("500.00");
        BigDecimal calculated = suspensionService.calculateRecoveryFee(Role.CUSTOMER, 1, base);
        assertThat(calculated).isEqualByComparingTo("500.00");
    }

    @Test
    @DisplayName("2. Second suspension calculation: Base Fee + 10% (Base * 1.10)")
    void secondSuspension10PercentCalculation() {
        BigDecimal base = new BigDecimal("500.00");
        BigDecimal calculated = suspensionService.calculateRecoveryFee(Role.CUSTOMER, 2, base);
        assertThat(calculated).isEqualByComparingTo("550.00");
    }

    @Test
    @DisplayName("3. Third suspension calculation: Base Fee + 20% (Base * 1.20)")
    void thirdSuspension20PercentCalculation() {
        BigDecimal base = new BigDecimal("500.00");
        BigDecimal calculated = suspensionService.calculateRecoveryFee(Role.CUSTOMER, 3, base);
        assertThat(calculated).isEqualByComparingTo("600.00");
    }

    @Test
    @DisplayName("4. Fourth suspension escalation: Permanent Ban and Zero Recovery Fee")
    void fourthSuspensionPermanentBan() {
        BigDecimal base = new BigDecimal("500.00");
        BigDecimal calculated = suspensionService.calculateRecoveryFee(Role.CUSTOMER, 4, base);
        assertThat(calculated).isEqualByComparingTo("0.00");
    }

    @Test
    @DisplayName("5. Progressive suspension flow: 1st through 4th escalation on User entity")
    void progressiveSuspensionCustomerFlow() {
        when(userRepository.findById(testUser.getId())).thenReturn(Optional.of(testUser));
        when(suspensionRecordRepository.save(any(SuspensionRecord.class))).thenAnswer(i -> i.getArgument(0));

        // 1st Suspension
        SuspendAccountRequest req1 = SuspendAccountRequest.builder()
                .accountId(testUser.getId())
                .accountType(Role.CUSTOMER)
                .reason("First offense: failed pickup")
                .build();
        SuspensionRecordResponse res1 = suspensionService.suspendAccount(req1, adminId, adminEmail);
        assertThat(res1.getSuspensionCount()).isEqualTo(1);
        assertThat(res1.getCalculatedRecoveryAmount()).isEqualByComparingTo("500.00");
        assertThat(testUser.getAccountStatus()).isEqualTo(AccountStatus.SUSPENDED);

        // 2nd Suspension
        testUser.setAccountStatus(AccountStatus.ACTIVE); // simulate previous reactivation
        SuspensionRecordResponse res2 = suspensionService.suspendAccount(req1, adminId, adminEmail);
        assertThat(res2.getSuspensionCount()).isEqualTo(2);
        assertThat(res2.getCalculatedRecoveryAmount()).isEqualByComparingTo("550.00");

        // 3rd Suspension
        testUser.setAccountStatus(AccountStatus.ACTIVE);
        SuspensionRecordResponse res3 = suspensionService.suspendAccount(req1, adminId, adminEmail);
        assertThat(res3.getSuspensionCount()).isEqualTo(3);
        assertThat(res3.getCalculatedRecoveryAmount()).isEqualByComparingTo("600.00");

        // 4th Suspension -> Escalates to PERMANENT_BAN
        testUser.setAccountStatus(AccountStatus.ACTIVE);
        SuspensionRecordResponse res4 = suspensionService.suspendAccount(req1, adminId, adminEmail);
        assertThat(res4.getSuspensionCount()).isEqualTo(4);
        assertThat(res4.getReactivationStatus()).isEqualTo(ReactivationStatus.PERMANENTLY_BANNED);
        assertThat(testUser.getAccountStatus()).isEqualTo(AccountStatus.PERMANENTLY_BANNED);
    }

    @Test
    @DisplayName("6. Customer and Shop suspension counts remain completely independent")
    void customerAndShopCountsRemainIndependent() {
        testUser.setSuspensionCount(2);
        testShop.setSuspensionCount(0);

        when(shopRepository.findById(testShop.getId())).thenReturn(Optional.of(testShop));
        when(suspensionRecordRepository.save(any(SuspensionRecord.class))).thenAnswer(i -> i.getArgument(0));

        SuspendAccountRequest shopReq = SuspendAccountRequest.builder()
                .accountId(testShop.getId())
                .accountType(Role.SHOP_OWNER)
                .reason("Shop late opening")
                .build();

        SuspensionRecordResponse shopRes = suspensionService.suspendAccount(shopReq, adminId, adminEmail);
        assertThat(shopRes.getSuspensionCount()).isEqualTo(1);
        assertThat(shopRes.getCalculatedRecoveryAmount()).isEqualByComparingTo("1000.00");
        assertThat(testUser.getSuspensionCount()).isEqualTo(2); // unchanged
    }

    @Test
    @DisplayName("7. Reactivation does NOT reset suspension count")
    void reactivationDoesNotResetCount() {
        testUser.setSuspensionCount(2);
        testUser.setAccountStatus(AccountStatus.SUSPENDED);

        SuspensionRecord activeRecord = SuspensionRecord.builder()
                .id(UUID.randomUUID())
                .accountId(testUser.getId())
                .accountType(Role.CUSTOMER)
                .suspensionCount(2)
                .calculatedRecoveryAmount(new BigDecimal("550.00"))
                .paymentStatus(PaymentStatus.PAID)
                .reactivationStatus(ReactivationStatus.SUSPENDED)
                .build();

        when(suspensionRecordRepository.findTopByAccountIdOrderByCreatedAtDesc(testUser.getId()))
                .thenReturn(Optional.of(activeRecord));
        when(suspensionRecordRepository.save(any(SuspensionRecord.class))).thenAnswer(i -> i.getArgument(0));
        when(userRepository.findById(testUser.getId())).thenReturn(Optional.of(testUser));

        ReactivateAccountRequest reactReq = ReactivateAccountRequest.builder()
                .accountId(testUser.getId())
                .accountType(Role.CUSTOMER)
                .reason("Paid recovery fee")
                .waiveFee(false)
                .build();

        SuspensionRecordResponse reactRes = suspensionService.reactivateAccount(reactReq, adminId, adminEmail);
        assertThat(reactRes.getReactivationStatus()).isEqualTo(ReactivationStatus.REACTIVATED);
        assertThat(testUser.getAccountStatus()).isEqualTo(AccountStatus.ACTIVE);
        assertThat(testUser.getSuspensionCount()).isEqualTo(2); // must remain 2
    }

    @Test
    @DisplayName("8. Permanently banned account cannot be reactivated through payment or waiver")
    void permanentBanCannotBeReactivated() {
        testUser.setAccountStatus(AccountStatus.PERMANENTLY_BANNED);

        SuspensionRecord bannedRecord = SuspensionRecord.builder()
                .id(UUID.randomUUID())
                .accountId(testUser.getId())
                .reactivationStatus(ReactivationStatus.PERMANENTLY_BANNED)
                .build();

        when(suspensionRecordRepository.findTopByAccountIdOrderByCreatedAtDesc(testUser.getId()))
                .thenReturn(Optional.of(bannedRecord));

        ReactivateAccountRequest reactReq = ReactivateAccountRequest.builder()
                .accountId(testUser.getId())
                .accountType(Role.CUSTOMER)
                .reason("Attempting reactivation")
                .waiveFee(true)
                .build();

        assertThatThrownBy(() -> suspensionService.reactivateAccount(reactReq, adminId, adminEmail))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Permanently banned accounts cannot be reactivated");
    }

    @Test
    @DisplayName("9. Explicit permanent ban sets status immediately and disables recovery fee")
    void explicitPermanentBanAction() {
        when(userRepository.findById(testUser.getId())).thenReturn(Optional.of(testUser));
        when(suspensionRecordRepository.save(any(SuspensionRecord.class))).thenAnswer(i -> i.getArgument(0));

        PermanentBanRequest banReq = PermanentBanRequest.builder()
                .accountId(testUser.getId())
                .accountType(Role.CUSTOMER)
                .reason("Severe fraudulent activity detected")
                .build();

        SuspensionRecordResponse banRes = suspensionService.permanentlyBanAccount(banReq, adminId, adminEmail);
        assertThat(banRes.getReactivationStatus()).isEqualTo(ReactivationStatus.PERMANENTLY_BANNED);
        assertThat(banRes.getCalculatedRecoveryAmount()).isEqualByComparingTo("0.00");
        assertThat(testUser.getAccountStatus()).isEqualTo(AccountStatus.PERMANENTLY_BANNED);
    }
}
