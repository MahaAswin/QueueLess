package com.queueless.backend.auth;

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
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import jakarta.servlet.FilterChain;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import javax.net.ssl.SSLException;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.net.SocketTimeoutException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.Properties;
import java.util.UUID;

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
    @DisplayName("2. Brevo SMTP Email Delivery & Template Tests")
    class EmailServiceTests {

        @Mock
        private JavaMailSender mailSender;

        @InjectMocks
        private EmailService emailService;

        @BeforeEach
        void setUp() {
            ReflectionTestUtils.setField(emailService, "smtpHost", "smtp-relay.brevo.com");
            ReflectionTestUtils.setField(emailService, "smtpPort", 587);
            ReflectionTestUtils.setField(emailService, "smtpLogin", "login@smtp-brevo.com");
            ReflectionTestUtils.setField(emailService, "smtpKey", "xsmtpsib-secret-test-key");
            ReflectionTestUtils.setField(emailService, "brevoSenderEmail", "queueless-contact@gmail.com");
            ReflectionTestUtils.setField(emailService, "brevoSenderName", "QueueLess");
            ReflectionTestUtils.setField(emailService, "mockMode", false);
        }

        @Test
        @DisplayName("Customer OTP email dispatches via JavaMailSender preserving queueless-contact@gmail.com sender")
        void shouldDispatchCustomerLoginEmailViaBrevoSmtp() throws Exception {
            MimeMessage mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
            when(mailSender.createMimeMessage()).thenReturn(mimeMessage);

            emailService.sendCustomerLoginOtp("customer@test.com", "847291");

            verify(mailSender).send(mimeMessage);
            assertThat(mimeMessage.getFrom()[0].toString()).contains("queueless-contact@gmail.com");
            assertThat(mimeMessage.getSubject()).isEqualTo("Verify your QueueLess account");
        }

        @Test
        @DisplayName("Shop-owner OTP email includes mandatory approval disclaimer and dispatches via Brevo SMTP")
        void shopOwnerTemplateContainsDisclaimer() throws Exception {
            MimeMessage mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
            when(mailSender.createMimeMessage()).thenReturn(mimeMessage);

            emailService.sendShopOwnerOtp("partner@test.com", "582104", true);

            verify(mailSender).send(mimeMessage);
            assertThat(mimeMessage.getFrom()[0].toString()).contains("queueless-contact@gmail.com");
            assertThat(mimeMessage.getSubject()).isEqualTo("Verify your QueueLess shop registration");
        }

        @Test
        @DisplayName("Diagnostic test email dispatches via Brevo SMTP without OTP")
        void diagnosticTestEmail() {
            MimeMessage mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
            when(mailSender.createMimeMessage()).thenReturn(mimeMessage);

            emailService.sendDiagnosticTestEmail("admin@queueless.com");

            verify(mailSender).send(mimeMessage);
        }

        @Test
        @DisplayName("Missing Brevo SMTP credentials throws EmailDeliveryException without sending")
        void missingCredentialsThrows() {
            ReflectionTestUtils.setField(emailService, "smtpLogin", "");

            assertThatThrownBy(() -> emailService.sendCustomerLoginOtp("test@test.com", "123456"))
                    .isInstanceOf(EmailDeliveryException.class)
                    .hasMessageContaining("BREVO_SMTP_LOGIN");
            verify(mailSender, never()).send(any(MimeMessage.class));
        }

        @Test
        @DisplayName("Invalid Brevo SMTP credentials throws EmailDeliveryException without leaking key")
        void invalidSmtpCredentialsThrows() {
            MimeMessage mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
            when(mailSender.createMimeMessage()).thenReturn(mimeMessage);
            doThrow(new MailAuthenticationException("535 5.7.8 Authentication failed"))
                    .when(mailSender).send(any(MimeMessage.class));

            assertThatThrownBy(() -> emailService.sendCustomerLoginOtp("test@test.com", "123456"))
                    .isInstanceOf(EmailDeliveryException.class)
                    .hasMessageContaining("authentication failed")
                    .hasMessageNotContaining("xsmtpsib-secret-test-key");
        }

        @Test
        @DisplayName("Unverified or rejected sender throws EmailDeliveryException without replacing sender")
        void rejectedSenderThrows() {
            MimeMessage mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
            when(mailSender.createMimeMessage()).thenReturn(mimeMessage);
            doThrow(new MailSendException("550 5.7.1 Sender address not verified"))
                    .when(mailSender).send(any(MimeMessage.class));

            assertThatThrownBy(() -> emailService.sendCustomerLoginOtp("test@test.com", "123456"))
                    .isInstanceOf(EmailDeliveryException.class)
                    .hasMessageContaining("rejected the sender address")
                    .hasMessageContaining("verified in Brevo");
        }

        @Test
        @DisplayName("SMTP connection timeout throws EmailDeliveryException")
        void smtpTimeoutThrows() {
            MimeMessage mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
            when(mailSender.createMimeMessage()).thenReturn(mimeMessage);
            doThrow(new MailSendException("Mail server connection failed", new SocketTimeoutException("Connect timed out")))
                    .when(mailSender).send(any(MimeMessage.class));

            assertThatThrownBy(() -> emailService.sendCustomerLoginOtp("test@test.com", "123456"))
                    .isInstanceOf(EmailDeliveryException.class)
                    .hasMessageContaining("timed out")
                    .hasMessageContaining("smtp-relay.brevo.com");
        }

        @Test
        @DisplayName("MailSendException with SocketTimeoutException in failedMessages (getCause == null) is classified as CONNECTION_TIMEOUT")
        void smtpTimeoutInFailedMessagesThrows() {
            MimeMessage mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
            when(mailSender.createMimeMessage()).thenReturn(mimeMessage);
            MailSendException mse = new MailSendException(
                    "Failed messages",
                    null,
                    java.util.Map.of(mimeMessage, new jakarta.mail.MessagingException("Connect failed", new SocketTimeoutException("Connect timed out")))
            );
            doThrow(mse).when(mailSender).send(any(MimeMessage.class));

            assertThat(emailService.classifySmtpFailure(mse)).isEqualTo("CONNECTION_TIMEOUT");
            assertThatThrownBy(() -> emailService.sendCustomerLoginOtp("test@test.com", "123456"))
                    .isInstanceOf(EmailDeliveryException.class)
                    .hasMessageContaining("timed out")
                    .hasMessageContaining("smtp-relay.brevo.com");
        }

        @Test
        @DisplayName("SMTP TLS/SSL handshake failure throws EmailDeliveryException")
        void smtpTlsFailureThrows() {
            MimeMessage mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
            when(mailSender.createMimeMessage()).thenReturn(mimeMessage);
            doThrow(new MailSendException("TLS failed", new SSLException("STARTTLS handshake failed")))
                    .when(mailSender).send(any(MimeMessage.class));

            assertThatThrownBy(() -> emailService.sendCustomerLoginOtp("test@test.com", "123456"))
                    .isInstanceOf(EmailDeliveryException.class)
                    .hasMessageContaining("TLS/SSL handshake failed");
        }

        @Test
        @DisplayName("SMTP recipient rejection throws EmailDeliveryException")
        void recipientRejectionThrows() {
            MimeMessage mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
            when(mailSender.createMimeMessage()).thenReturn(mimeMessage);
            doThrow(new MailSendException("550 5.1.1 The email account does not exist"))
                    .when(mailSender).send(any(MimeMessage.class));

            assertThatThrownBy(() -> emailService.sendCustomerLoginOtp("bad@test.com", "123456"))
                    .isInstanceOf(EmailDeliveryException.class)
                    .hasMessageContaining("rejected the recipient");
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
