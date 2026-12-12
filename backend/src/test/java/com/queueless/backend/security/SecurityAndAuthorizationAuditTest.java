package com.queueless.backend.security;

import com.queueless.backend.auth.JwtService;
import com.queueless.backend.order.Order;
import com.queueless.backend.order.OrderRepository;
import com.queueless.backend.order.OrderStatus;
import com.queueless.backend.payment.PaymentRecordStatus;
import com.queueless.backend.shop.Shop;
import com.queueless.backend.shop.ShopCategory;
import com.queueless.backend.shop.ShopRepository;
import com.queueless.backend.shop.ShopStatus;
import com.queueless.backend.user.AccountStatus;
import com.queueless.backend.user.Role;
import com.queueless.backend.user.User;
import com.queueless.backend.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalTime;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Isolated integration security & API audit tests against H2 (PostgreSQL compatibility mode).
 * Does not modify production source code or live Neon database records.
 */
@SpringBootTest
@ActiveProfiles("test")
@Transactional
class SecurityAndAuthorizationAuditTest {

    private MockMvc mockMvc;
    @Autowired private WebApplicationContext webApplicationContext;
    @Autowired private UserRepository userRepository;
    @Autowired private ShopRepository shopRepository;
    @Autowired private OrderRepository orderRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;

    private User customerA;
    private User customerB;
    private User shopOwner;
    private Order customerAOrder;

    private String customerAToken;
    private String customerBToken;
    private String shopOwnerToken;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders
                .webAppContextSetup(webApplicationContext)
                .apply(springSecurity())
                .build();

        customerA = userRepository.save(User.builder()
                .fullName("Customer A")
                .email("audit-custa@test.local")
                .phone("+919000000001")
                .password(passwordEncoder.encode("Secret123!"))
                .role(Role.CUSTOMER)
                .accountStatus(AccountStatus.ACTIVE)
                .emailVerified(true)
                .emailVerifiedAt(Instant.now())
                .build());

        customerB = userRepository.save(User.builder()
                .fullName("Customer B")
                .email("audit-custb@test.local")
                .phone("+919000000002")
                .password(passwordEncoder.encode("Secret123!"))
                .role(Role.CUSTOMER)
                .accountStatus(AccountStatus.ACTIVE)
                .emailVerified(true)
                .emailVerifiedAt(Instant.now())
                .build());

        shopOwner = userRepository.save(User.builder()
                .fullName("Audit Owner")
                .email("audit-owner@test.local")
                .phone("+919000000003")
                .password(passwordEncoder.encode("Secret123!"))
                .role(Role.SHOP_OWNER)
                .accountStatus(AccountStatus.ACTIVE)
                .emailVerified(true)
                .emailVerifiedAt(Instant.now())
                .build());

        Shop shop = shopRepository.save(Shop.builder()
                .owner(shopOwner)
                .shopName("Audit Test Cafe")
                .category(ShopCategory.RESTAURANT)
                .phone("+919000000003")
                .address("123 Test St")
                .city("Coimbatore")
                .openingTime(LocalTime.of(9, 0))
                .closingTime(LocalTime.of(22, 0))
                .status(ShopStatus.ACTIVE)
                .build());

        customerAOrder = orderRepository.save(Order.builder()
                .customer(customerA)
                .shop(shop)
                .totalAmount(new BigDecimal("100.00"))
                .status(OrderStatus.AWAITING_BROKERAGE)
                .customerBrokerageRate(new BigDecimal("0.0050"))
                .customerBrokerageAmount(new BigDecimal("0.50"))
                .customerBrokerageStatus(PaymentRecordStatus.PENDING)
                .shopBrokerageRate(new BigDecimal("0.0100"))
                .shopBrokerageAmount(new BigDecimal("1.00"))
                .shopBrokerageStatus(PaymentRecordStatus.PENDING)
                .build());

        customerAToken = jwtService.generateAccessToken(customerA);
        customerBToken = jwtService.generateAccessToken(customerB);
        shopOwnerToken = jwtService.generateAccessToken(shopOwner);
    }

    @Test
    @DisplayName("SEC-01: Public shop discovery succeeds without JWT")
    void publicShopDiscoveryPermittedWithoutAuth() throws Exception {
        mockMvc.perform(get("/api/shops"))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("SEC-02: Protected endpoints reject missing or malformed JWT with 401")
    void protectedEndpointsRejectMissingOrInvalidJwt() throws Exception {
        mockMvc.perform(get("/api/shops/my"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/shops/my")
                        .header("Authorization", "Bearer invalid.jwt.token"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("SEC-03: Role-based access control blocks CUSTOMER from ADMIN and SHOP_OWNER routes")
    void rbacBlocksCrossRoleAccess() throws Exception {
        mockMvc.perform(get("/api/shops/my")
                        .header("Authorization", "Bearer " + customerAToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/revenue/summary")
                        .header("Authorization", "Bearer " + customerAToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/revenue/summary")
                        .header("Authorization", "Bearer " + shopOwnerToken))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("SQLI-01: Search endpoints safely parameterize SQL injection payloads")
    void searchEndpointsPreventSqlInjection() throws Exception {
        mockMvc.perform(get("/api/shops/search")
                        .param("name", "' OR '1'='1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(get("/api/products/search")
                        .param("name", "'; DROP TABLE users;--"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray());
    }

    @Test
    @DisplayName("IDOR-01: Customer B should NOT be able to view Customer A brokerage status (documents current BOLA gap)")
    void brokerageStatusShouldEnforceOrderOwnership() throws Exception {
        mockMvc.perform(get("/api/payment/brokerage/status/" + customerAOrder.getId())
                        .header("Authorization", "Bearer " + customerBToken))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("VAL-01: Malformed UUID path variable and invalid JSON return 400 without stack trace")
    void malformedInputReturnsSafe400() throws Exception {
        mockMvc.perform(get("/api/shops/not-a-valid-uuid"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"bad-email\",\"password\":\"\"}"))
                .andExpect(status().isBadRequest());
    }
}
