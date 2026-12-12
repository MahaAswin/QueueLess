package com.queueless.backend.auth;

import com.queueless.backend.auth.dto.AuthResponse;
import com.queueless.backend.auth.dto.EmailOtpPurpose;
import com.queueless.backend.auth.dto.GoogleAuthRequest;
import com.queueless.backend.common.InvalidCredentialsException;
import com.queueless.backend.common.InvalidTokenException;
import com.queueless.backend.shop.Shop;
import com.queueless.backend.shop.ShopRepository;
import com.queueless.backend.shop.ShopStatus;
import com.queueless.backend.terms.TermsAcceptanceRepository;
import com.queueless.backend.terms.TermsService;
import com.queueless.backend.user.AccountStatus;
import com.queueless.backend.user.AuthProvider;
import com.queueless.backend.user.Role;
import com.queueless.backend.user.User;
import com.queueless.backend.user.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class GoogleAuthServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private RefreshTokenRepository refreshTokenRepository;
    @Mock private ShopRepository shopRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private JwtService jwtService;
    @Mock private AuthenticationManager authenticationManager;
    @Mock private EmailOtpService emailOtpService;
    @Mock private GoogleTokenVerifierService googleTokenVerifierService;
    @Mock private TermsService termsService;
    @Mock private TermsAcceptanceRepository termsAcceptanceRepository;

    @InjectMocks
    private AuthService authService;

    @Test
    @DisplayName("New Google customer registration enforces OTP verification before issuing JWT")
    void newGoogleCustomerRequiresOtp() {
        var verified = new GoogleTokenVerifierService.VerifiedGoogleUser(
                "google-sub-123", "cust@example.com", true, "New Customer"
        );
        GoogleAuthRequest req = GoogleAuthRequest.builder()
                .idToken("valid-token")
                .role(Role.CUSTOMER)
                .termsAccepted(true)
                .build();

        when(googleTokenVerifierService.verifyRequest(req)).thenReturn(verified);
        when(userRepository.findByGoogleSub("google-sub-123")).thenReturn(Optional.empty());
        when(userRepository.findByEmailIgnoreCase("cust@example.com")).thenReturn(Optional.empty());
        when(passwordEncoder.encode(any())).thenReturn("hashed-pw");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(UUID.randomUUID());
            return u;
        });
        when(emailOtpService.generateAndSendOtp("cust@example.com", EmailOtpPurpose.CUSTOMER_LOGIN)).thenReturn(60);

        AuthResponse res = authService.authenticateWithGoogle(req, "127.0.0.1", "JUnit");

        assertThat(res.getStatus()).isEqualTo("EMAIL_VERIFICATION_REQUIRED");
        assertThat(res.getAccessToken()).isNull();
        assertThat(res.getRole()).isEqualTo(Role.CUSTOMER);
        verify(emailOtpService).generateAndSendOtp("cust@example.com", EmailOtpPurpose.CUSTOMER_LOGIN);
    }

    @Test
    @DisplayName("New Google shop owner registration blocks ADMIN escalation and requires OTP")
    void newGoogleShopOwnerAndRoleEscalationBlocked() {
        var verified = new GoogleTokenVerifierService.VerifiedGoogleUser(
                "google-sub-admin", "hacker@example.com", true, "Admin Attempt"
        );
        GoogleAuthRequest adminReq = GoogleAuthRequest.builder()
                .idToken("valid-token")
                .role(Role.ADMIN)
                .termsAccepted(true)
                .build();

        when(googleTokenVerifierService.verifyRequest(adminReq)).thenReturn(verified);
        when(userRepository.findByGoogleSub("google-sub-admin")).thenReturn(Optional.empty());
        when(userRepository.findByEmailIgnoreCase("hacker@example.com")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> authService.authenticateWithGoogle(adminReq, "127.0.0.1", "JUnit"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("ADMIN");
    }

    @Test
    @DisplayName("Existing verified account preserves role, links googleSub, and issues JWT")
    void existingVerifiedAccountLinksAndIssuesJwt() {
        User existing = User.builder()
                .id(UUID.randomUUID())
                .fullName("Existing Shop Owner")
                .email("owner@shop.com")
                .phone("+919999999999")
                .password("encoded")
                .role(Role.SHOP_OWNER)
                .accountStatus(AccountStatus.ACTIVE)
                .emailVerified(true)
                .emailVerifiedAt(Instant.now())
                .authProvider(AuthProvider.LOCAL)
                .build();

        var verified = new GoogleTokenVerifierService.VerifiedGoogleUser(
                "google-sub-owner", "owner@shop.com", true, "Existing Shop Owner"
        );
        GoogleAuthRequest req = GoogleAuthRequest.builder()
                .idToken("valid-token")
                .role(Role.CUSTOMER) // Attempted different role should be ignored for existing account
                .build();

        when(googleTokenVerifierService.verifyRequest(req)).thenReturn(verified);
        when(userRepository.findByGoogleSub("google-sub-owner")).thenReturn(Optional.empty());
        when(userRepository.findByEmailIgnoreCase("owner@shop.com")).thenReturn(Optional.of(existing));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(shopRepository.findByOwner(existing)).thenReturn(List.of(
                Shop.builder().id(UUID.randomUUID()).shopName("Approved Shop").status(ShopStatus.ACTIVE).build()
        ));
        when(jwtService.generateAccessToken(existing)).thenReturn("ql-jwt-access");
        when(jwtService.getRefreshExpirationMs()).thenReturn(604800000L);
        when(refreshTokenRepository.save(any(RefreshToken.class))).thenAnswer(inv -> inv.getArgument(0));

        AuthResponse res = authService.authenticateWithGoogle(req, "127.0.0.1", "JUnit");

        assertThat(res.getStatus()).isEqualTo("SUCCESS");
        assertThat(res.getAccessToken()).isEqualTo("ql-jwt-access");
        assertThat(existing.getRole()).isEqualTo(Role.SHOP_OWNER);
        assertThat(existing.getGoogleSub()).isEqualTo("google-sub-owner");
        assertThat(existing.getAuthProvider()).isEqualTo(AuthProvider.BOTH);
    }

    @Test
    @DisplayName("Existing unverified account cannot be auto-linked via Google")
    void existingUnverifiedAccountCannotAutoLink() {
        User unverified = User.builder()
                .id(UUID.randomUUID())
                .email("unverified@example.com")
                .role(Role.CUSTOMER)
                .emailVerified(false)
                .build();

        var verified = new GoogleTokenVerifierService.VerifiedGoogleUser(
                "google-sub-999", "unverified@example.com", true, "User"
        );
        GoogleAuthRequest req = GoogleAuthRequest.builder().idToken("valid-token").build();

        when(googleTokenVerifierService.verifyRequest(req)).thenReturn(verified);
        when(userRepository.findByGoogleSub("google-sub-999")).thenReturn(Optional.empty());
        when(userRepository.findByEmailIgnoreCase("unverified@example.com")).thenReturn(Optional.of(unverified));

        assertThatThrownBy(() -> authService.authenticateWithGoogle(req, "127.0.0.1", "JUnit"))
                .isInstanceOf(InvalidCredentialsException.class)
                .hasMessageContaining("unverified");
    }

    @Test
    @DisplayName("Unapproved shop owner remains SHOP_PENDING_APPROVAL after Google sign-in")
    void unapprovedShopOwnerRemainsPending() {
        User owner = User.builder()
                .id(UUID.randomUUID())
                .email("pending@shop.com")
                .role(Role.SHOP_OWNER)
                .accountStatus(AccountStatus.ACTIVE)
                .emailVerified(true)
                .emailVerifiedAt(Instant.now())
                .googleSub("google-sub-pending")
                .build();

        var verified = new GoogleTokenVerifierService.VerifiedGoogleUser(
                "google-sub-pending", "pending@shop.com", true, "Pending Owner"
        );
        GoogleAuthRequest req = GoogleAuthRequest.builder().idToken("valid-token").build();

        when(googleTokenVerifierService.verifyRequest(req)).thenReturn(verified);
        when(userRepository.findByGoogleSub("google-sub-pending")).thenReturn(Optional.of(owner));
        when(shopRepository.findByOwner(owner)).thenReturn(List.of(
                Shop.builder().id(UUID.randomUUID()).shopName("New Outlet").status(ShopStatus.PENDING).build()
        ));

        AuthResponse res = authService.authenticateWithGoogle(req, "127.0.0.1", "JUnit");

        assertThat(res.getStatus()).isEqualTo("SHOP_PENDING_APPROVAL");
        assertThat(res.getAccessToken()).isNull();
    }

    @Test
    @DisplayName("Invalid or expired Google token throws InvalidTokenException")
    void invalidGoogleTokenRejected() {
        GoogleAuthRequest req = GoogleAuthRequest.builder().idToken("expired-or-wrong-aud").build();
        when(googleTokenVerifierService.verifyRequest(req))
                .thenThrow(new InvalidTokenException("Google ID token verification failed"));

        assertThatThrownBy(() -> authService.authenticateWithGoogle(req, "127.0.0.1", "JUnit"))
                .isInstanceOf(InvalidTokenException.class);
        verify(userRepository, never()).save(any());
    }
}
