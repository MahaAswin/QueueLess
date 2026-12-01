package com.queueless.backend.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.queueless.backend.auth.dto.*;
import com.queueless.backend.common.EmailDeliveryException;
import com.queueless.backend.common.InvalidCredentialsException;
import com.queueless.backend.shop.Shop;
import com.queueless.backend.shop.ShopRepository;
import com.queueless.backend.shop.ShopStatus;
import com.queueless.backend.user.AccountStatus;
import com.queueless.backend.user.Role;
import com.queueless.backend.user.User;
import com.queueless.backend.user.UserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.io.PrintWriter;
import java.io.StringWriter;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.Flow;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EmailOtpAndVerificationComprehensiveTest {

    @Nested
    @DisplayName("1. 30-Day Email Verification Boundary & Entity Tests")
    class ValidityBoundaryTests {

        private User user;
        private final Instant fixedNow = Instant.parse("2026-11-27T12:00:00Z");

        @BeforeEach
        void setUp() {
            user = User.builder()
                    .id(UUID.randomUUID())
                    .fullName("Alice Customer")
                    .email("alice@example.com")
                    .role(Role.CUSTOMER)
                    .accountStatus(AccountStatus.ACTIVE)
                    .build();
        }

        @Test
        @DisplayName("Returns false if emailVerified is false")
        void falseWhenNotVerified() {
            user.setEmailVerified(false);
            user.setEmailVerifiedAt(fixedNow.minus(1, ChronoUnit.DAYS));
            assertThat(user.isEmailVerificationValid(fixedNow)).isFalse();
        }

        @Test
        @DisplayName("Returns false if emailVerifiedAt is null")
        void falseWhenTimestampNull() {
            user.setEmailVerified(true);
            user.setEmailVerifiedAt(null);
            assertThat(user.isEmailVerificationValid(fixedNow)).isFalse();
        }

        @Test
        @DisplayName("Returns true when verified 1 hour ago")
        void trueWhenVerifiedRecently() {
            user.setEmailVerified(true);
            user.setEmailVerifiedAt(fixedNow.minus(1, ChronoUnit.HOURS));
            assertThat(user.isEmailVerificationValid(fixedNow)).isTrue();
        }

        @Test
        @DisplayName("Boundary: Returns true just before 30 days (29 days, 23 hours)")
        void trueJustBefore30Days() {
            user.setEmailVerified(true);
            user.setEmailVerifiedAt(fixedNow.minus(29, ChronoUnit.DAYS).minus(23, ChronoUnit.HOURS));
            assertThat(user.isEmailVerificationValid(fixedNow)).isTrue();
        }

        @Test
        @DisplayName("Boundary: Returns false at exactly 30 days")
        void falseAtExactly30Days() {
            user.setEmailVerified(true);
            user.setEmailVerifiedAt(fixedNow.minus(30, ChronoUnit.DAYS));
            assertThat(user.isEmailVerificationValid(fixedNow)).isFalse();
        }

        @Test
        @DisplayName("Boundary: Returns false just after 30 days (30 days, 1 hour)")
        void falseJustAfter30Days() {
            user.setEmailVerified(true);
            user.setEmailVerifiedAt(fixedNow.minus(30, ChronoUnit.DAYS).minus(1, ChronoUnit.HOURS));
            assertThat(user.isEmailVerificationValid(fixedNow)).isFalse();
        }
    }

    @Nested
    @DisplayName("2. Brevo HTTPS Transactional Email API & Template Tests")
    class EmailServiceTests {

        @Mock
        private HttpClient httpClient;

        @Mock
        private HttpResponse<String> httpResponse;

        private EmailService emailService;
        private final ObjectMapper objectMapper = new ObjectMapper();

        @BeforeEach
        void setUp() {
            emailService = new EmailService();
            ReflectionTestUtils.setField(emailService, "httpClient", httpClient);
            ReflectionTestUtils.setField(emailService, "brevoApiUrl", "https://api.brevo.com/v3/smtp/email");
            ReflectionTestUtils.setField(emailService, "brevoApiKey", "xkeysib-test-key-12345");
            ReflectionTestUtils.setField(emailService, "brevoSenderEmail", "queueless.contact@gmail.com");
            ReflectionTestUtils.setField(emailService, "brevoSenderName", "QueueLess");
            ReflectionTestUtils.setField(emailService, "mockMode", false);
        }

        private String readRequestBody(HttpRequest request) {
            StringBuilder sb = new StringBuilder();
            request.bodyPublisher().ifPresent(publisher -> publisher.subscribe(new Flow.Subscriber<>() {
                @Override
                public void onSubscribe(Flow.Subscription subscription) {
                    subscription.request(Long.MAX_VALUE);
                }

                @Override
                public void onNext(ByteBuffer item) {
                    sb.append(StandardCharsets.UTF_8.decode(item));
                }

                @Override
                public void onError(Throwable throwable) {
                }

                @Override
                public void onComplete() {
                }
            }));
            return sb.toString();
        }

        @Test
        @DisplayName("Customer OTP email sends valid Brevo HTTPS API request with required headers and OTP")
        @SuppressWarnings("unchecked")
        void shouldDispatchCustomerLoginEmailViaBrevoHttps() throws Exception {
            when(httpResponse.statusCode()).thenReturn(201);
            when(httpResponse.body()).thenReturn("{\"messageId\":\"<msg-123@brevo.com>\"}");
            when(httpClient.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class))).thenReturn(httpResponse);

            emailService.sendCustomerLoginOtp("customer@test.com", "847291");

            ArgumentCaptor<HttpRequest> captor = ArgumentCaptor.forClass(HttpRequest.class);
            verify(httpClient).send(captor.capture(), any(HttpResponse.BodyHandler.class));

            HttpRequest req = captor.getValue();
            assertThat(req.uri().toString()).isEqualTo("https://api.brevo.com/v3/smtp/email");
            assertThat(req.method()).isEqualTo("POST");
            assertThat(req.headers().firstValue("api-key")).contains("xkeysib-test-key-12345");
            assertThat(req.headers().firstValue("Content-Type")).contains("application/json");
            assertThat(req.headers().firstValue("Accept")).contains("application/json");

            JsonNode body = objectMapper.readTree(readRequestBody(req));
            assertThat(body.path("sender").path("email").asText()).isEqualTo("queueless.contact@gmail.com");
            assertThat(body.path("sender").path("name").asText()).isEqualTo("QueueLess");
            assertThat(body.path("to").get(0).path("email").asText()).isEqualTo("customer@test.com");
            assertThat(body.path("subject").asText()).isEqualTo("Verify your QueueLess account");
            assertThat(body.path("htmlContent").asText()).contains("847291");
        }

        @Test
        @DisplayName("Shop-owner OTP email includes mandatory approval disclaimer and dispatches via Brevo HTTPS API")
        @SuppressWarnings("unchecked")
        void shopOwnerTemplateContainsDisclaimer() throws Exception {
            when(httpResponse.statusCode()).thenReturn(201);
            when(httpResponse.body()).thenReturn("{\"messageId\":\"<msg-456@brevo.com>\"}");
            when(httpClient.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class))).thenReturn(httpResponse);

            emailService.sendShopOwnerOtp("partner@test.com", "582104", true);

            ArgumentCaptor<HttpRequest> captor = ArgumentCaptor.forClass(HttpRequest.class);
            verify(httpClient).send(captor.capture(), any(HttpResponse.BodyHandler.class));

            JsonNode body = objectMapper.readTree(readRequestBody(captor.getValue()));
            assertThat(body.path("to").get(0).path("email").asText()).isEqualTo("partner@test.com");
            assertThat(body.path("subject").asText()).isEqualTo("Verify your QueueLess shop registration");
            assertThat(body.path("htmlContent").asText())
                    .contains("582104")
                    .contains("does not automatically approve or activate your store outlet");
        }

        @Test
        @DisplayName("Diagnostic test email dispatches via Brevo HTTPS API without OTP")
        @SuppressWarnings("unchecked")
        void diagnosticTestEmail() throws Exception {
            when(httpResponse.statusCode()).thenReturn(201);
            when(httpResponse.body()).thenReturn("{\"messageId\":\"<msg-789@brevo.com>\"}");
            when(httpClient.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class))).thenReturn(httpResponse);

            emailService.sendDiagnosticTestEmail("admin@queueless.com");

            verify(httpClient).send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class));
        }

        @Test
        @DisplayName("Missing Brevo API key throws EmailDeliveryException without calling API")
        @SuppressWarnings("unchecked")
        void missingCredentialsThrows() throws Exception {
            ReflectionTestUtils.setField(emailService, "brevoApiKey", "");

            assertThatThrownBy(() -> emailService.sendCustomerLoginOtp("test@test.com", "123456"))
                    .isInstanceOf(EmailDeliveryException.class)
                    .hasMessageContaining("BREVO_API_KEY");
            verify(httpClient, never()).send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class));
        }

        @Test
        @DisplayName("SMTP key (xsmtpsib-*) is rejected before calling Brevo HTTPS API")
        @SuppressWarnings("unchecked")
        void smtpKeyRejectedBeforeCallingHttpsApi() throws Exception {
            ReflectionTestUtils.setField(emailService, "brevoApiKey", "xsmtpsib-wrong-key-type");

            assertThatThrownBy(() -> emailService.sendCustomerLoginOtp("test@test.com", "123456"))
                    .isInstanceOf(EmailDeliveryException.class)
                    .hasMessageContaining("REST API key")
                    .hasMessageNotContaining("xsmtpsib-wrong-key-type");
            verify(httpClient, never()).send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class));
        }

        @Test
        @DisplayName("Brevo 401 invalid API key throws EmailDeliveryException without leaking key")
        @SuppressWarnings("unchecked")
        void invalidApiKeyThrows() throws Exception {
            when(httpResponse.statusCode()).thenReturn(401);
            when(httpResponse.body()).thenReturn("{\"code\":\"unauthorized\",\"message\":\"Key not found\"}");
            when(httpClient.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class))).thenReturn(httpResponse);

            assertThatThrownBy(() -> emailService.sendCustomerLoginOtp("test@test.com", "123456"))
                    .isInstanceOf(EmailDeliveryException.class)
                    .hasMessageContaining("authentication failed")
                    .hasMessageNotContaining("xkeysib-test-key-12345");
        }

        @Test
        @DisplayName("Brevo 400 unverified sender throws EmailDeliveryException")
        @SuppressWarnings("unchecked")
        void rejectedSenderThrows() throws Exception {
            when(httpResponse.statusCode()).thenReturn(400);
            when(httpResponse.body()).thenReturn("{\"code\":\"invalid_parameter\",\"message\":\"Sender email is not verified\"}");
            when(httpClient.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class))).thenReturn(httpResponse);

            assertThatThrownBy(() -> emailService.sendCustomerLoginOtp("test@test.com", "123456"))
                    .isInstanceOf(EmailDeliveryException.class)
                    .hasMessageContaining("HTTP 400")
                    .hasMessageContaining("Sender email is not verified");
        }

        @Test
        @DisplayName("Brevo 429 rate limit throws EmailDeliveryException")
        @SuppressWarnings("unchecked")
        void rateLimitThrows() throws Exception {
            when(httpResponse.statusCode()).thenReturn(429);
            when(httpResponse.body()).thenReturn("{\"code\":\"too_many_requests\",\"message\":\"Rate limit exceeded\"}");
            when(httpClient.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class))).thenReturn(httpResponse);

            assertThatThrownBy(() -> emailService.sendCustomerLoginOtp("test@test.com", "123456"))
                    .isInstanceOf(EmailDeliveryException.class)
                    .hasMessageContaining("rate limit");
        }

        @Test
        @DisplayName("Brevo 500 server error throws EmailDeliveryException")
        @SuppressWarnings("unchecked")
        void serverErrorThrows() throws Exception {
            when(httpResponse.statusCode()).thenReturn(500);
            when(httpResponse.body()).thenReturn("{\"message\":\"Internal error\"}");
            when(httpClient.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class))).thenReturn(httpResponse);

            assertThatThrownBy(() -> emailService.sendCustomerLoginOtp("test@test.com", "123456"))
                    .isInstanceOf(EmailDeliveryException.class)
                    .hasMessageContaining("HTTP 500");
        }

        @Test
        @DisplayName("Brevo HTTPS timeout throws EmailDeliveryException")
        @SuppressWarnings("unchecked")
        void httpTimeoutThrows() throws Exception {
            when(httpClient.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                    .thenThrow(new HttpTimeoutException("request timed out"));

            assertThatThrownBy(() -> emailService.sendCustomerLoginOtp("test@test.com", "123456"))
                    .isInstanceOf(EmailDeliveryException.class)
                    .hasMessageContaining("timed out");
        }
    }

    @Nested
    @DisplayName("3. OTP Security, Hashing, Expiry, and Cooldown Tests")
    class EmailOtpServiceTests {

        @Mock
        private EmailOtpRepository emailOtpRepository;
        @Mock
        private PasswordEncoder passwordEncoder;
        @Mock
        private EmailService emailService;

        @InjectMocks
        private EmailOtpService emailOtpService;

        @Test
        @DisplayName("Generating OTP creates BCrypt hash, invalidates old OTPs, and respects cooldown")
        void generateOtpSuccess() {
            when(emailOtpRepository.findTopByEmailIgnoreCaseAndPurposeAndUsedFalseOrderByCreatedAtDesc(anyString(), any()))
                    .thenReturn(Optional.empty());
            when(passwordEncoder.encode(anyString())).thenReturn("hashed-otp-secret");

            int cooldown = emailOtpService.generateAndSendOtp("test@example.com", EmailOtpPurpose.CUSTOMER_LOGIN);

            assertThat(cooldown).isEqualTo(60);
            verify(emailOtpRepository).invalidatePreviousOtps("test@example.com", EmailOtpPurpose.CUSTOMER_LOGIN);
            verify(emailService).sendCustomerLoginOtp(eq("test@example.com"), anyString());
            verify(emailOtpRepository).save(any(EmailOtp.class));
        }

        @Test
        @DisplayName("Requesting OTP within 60s cooldown throws InvalidCredentialsException with remaining seconds")
        void cooldownThrowsException() {
            EmailOtp activeOtp = EmailOtp.builder()
                    .email("test@example.com")
                    .purpose(EmailOtpPurpose.CUSTOMER_LOGIN)
                    .resendCooldownUntil(Instant.now().plus(42, ChronoUnit.SECONDS))
                    .used(false)
                    .build();

            when(emailOtpRepository.findTopByEmailIgnoreCaseAndPurposeAndUsedFalseOrderByCreatedAtDesc("test@example.com", EmailOtpPurpose.CUSTOMER_LOGIN))
                    .thenReturn(Optional.of(activeOtp));

            assertThatThrownBy(() -> emailOtpService.generateAndSendOtp("test@example.com", EmailOtpPurpose.CUSTOMER_LOGIN))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessageContaining("seconds before requesting a new code");
        }

        @Test
        @DisplayName("Verifying correct OTP marks entity as used")
        void verifyCorrectOtp() {
            EmailOtp otp = EmailOtp.builder()
                    .email("test@example.com")
                    .otpHash("hashed_123456")
                    .expiresAt(Instant.now().plus(4, ChronoUnit.MINUTES))
                    .failedAttempts(0)
                    .used(false)
                    .build();

            when(emailOtpRepository.findTopByEmailIgnoreCaseAndPurposeAndUsedFalseOrderByCreatedAtDesc("test@example.com", EmailOtpPurpose.CUSTOMER_LOGIN))
                    .thenReturn(Optional.of(otp));
            when(passwordEncoder.matches("123456", "hashed_123456")).thenReturn(true);

            boolean result = emailOtpService.verifyOtp("test@example.com", "123456", EmailOtpPurpose.CUSTOMER_LOGIN);

            assertThat(result).isTrue();
            assertThat(otp.isUsed()).isTrue();
            verify(emailOtpRepository).save(otp);
        }

        @Test
        @DisplayName("Verifying incorrect OTP increments failed attempts and returns remaining attempts")
        void verifyIncorrectOtp() {
            EmailOtp otp = EmailOtp.builder()
                    .email("test@example.com")
                    .otpHash("hashed_123456")
                    .expiresAt(Instant.now().plus(4, ChronoUnit.MINUTES))
                    .failedAttempts(1)
                    .used(false)
                    .build();

            when(emailOtpRepository.findTopByEmailIgnoreCaseAndPurposeAndUsedFalseOrderByCreatedAtDesc("test@example.com", EmailOtpPurpose.CUSTOMER_LOGIN))
                    .thenReturn(Optional.of(otp));
            when(passwordEncoder.matches("999999", "hashed_123456")).thenReturn(false);

            assertThatThrownBy(() -> emailOtpService.verifyOtp("test@example.com", "999999", EmailOtpPurpose.CUSTOMER_LOGIN))
                    .isInstanceOf(InvalidCredentialsException.class)
                    .hasMessageContaining("3 attempts remaining");

            assertThat(otp.getFailedAttempts()).isEqualTo(2);
            verify(emailOtpRepository).save(otp);
        }

        @Test
        @DisplayName("5 failed attempts invalidates OTP")
        void fiveFailedAttemptsInvalidatesOtp() {
            EmailOtp otp = EmailOtp.builder()
                    .email("test@example.com")
                    .otpHash("hashed_123456")
                    .expiresAt(Instant.now().plus(4, ChronoUnit.MINUTES))
                    .failedAttempts(4)
                    .used(false)
                    .build();

            when(emailOtpRepository.findTopByEmailIgnoreCaseAndPurposeAndUsedFalseOrderByCreatedAtDesc("test@example.com", EmailOtpPurpose.CUSTOMER_LOGIN))
                    .thenReturn(Optional.of(otp));
            when(passwordEncoder.matches("000000", "hashed_123456")).thenReturn(false);

            assertThatThrownBy(() -> emailOtpService.verifyOtp("test@example.com", "000000", EmailOtpPurpose.CUSTOMER_LOGIN))
                    .isInstanceOf(InvalidCredentialsException.class)
                    .hasMessageContaining("Maximum attempts exceeded");

            assertThat(otp.isUsed()).isTrue();
            verify(emailOtpRepository).save(otp);
        }

        @Test
        @DisplayName("Expired OTP (>5 min) is invalidated and rejected")
        void expiredOtpIsRejected() {
            EmailOtp otp = EmailOtp.builder()
                    .email("test@example.com")
                    .otpHash("hashed_123456")
                    .expiresAt(Instant.now().minus(1, ChronoUnit.MINUTES))
                    .failedAttempts(0)
                    .used(false)
                    .build();

            when(emailOtpRepository.findTopByEmailIgnoreCaseAndPurposeAndUsedFalseOrderByCreatedAtDesc("test@example.com", EmailOtpPurpose.CUSTOMER_LOGIN))
                    .thenReturn(Optional.of(otp));

            assertThatThrownBy(() -> emailOtpService.verifyOtp("test@example.com", "123456", EmailOtpPurpose.CUSTOMER_LOGIN))
                    .isInstanceOf(InvalidCredentialsException.class)
                    .hasMessageContaining("expired");

            assertThat(otp.isUsed()).isTrue();
            verify(emailOtpRepository).save(otp);
        }
    }

    @Nested
    @DisplayName("4. AuthService Login, Shop Owner Status & Verification Renewal")
    class AuthServiceFlowTests {

        @Mock
        private UserRepository userRepository;
        @Mock
        private PasswordEncoder passwordEncoder;
        @Mock
        private JwtService jwtService;
        @Mock
        private RefreshTokenRepository refreshTokenRepository;
        @Mock
        private AuthenticationManager authenticationManager;
        @Mock
        private ShopRepository shopRepository;
        @Mock
        private EmailOtpService emailOtpService;

        @InjectMocks
        private AuthService authService;

        private User verifiedCustomer;
        private User verifiedShopOwner;

        @BeforeEach
        void setUp() {
            verifiedCustomer = User.builder()
                    .id(UUID.randomUUID())
                    .fullName("Customer")
                    .email("customer@example.com")
                    .password("pass")
                    .role(Role.CUSTOMER)
                    .accountStatus(AccountStatus.ACTIVE)
                    .emailVerified(true)
                    .emailVerifiedAt(Instant.now().minus(10, ChronoUnit.DAYS))
                    .build();

            verifiedShopOwner = User.builder()
                    .id(UUID.randomUUID())
                    .fullName("Shop Owner")
                    .email("owner@example.com")
                    .password("pass")
                    .role(Role.SHOP_OWNER)
                    .accountStatus(AccountStatus.ACTIVE)
                    .emailVerified(true)
                    .emailVerifiedAt(Instant.now().minus(10, ChronoUnit.DAYS))
                    .build();
        }

        @Test
        @DisplayName("Customer login within 30 days: Authenticates and returns JWT without sending OTP")
        void customerLoginWithin30Days() {
            LoginRequest req = new LoginRequest("customer@example.com", "pass");
            when(userRepository.findByEmailIgnoreCase("customer@example.com")).thenReturn(Optional.of(verifiedCustomer));
            when(jwtService.generateAccessToken(verifiedCustomer)).thenReturn("access-jwt");
            when(jwtService.getRefreshExpirationMs()).thenReturn(604800000L);
            when(refreshTokenRepository.save(any(RefreshToken.class))).thenAnswer(i -> i.getArgument(0));

            AuthResponse resp = authService.login(req);

            verify(authenticationManager).authenticate(any(UsernamePasswordAuthenticationToken.class));
            verify(emailOtpService, never()).generateAndSendOtp(anyString(), any());
            assertThat(resp.getStatus()).isEqualTo("SUCCESS");
            assertThat(resp.getAccessToken()).isEqualTo("access-jwt");
        }

        @Test
        @DisplayName("Customer login after 30 days: Requires OTP, returns EMAIL_VERIFICATION_REQUIRED, no JWT")
        void customerLoginAfter30Days() {
            verifiedCustomer.setEmailVerifiedAt(Instant.now().minus(35, ChronoUnit.DAYS));
            LoginRequest req = new LoginRequest("customer@example.com", "pass");

            when(userRepository.findByEmailIgnoreCase("customer@example.com")).thenReturn(Optional.of(verifiedCustomer));
            when(emailOtpService.generateAndSendOtp("customer@example.com", EmailOtpPurpose.CUSTOMER_LOGIN)).thenReturn(60);

            AuthResponse resp = authService.login(req);

            verify(authenticationManager).authenticate(any(UsernamePasswordAuthenticationToken.class));
            verify(emailOtpService).generateAndSendOtp("customer@example.com", EmailOtpPurpose.CUSTOMER_LOGIN);
            assertThat(resp.getStatus()).isEqualTo("EMAIL_VERIFICATION_REQUIRED");
            assertThat(resp.getAccessToken()).isNull();
        }

        @Test
        @DisplayName("Shop owner with PENDING shop: returns SHOP_PENDING_APPROVAL without management tokens")
        void pendingShopOwnerLogin() {
            LoginRequest req = new LoginRequest("owner@example.com", "pass");
            Shop pendingShop = Shop.builder().id(UUID.randomUUID()).shopName("Green Grocers").status(ShopStatus.PENDING).build();

            when(userRepository.findByEmailIgnoreCase("owner@example.com")).thenReturn(Optional.of(verifiedShopOwner));
            when(shopRepository.findByOwner(verifiedShopOwner)).thenReturn(List.of(pendingShop));

            AuthResponse resp = authService.login(req);

            assertThat(resp.getStatus()).isEqualTo("SHOP_PENDING_APPROVAL");
            assertThat(resp.getShopStatus()).isEqualTo("PENDING");
            assertThat(resp.getAccessToken()).isNull();
        }

        @Test
        @DisplayName("Shop owner with ACTIVE shop: returns SUCCESS with management tokens")
        void activeShopOwnerLogin() {
            LoginRequest req = new LoginRequest("owner@example.com", "pass");
            Shop activeShop = Shop.builder().id(UUID.randomUUID()).shopName("Green Grocers").status(ShopStatus.ACTIVE).build();

            when(userRepository.findByEmailIgnoreCase("owner@example.com")).thenReturn(Optional.of(verifiedShopOwner));
            when(shopRepository.findByOwner(verifiedShopOwner)).thenReturn(List.of(activeShop));
            when(jwtService.generateAccessToken(verifiedShopOwner)).thenReturn("owner-jwt");
            when(jwtService.getRefreshExpirationMs()).thenReturn(604800000L);
            when(refreshTokenRepository.save(any(RefreshToken.class))).thenAnswer(i -> i.getArgument(0));

            AuthResponse resp = authService.login(req);

            assertThat(resp.getStatus()).isEqualTo("SUCCESS");
            assertThat(resp.getAccessToken()).isEqualTo("owner-jwt");
        }
    }

    @Nested
    @DisplayName("5. Active JWT Session Protection via JwtAuthenticationFilter")
    class JwtFilterSessionExpiryTests {

        @Mock
        private JwtService jwtService;
        @Mock
        private CustomUserDetailsService userDetailsService;
        @Mock
        private UserRepository userRepository;

        @InjectMocks
        private JwtAuthenticationFilter jwtFilter;

        @org.junit.jupiter.api.BeforeEach
        void setUp() {
            SecurityContextHolder.clearContext();
        }

        @org.junit.jupiter.api.AfterEach
        void tearDown() {
            SecurityContextHolder.clearContext();
        }

        @Test
        @DisplayName("Active session with expired 30-day verification is blocked with 401 EMAIL_VERIFICATION_REQUIRED")
        void expiredSessionBlocked() throws Exception {
            org.springframework.mock.web.MockHttpServletRequest request = new org.springframework.mock.web.MockHttpServletRequest();
            org.springframework.mock.web.MockHttpServletResponse response = new org.springframework.mock.web.MockHttpServletResponse();
            org.springframework.mock.web.MockFilterChain filterChain = new org.springframework.mock.web.MockFilterChain();

            request.setMethod("GET");
            request.setRequestURI("/api/orders/my-orders");
            request.addHeader("Authorization", "Bearer expired_session_jwt");

            UserDetails userDetails = mock(UserDetails.class);
            when(jwtService.extractUsername("expired_session_jwt")).thenReturn("user@example.com");
            when(userDetailsService.loadUserByUsername("user@example.com")).thenReturn(userDetails);
            when(jwtService.isTokenValid("expired_session_jwt", userDetails)).thenReturn(true);

            User user = User.builder()
                    .id(UUID.randomUUID())
                    .email("user@example.com")
                    .emailVerified(true)
                    .emailVerifiedAt(Instant.now().minus(35, ChronoUnit.DAYS)) // expired
                    .build();
            when(userRepository.findByEmailIgnoreCase("user@example.com")).thenReturn(Optional.of(user));

            jwtFilter.doFilter(request, response, filterChain);

            assertThat(response.getStatus()).isEqualTo(HttpServletResponse.SC_UNAUTHORIZED);
            assertThat(response.getContentAsString()).contains("EMAIL_VERIFICATION_REQUIRED");
            assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        }

        @Test
        @DisplayName("Active session with valid verification continues filter chain")
        void validSessionContinues() throws Exception {
            org.springframework.mock.web.MockHttpServletRequest request = new org.springframework.mock.web.MockHttpServletRequest();
            org.springframework.mock.web.MockHttpServletResponse response = new org.springframework.mock.web.MockHttpServletResponse();
            org.springframework.mock.web.MockFilterChain filterChain = new org.springframework.mock.web.MockFilterChain();

            request.setMethod("GET");
            request.setRequestURI("/api/orders/my-orders");
            request.addHeader("Authorization", "Bearer valid_jwt");

            UserDetails userDetails = mock(UserDetails.class);
            when(jwtService.extractUsername("valid_jwt")).thenReturn("user@example.com");
            when(userDetailsService.loadUserByUsername("user@example.com")).thenReturn(userDetails);
            when(jwtService.isTokenValid("valid_jwt", userDetails)).thenReturn(true);

            User user = User.builder()
                    .id(UUID.randomUUID())
                    .email("user@example.com")
                    .emailVerified(true)
                    .emailVerifiedAt(Instant.now().minus(5, ChronoUnit.DAYS)) // valid
                    .build();
            when(userRepository.findByEmailIgnoreCase("user@example.com")).thenReturn(Optional.of(user));

            jwtFilter.doFilter(request, response, filterChain);

            assertThat(response.getStatus()).isEqualTo(HttpServletResponse.SC_OK);
            assertThat(SecurityContextHolder.getContext().getAuthentication()).isNotNull();
        }
    }
}
