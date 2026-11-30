package com.queueless.backend.auth;

import com.queueless.backend.auth.dto.*;
import com.queueless.backend.common.InvalidCredentialsException;
import com.queueless.backend.shop.ShopRepository;
import com.queueless.backend.user.AccountStatus;
import com.queueless.backend.user.Role;
import com.queueless.backend.user.User;
import com.queueless.backend.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EmailVerificationValidityTest {

    @Nested
    @DisplayName("User Entity 30-Day Email Verification Validity Checks")
    class UserEntityValidityTests {

        private User user;
        private final Instant now = Instant.parse("2026-11-27T12:00:00Z");

        @BeforeEach
        void setUp() {
            user = User.builder()
                    .id(UUID.randomUUID())
                    .fullName("Test Customer")
                    .email("customer@example.com")
                    .role(Role.CUSTOMER)
                    .accountStatus(AccountStatus.ACTIVE)
                    .build();
        }

        @Test
        @DisplayName("Returns false if emailVerified is false even if timestamp is present")
        void shouldReturnFalseWhenEmailNotVerified() {
            user.setEmailVerified(false);
            user.setEmailVerifiedAt(now.minus(5, ChronoUnit.DAYS));

            assertThat(user.isEmailVerificationValid(now)).isFalse();
        }

        @Test
        @DisplayName("Returns false if emailVerifiedAt timestamp is null")
        void shouldReturnFalseWhenEmailVerifiedAtIsNull() {
            user.setEmailVerified(true);
            user.setEmailVerifiedAt(null);

            assertThat(user.isEmailVerificationValid(now)).isFalse();
        }

        @Test
        @DisplayName("Returns true when verified 1 day ago")
        void shouldReturnTrueWhenVerifiedRecently() {
            user.setEmailVerified(true);
            user.setEmailVerifiedAt(now.minus(1, ChronoUnit.DAYS));

            assertThat(user.isEmailVerificationValid(now)).isTrue();
        }

        @Test
        @DisplayName("Returns true at boundary: verified 29 days and 23 hours ago")
        void shouldReturnTrueAt29Days23HoursBoundary() {
            user.setEmailVerified(true);
            user.setEmailVerifiedAt(now.minus(29, ChronoUnit.DAYS).minus(23, ChronoUnit.HOURS));

            assertThat(user.isEmailVerificationValid(now)).isTrue();
        }

        @Test
        @DisplayName("Returns false at exact 30-day cutoff boundary")
        void shouldReturnFalseAtExact30DayCutoff() {
            user.setEmailVerified(true);
            user.setEmailVerifiedAt(now.minus(30, ChronoUnit.DAYS));

            assertThat(user.isEmailVerificationValid(now)).isFalse();
        }

        @Test
        @DisplayName("Returns false when verified 31 days ago (expired)")
        void shouldReturnFalseWhenVerified31DaysAgo() {
            user.setEmailVerified(true);
            user.setEmailVerifiedAt(now.minus(31, ChronoUnit.DAYS));

            assertThat(user.isEmailVerificationValid(now)).isFalse();
        }
    }

    @Nested
    @DisplayName("AuthService 30-Day Email Verification Login Flow")
    class AuthServiceLoginFlowTests {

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

        private User activeUser;

        @BeforeEach
        void setUp() {
            activeUser = User.builder()
                    .id(UUID.randomUUID())
                    .fullName("Verified User")
                    .email("verified@example.com")
                    .password("encoded_pass")
                    .role(Role.CUSTOMER)
                    .accountStatus(AccountStatus.ACTIVE)
                    .emailVerified(true)
                    .emailVerifiedAt(Instant.now().minus(5, ChronoUnit.DAYS))
                    .build();
        }

        @Test
        @DisplayName("Valid login within 30 days: Authenticates and returns JWT without sending OTP")
        void shouldLoginNormallyWithin30Days() {
            LoginRequest request = new LoginRequest("verified@example.com", "Password123!");

            when(userRepository.findByEmailIgnoreCase("verified@example.com")).thenReturn(Optional.of(activeUser));
            when(jwtService.generateAccessToken(activeUser)).thenReturn("mock-access-token");
            when(jwtService.getRefreshExpirationMs()).thenReturn(604800000L);
            when(refreshTokenRepository.save(any(RefreshToken.class))).thenAnswer(invocation -> invocation.getArgument(0));

            AuthResponse response = authService.login(request);

            verify(authenticationManager).authenticate(any(UsernamePasswordAuthenticationToken.class));
            verify(emailOtpService, never()).generateAndSendOtp(anyString(), any());
            assertThat(response.getStatus()).isEqualTo("SUCCESS");
            assertThat(response.getAccessToken()).isEqualTo("mock-access-token");
        }

        @Test
        @DisplayName("Login after 30 days (expired): Authenticates credentials, sends OTP, and returns EMAIL_VERIFICATION_REQUIRED without JWT")
        void shouldRequireOtpWhenVerificationExpiredAfter30Days() {
            activeUser.setEmailVerifiedAt(Instant.now().minus(35, ChronoUnit.DAYS));
            LoginRequest request = new LoginRequest("verified@example.com", "Password123!");

            when(userRepository.findByEmailIgnoreCase("verified@example.com")).thenReturn(Optional.of(activeUser));
            when(emailOtpService.generateAndSendOtp("verified@example.com", EmailOtpPurpose.CUSTOMER_LOGIN)).thenReturn(60);

            AuthResponse response = authService.login(request);

            verify(authenticationManager).authenticate(any(UsernamePasswordAuthenticationToken.class));
            verify(emailOtpService).generateAndSendOtp("verified@example.com", EmailOtpPurpose.CUSTOMER_LOGIN);
            assertThat(response.getStatus()).isEqualTo("EMAIL_VERIFICATION_REQUIRED");
            assertThat(response.getAccessToken()).isNull();
            assertThat(response.getMessage()).contains("expired");
        }

        @Test
        @DisplayName("Incorrect credentials: Fails authentication and does NOT send an OTP")
        void shouldNotSendOtpOnBadCredentials() {
            LoginRequest request = new LoginRequest("verified@example.com", "WrongPassword");

            when(userRepository.findByEmailIgnoreCase("verified@example.com")).thenReturn(Optional.of(activeUser));
            doThrow(new BadCredentialsException("Bad credentials"))
                    .when(authenticationManager).authenticate(any(UsernamePasswordAuthenticationToken.class));

            assertThatThrownBy(() -> authService.login(request))
                    .isInstanceOf(InvalidCredentialsException.class)
                    .hasMessageContaining("Incorrect password");

            verify(emailOtpService, never()).generateAndSendOtp(anyString(), any());
        }

        @Test
        @DisplayName("OTP verification updates emailVerifiedAt and issues tokens")
        void shouldUpdateEmailVerifiedAtOnOtpVerification() {
            activeUser.setEmailVerifiedAt(Instant.now().minus(40, ChronoUnit.DAYS));
            VerifyEmailOtpRequest request = new VerifyEmailOtpRequest("verified@example.com", "123456", EmailOtpPurpose.CUSTOMER_LOGIN);

            when(userRepository.findByEmailIgnoreCase("verified@example.com")).thenReturn(Optional.of(activeUser));
            when(jwtService.generateAccessToken(activeUser)).thenReturn("new-access-token");
            when(jwtService.getRefreshExpirationMs()).thenReturn(604800000L);
            when(refreshTokenRepository.save(any(RefreshToken.class))).thenAnswer(invocation -> invocation.getArgument(0));

            AuthResponse response = authService.verifyEmailOtp(request);

            verify(emailOtpService).verifyOtp("verified@example.com", "123456", EmailOtpPurpose.CUSTOMER_LOGIN);
            verify(userRepository).save(argThat(user ->
                    user.isEmailVerified() && user.getEmailVerifiedAt() != null &&
                            user.getEmailVerifiedAt().isAfter(Instant.now().minus(5, ChronoUnit.SECONDS))
            ));
            assertThat(response.getStatus()).isEqualTo("SUCCESS");
            assertThat(response.getAccessToken()).isEqualTo("new-access-token");
        }
    }
}
