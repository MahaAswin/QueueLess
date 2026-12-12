package com.queueless.backend.auth;

import com.queueless.backend.auth.dto.AuthResponse;
import com.queueless.backend.auth.dto.EmailOtpPurpose;
import com.queueless.backend.auth.dto.GoogleAuthRequest;
import com.queueless.backend.auth.dto.LoginRequest;
import com.queueless.backend.auth.dto.RefreshTokenRequest;
import com.queueless.backend.auth.dto.RegisterRequest;
import com.queueless.backend.auth.dto.ResendEmailOtpRequest;
import com.queueless.backend.auth.dto.SendRegistrationOtpRequest;
import com.queueless.backend.auth.dto.UserResponse;
import com.queueless.backend.auth.dto.VerifyEmailOtpRequest;
import com.queueless.backend.common.AccountSuspendedException;
import com.queueless.backend.common.InvalidCredentialsException;
import com.queueless.backend.common.InvalidTokenException;
import com.queueless.backend.common.UserAlreadyExistsException;
import com.queueless.backend.shop.Shop;
import com.queueless.backend.shop.ShopRepository;
import com.queueless.backend.shop.ShopStatus;
import com.queueless.backend.user.AccountStatus;
import com.queueless.backend.user.AuthProvider;
import com.queueless.backend.user.Role;
import com.queueless.backend.user.User;
import com.queueless.backend.user.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final ShopRepository shopRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthenticationManager authenticationManager;
    private final EmailOtpService emailOtpService;
    private final GoogleTokenVerifierService googleTokenVerifierService;
    private final com.queueless.backend.terms.TermsService termsService;
    private final com.queueless.backend.terms.TermsAcceptanceRepository termsAcceptanceRepository;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        return register(request, null, null);
    }

    @Transactional
    public AuthResponse register(RegisterRequest request, String ipAddress, String userAgent) {
        if (request.getRole() != Role.CUSTOMER && request.getRole() != Role.SHOP_OWNER) {
            throw new IllegalArgumentException("Public registration is restricted to CUSTOMER and SHOP_OWNER accounts only. Direct ADMIN registration is strictly prohibited.");
        }

        if (Boolean.FALSE.equals(request.getTermsAccepted())) {
            throw new IllegalArgumentException("You must review and accept the Terms & Conditions and Privacy Policy before registering.");
        }

        if (userRepository.existsByEmailIgnoreCase(request.getEmail().trim().toLowerCase())) {
            throw new UserAlreadyExistsException("User with email " + request.getEmail() + " already exists");
        }

        if (userRepository.existsByPhone(request.getPhone().trim())) {
            throw new UserAlreadyExistsException("User with phone number " + request.getPhone() + " already exists");
        }

        int termsVersion = 1;
        java.util.UUID termsId = null;
        try {
            var currentTerms = termsService.getCurrentTerms(request.getRole());
            if (currentTerms != null) {
                termsVersion = currentTerms.getVersionNumber();
                termsId = currentTerms.getId();
            }
        } catch (Exception ignored) {}

        java.time.Instant acceptedAt = java.time.Instant.now();

        User user = User.builder()
                .fullName(request.getFullName().trim())
                .email(request.getEmail().trim().toLowerCase())
                .phone(request.getPhone().trim())
                .password(passwordEncoder.encode(request.getPassword()))
                .role(request.getRole())
                .accountStatus(AccountStatus.ACTIVE)
                .emailVerified(false)
                .emailVerifiedAt(null)
                .termsAcceptedVersion(String.valueOf(termsVersion))
                .termsAcceptedAt(acceptedAt)
                .build();

        User savedUser = userRepository.save(user);

        if (termsId != null) {
            termsAcceptanceRepository.save(com.queueless.backend.terms.TermsAcceptance.builder()
                    .userId(savedUser.getId())
                    .targetRole(savedUser.getRole())
                    .termsId(termsId)
                    .termsVersion(termsVersion)
                    .acceptedAt(acceptedAt)
                    .ipAddress(ipAddress)
                    .userAgent(userAgent)
                    .build());
        }

        // For new accounts, generate and dispatch verification OTP immediately
        EmailOtpPurpose purpose = savedUser.getRole() == Role.SHOP_OWNER
                ? EmailOtpPurpose.SHOP_OWNER_LOGIN
                : EmailOtpPurpose.CUSTOMER_LOGIN;
        int cooldown = emailOtpService.generateAndSendOtp(savedUser.getEmail(), purpose);

        return AuthResponse.builder()
                .status("EMAIL_VERIFICATION_REQUIRED")
                .email(savedUser.getEmail())
                .maskedEmail(EmailService.maskEmail(savedUser.getEmail()))
                .role(savedUser.getRole())
                .cooldownSeconds(cooldown)
                .user(UserResponse.fromEntity(savedUser))
                .message("Account created. Please verify your email address to sign in.")
                .build();
    }

    @Transactional
    public AuthResponse login(LoginRequest request) {
        String cleanEmail = request.getEmail().trim().toLowerCase();

        User user = userRepository.findByEmailIgnoreCase(cleanEmail)
                .orElseThrow(() -> new InvalidCredentialsException("No account found with this email address. Please check your email or create an account."));

        if (user.getAccountStatus() == AccountStatus.PERMANENTLY_BANNED) {
            return AuthResponse.builder()
                    .status("PERMANENTLY_BANNED")
                    .email(user.getEmail())
                    .role(user.getRole())
                    .message("This account has been permanently banned due to reaching 4 suspensions. Reactivation is not permitted.")
                    .build();
        }

        if (user.getAccountStatus() == AccountStatus.SUSPENDED) {
            return AuthResponse.builder()
                    .status("SUSPENDED")
                    .email(user.getEmail())
                    .role(user.getRole())
                    .message("Account is currently suspended. Please review terms and pay the recovery fee to reactivate.")
                    .build();
        }

        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(cleanEmail, request.getPassword())
            );
        } catch (BadCredentialsException ex) {
            throw new InvalidCredentialsException("Incorrect password. Please verify your password and try again.");
        }

        // Check 30-Day Email Verification Status
        if (!user.isEmailVerificationValid()) {
            EmailOtpPurpose purpose = (user.getRole() == Role.SHOP_OWNER)
                    ? EmailOtpPurpose.SHOP_OWNER_LOGIN
                    : EmailOtpPurpose.CUSTOMER_LOGIN;

            int cooldown = emailOtpService.generateAndSendOtp(cleanEmail, purpose);

            String message = (user.getEmailVerifiedAt() == null)
                    ? "Email verification is required before you can sign in. A 6-digit verification code has been sent to your email."
                    : "Your 30-day email verification has expired. A fresh 6-digit verification code has been sent to your email.";

            return AuthResponse.builder()
                    .status("EMAIL_VERIFICATION_REQUIRED")
                    .email(cleanEmail)
                    .maskedEmail(EmailService.maskEmail(cleanEmail))
                    .role(user.getRole())
                    .cooldownSeconds(cooldown)
                    .message(message)
                    .build();
        }

        // For verified Shop Owners: Check shop approval status
        if (user.getRole() == Role.SHOP_OWNER) {
            List<Shop> shops = shopRepository.findByOwner(user);
            if (!shops.isEmpty()) {
                boolean hasActive = shops.stream().anyMatch(s -> s.getStatus() == ShopStatus.ACTIVE);
                if (!hasActive) {
                    boolean hasPending = shops.stream().anyMatch(s -> s.getStatus() == ShopStatus.PENDING);
                    if (hasPending) {
                        Shop pendingShop = shops.stream().filter(s -> s.getStatus() == ShopStatus.PENDING).findFirst().get();
                        return AuthResponse.builder()
                                .status("SHOP_PENDING_APPROVAL")
                                .email(cleanEmail)
                                .maskedEmail(EmailService.maskEmail(cleanEmail))
                                .role(Role.SHOP_OWNER)
                                .shopStatus("PENDING")
                                .shopName(pendingShop.getShopName())
                                .message("Your shop outlet registration is currently under review by QueueLess administration. Access will be granted once approved.")
                                .build();
                    }

                    boolean hasRejected = shops.stream().anyMatch(s -> s.getStatus() == ShopStatus.INACTIVE);
                    if (hasRejected) {
                        Shop rejectedShop = shops.stream().filter(s -> s.getStatus() == ShopStatus.INACTIVE).findFirst().get();
                        return AuthResponse.builder()
                                .status("SHOP_REJECTED")
                                .email(cleanEmail)
                                .maskedEmail(EmailService.maskEmail(cleanEmail))
                                .role(Role.SHOP_OWNER)
                                .shopStatus("INACTIVE")
                                .shopName(rejectedShop.getShopName())
                                .message("Your shop outlet registration was not approved. Please contact support or re-apply with updated business proofs.")
                                .build();
                    }
                }
            }
        }

        // Credentials valid, email verified, and approved: issue JWT tokens
        refreshTokenRepository.revokeAllUserTokens(user);

        String accessToken = jwtService.generateAccessToken(user);
        RefreshToken refreshToken = createRefreshToken(user);

        return AuthResponse.builder()
                .status("SUCCESS")
                .accessToken(accessToken)
                .refreshToken(refreshToken.getToken())
                .user(UserResponse.fromEntity(user))
                .build();
    }

    @Transactional
    public AuthResponse verifyEmailOtp(VerifyEmailOtpRequest request) {
        String cleanEmail = request.getEmail().trim().toLowerCase();

        // 1. Verify OTP atomically
        emailOtpService.verifyOtp(cleanEmail, request.getOtp(), request.getPurpose());

        // 2. Mark email verified and reset 30-day verification validity period to NOW
        User user = userRepository.findByEmailIgnoreCase(cleanEmail).orElse(null);
        if (user != null) {
            user.setEmailVerified(true);
            user.setEmailVerifiedAt(Instant.now());
            userRepository.save(user);
        }

        // 3. Handle Flow-Specific Completion
        if (request.getPurpose() == EmailOtpPurpose.CUSTOMER_LOGIN) {
            if (user == null) {
                throw new InvalidCredentialsException("No user account found for email: " + cleanEmail);
            }
            refreshTokenRepository.revokeAllUserTokens(user);
            String accessToken = jwtService.generateAccessToken(user);
            RefreshToken refreshToken = createRefreshToken(user);

            return AuthResponse.builder()
                    .status("SUCCESS")
                    .accessToken(accessToken)
                    .refreshToken(refreshToken.getToken())
                    .user(UserResponse.fromEntity(user))
                    .message("Email verified successfully. Welcome to QueueLess!")
                    .build();
        }

        if (request.getPurpose() == EmailOtpPurpose.SHOP_OWNER_LOGIN) {
            if (user == null) {
                throw new InvalidCredentialsException("No shop owner account found for email: " + cleanEmail);
            }

            // Check shop approval status
            List<Shop> shops = shopRepository.findByOwner(user);
            if (!shops.isEmpty()) {
                boolean hasActive = shops.stream().anyMatch(s -> s.getStatus() == ShopStatus.ACTIVE);
                if (!hasActive) {
                    boolean hasPending = shops.stream().anyMatch(s -> s.getStatus() == ShopStatus.PENDING);
                    if (hasPending) {
                        Shop pendingShop = shops.stream().filter(s -> s.getStatus() == ShopStatus.PENDING).findFirst().get();
                        return AuthResponse.builder()
                                .status("SHOP_PENDING_APPROVAL")
                                .email(cleanEmail)
                                .maskedEmail(EmailService.maskEmail(cleanEmail))
                                .role(Role.SHOP_OWNER)
                                .shopStatus("PENDING")
                                .shopName(pendingShop.getShopName())
                                .message("Email verified! Your shop registration is currently under review by QueueLess administration.")
                                .build();
                    }

                    Shop inactiveShop = shops.get(0);
                    return AuthResponse.builder()
                            .status("SHOP_REJECTED")
                            .email(cleanEmail)
                            .maskedEmail(EmailService.maskEmail(cleanEmail))
                            .role(Role.SHOP_OWNER)
                            .shopStatus("INACTIVE")
                            .shopName(inactiveShop.getShopName())
                            .message("Email verified! However, your shop registration was not approved. Please contact support.")
                            .build();
                }
            }

            // Approved or registering first shop: Issue management tokens
            refreshTokenRepository.revokeAllUserTokens(user);
            String accessToken = jwtService.generateAccessToken(user);
            RefreshToken refreshToken = createRefreshToken(user);

            return AuthResponse.builder()
                    .status("SUCCESS")
                    .accessToken(accessToken)
                    .refreshToken(refreshToken.getToken())
                    .user(UserResponse.fromEntity(user))
                    .message("Email verified successfully.")
                    .build();
        }

        // SHOP_REGISTRATION purpose:
        return AuthResponse.builder()
                .status("VERIFIED")
                .email(cleanEmail)
                .maskedEmail(EmailService.maskEmail(cleanEmail))
                .message("Owner email verified successfully. You may now continue with KYC document uploads.")
                .build();
    }

    @Transactional
    public AuthResponse resendEmailOtp(ResendEmailOtpRequest request) {
        String cleanEmail = request.getEmail().trim().toLowerCase();

        // If login purpose, verify user exists
        if (request.getPurpose() != EmailOtpPurpose.SHOP_REGISTRATION) {
            userRepository.findByEmailIgnoreCase(cleanEmail)
                    .orElseThrow(() -> new InvalidCredentialsException("No account found with this email address."));
        }

        int cooldown = emailOtpService.generateAndSendOtp(cleanEmail, request.getPurpose());

        return AuthResponse.builder()
                .status("OTP_SENT")
                .email(cleanEmail)
                .maskedEmail(EmailService.maskEmail(cleanEmail))
                .cooldownSeconds(cooldown)
                .message("A new 6-digit verification code has been sent to your email.")
                .build();
    }

    @Transactional
    public AuthResponse sendRegistrationOtp(SendRegistrationOtpRequest request) {
        String cleanEmail = request.getEmail().trim().toLowerCase();
        int cooldown = emailOtpService.generateAndSendOtp(cleanEmail, EmailOtpPurpose.SHOP_REGISTRATION);

        return AuthResponse.builder()
                .status("OTP_SENT")
                .email(cleanEmail)
                .maskedEmail(EmailService.maskEmail(cleanEmail))
                .cooldownSeconds(cooldown)
                .message("Shop registration verification code sent to " + EmailService.maskEmail(cleanEmail))
                .build();
    }

    @Transactional
    public AuthResponse refreshToken(RefreshTokenRequest request) {
        RefreshToken token = refreshTokenRepository.findByToken(request.getRefreshToken())
                .orElseThrow(() -> new InvalidTokenException("Invalid refresh token"));

        if (token.isRevoked() || token.getExpiryDate().isBefore(Instant.now())) {
            throw new InvalidTokenException("Refresh token is expired or revoked");
        }

        User user = token.getUser();

        if (user.getAccountStatus() == AccountStatus.PERMANENTLY_BANNED) {
            return AuthResponse.builder()
                    .status("PERMANENTLY_BANNED")
                    .email(user.getEmail())
                    .role(user.getRole())
                    .message("This account has been permanently banned due to reaching 4 suspensions. Reactivation is not permitted.")
                    .build();
        }

        if (user.getAccountStatus() == AccountStatus.SUSPENDED) {
            return AuthResponse.builder()
                    .status("SUSPENDED")
                    .email(user.getEmail())
                    .role(user.getRole())
                    .message("Account is currently suspended. Please review terms and pay the recovery fee to reactivate.")
                    .build();
        }

        if (!user.isEmailVerificationValid()) {
            throw new InvalidTokenException("Your 30-day email verification has expired. Please sign in again to verify your email.");
        }

        token.setRevoked(true);
        refreshTokenRepository.save(token);

        String newAccessToken = jwtService.generateAccessToken(user);
        RefreshToken newRefreshToken = createRefreshToken(user);

        return AuthResponse.builder()
                .status("SUCCESS")
                .accessToken(newAccessToken)
                .refreshToken(newRefreshToken.getToken())
                .user(UserResponse.fromEntity(user))
                .build();
    }

    @Transactional
    public void logout(RefreshTokenRequest request) {
        if (request != null && request.getRefreshToken() != null && !request.getRefreshToken().isBlank()) {
            refreshTokenRepository.findByToken(request.getRefreshToken())
                    .ifPresent(token -> {
                        token.setRevoked(true);
                        refreshTokenRepository.save(token);
                    });
        }
        SecurityContextHolder.clearContext();
    }

    @Transactional(readOnly = true)
    public UserResponse getCurrentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new InvalidTokenException("User is not authenticated");
        }

        String email = authentication.getName();
        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new InvalidCredentialsException("User not found"));

        if (user.getAccountStatus() == AccountStatus.PERMANENTLY_BANNED) {
            throw new AccountSuspendedException("This account has been permanently banned due to reaching 4 suspensions. Reactivation is not permitted.");
        }

        if (user.getAccountStatus() == AccountStatus.SUSPENDED) {
            throw new AccountSuspendedException("Account is currently suspended. Please review terms and pay the recovery fee to reactivate.");
        }

        if (!user.isEmailVerificationValid()) {
            throw new InvalidTokenException("Your 30-day email verification has expired. Please sign in again to verify your email.");
        }

        return UserResponse.fromEntity(user);
    }

    @Transactional
    public AuthResponse authenticateWithGoogle(GoogleAuthRequest request, String ipAddress, String userAgent) {
        long authStartNs = System.nanoTime();
        GoogleTokenVerifierService.VerifiedGoogleUser verified = googleTokenVerifierService.verifyRequest(request);
        long tokenVerifyMs = (System.nanoTime() - authStartNs) / 1_000_000L;
        log.info("[GOOGLE_AUTH_TIMING] stage=BACKEND_GOOGLE_VERIFIED durationMs={}", tokenVerifyMs);

        User user = userRepository.findByGoogleSub(verified.sub()).orElse(null);
        boolean isNewUser = false;

        if (user == null) {
            User existingByEmail = userRepository.findByEmailIgnoreCase(verified.email()).orElse(null);
            if (existingByEmail != null) {
                if (!existingByEmail.isEmailVerified()) {
                    throw new InvalidCredentialsException(
                            "An account with this email already exists and has an unverified email. Please sign in and complete email OTP verification before linking Google."
                    );
                }
                existingByEmail.setGoogleSub(verified.sub());
                existingByEmail.setAuthProvider(
                        existingByEmail.getAuthProvider() == AuthProvider.LOCAL
                                ? AuthProvider.BOTH
                                : AuthProvider.GOOGLE
                );
                user = userRepository.save(existingByEmail);
            } else {
                Role requestedRole = request.getRole() != null ? request.getRole() : Role.CUSTOMER;
                if (requestedRole != Role.CUSTOMER && requestedRole != Role.SHOP_OWNER) {
                    throw new IllegalArgumentException(
                            "Public registration is restricted to CUSTOMER and SHOP_OWNER accounts only. Direct ADMIN registration is strictly prohibited."
                    );
                }
                if (Boolean.FALSE.equals(request.getTermsAccepted())) {
                    throw new IllegalArgumentException(
                            "You must review and accept the Terms & Conditions and Privacy Policy before registering."
                    );
                }

                String phone;
                if (request.getPhone() != null && !request.getPhone().isBlank()) {
                    phone = request.getPhone().trim();
                    if (userRepository.existsByPhone(phone)) {
                        throw new UserAlreadyExistsException("User with phone number " + phone + " already exists");
                    }
                } else {
                    phone = "G-" + UUID.randomUUID().toString().replace("-", "").substring(0, 14);
                }

                int termsVersion = 1;
                UUID termsId = null;
                try {
                    var currentTerms = termsService.getCurrentTerms(requestedRole);
                    if (currentTerms != null) {
                        termsVersion = currentTerms.getVersionNumber();
                        termsId = currentTerms.getId();
                    }
                } catch (Exception ignored) {}

                Instant acceptedAt = Instant.now();
                user = userRepository.save(User.builder()
                        .fullName(verified.fullName())
                        .email(verified.email())
                        .phone(phone)
                        .password(passwordEncoder.encode(UUID.randomUUID().toString()))
                        .role(requestedRole)
                        .accountStatus(AccountStatus.ACTIVE)
                        .emailVerified(false)
                        .emailVerifiedAt(null)
                        .googleSub(verified.sub())
                        .authProvider(AuthProvider.GOOGLE)
                        .termsAcceptedVersion(String.valueOf(termsVersion))
                        .termsAcceptedAt(acceptedAt)
                        .build());

                if (termsId != null) {
                    termsAcceptanceRepository.save(com.queueless.backend.terms.TermsAcceptance.builder()
                            .userId(user.getId())
                            .targetRole(user.getRole())
                            .termsId(termsId)
                            .termsVersion(termsVersion)
                            .acceptedAt(acceptedAt)
                            .ipAddress(ipAddress)
                            .userAgent(userAgent)
                            .build());
                }
                isNewUser = true;
            }
        }

        if (user.getAccountStatus() == AccountStatus.PERMANENTLY_BANNED) {
            return AuthResponse.builder()
                    .status("PERMANENTLY_BANNED")
                    .email(user.getEmail())
                    .role(user.getRole())
                    .message("This account has been permanently banned due to reaching 4 suspensions. Reactivation is not permitted.")
                    .build();
        }

        if (user.getAccountStatus() == AccountStatus.SUSPENDED) {
            return AuthResponse.builder()
                    .status("SUSPENDED")
                    .email(user.getEmail())
                    .role(user.getRole())
                    .message("Account is currently suspended. Please review terms and pay the recovery fee to reactivate.")
                    .build();
        }

        // Preserve QueueLess OTP & 30-day email verification policy separately from Google sign-in
        if (!user.isEmailVerificationValid()) {
            EmailOtpPurpose purpose = (user.getRole() == Role.SHOP_OWNER)
                    ? EmailOtpPurpose.SHOP_OWNER_LOGIN
                    : EmailOtpPurpose.CUSTOMER_LOGIN;

            long otpStartNs = System.nanoTime();
            int cooldown = emailOtpService.generateAndSendOtp(user.getEmail(), purpose);
            long otpDurationMs = (System.nanoTime() - otpStartNs) / 1_000_000L;
            long totalMs = (System.nanoTime() - authStartNs) / 1_000_000L;
            log.info("[GOOGLE_AUTH_TIMING] stage=EMAIL_OTP_SENT otpDurationMs={} totalDurationMs={}", otpDurationMs, totalMs);
            String message = isNewUser
                    ? "Google account connected. Please verify your email address with the 6-digit OTP sent to you."
                    : (user.getEmailVerifiedAt() == null)
                            ? "Email verification is required before you can sign in. A 6-digit verification code has been sent to your email."
                            : "Your 30-day email verification has expired. A fresh 6-digit verification code has been sent to your email.";

            return AuthResponse.builder()
                    .status("EMAIL_VERIFICATION_REQUIRED")
                    .email(user.getEmail())
                    .maskedEmail(EmailService.maskEmail(user.getEmail()))
                    .role(user.getRole())
                    .cooldownSeconds(cooldown)
                    .user(isNewUser ? UserResponse.fromEntity(user) : null)
                    .message(message)
                    .build();
        }

        if (user.getRole() == Role.SHOP_OWNER) {
            List<Shop> shops = shopRepository.findByOwner(user);
            if (!shops.isEmpty()) {
                boolean hasActive = shops.stream().anyMatch(s -> s.getStatus() == ShopStatus.ACTIVE);
                if (!hasActive) {
                    var pendingOpt = shops.stream().filter(s -> s.getStatus() == ShopStatus.PENDING).findFirst();
                    if (pendingOpt.isPresent()) {
                        Shop pendingShop = pendingOpt.get();
                        return AuthResponse.builder()
                                .status("SHOP_PENDING_APPROVAL")
                                .email(user.getEmail())
                                .maskedEmail(EmailService.maskEmail(user.getEmail()))
                                .role(Role.SHOP_OWNER)
                                .shopStatus("PENDING")
                                .shopName(pendingShop.getShopName())
                                .message("Your shop outlet registration is currently under review by QueueLess administration. Access will be granted once approved.")
                                .build();
                    }

                    var rejectedOpt = shops.stream().filter(s -> s.getStatus() == ShopStatus.INACTIVE).findFirst();
                    if (rejectedOpt.isPresent()) {
                        Shop rejectedShop = rejectedOpt.get();
                        return AuthResponse.builder()
                                .status("SHOP_REJECTED")
                                .email(user.getEmail())
                                .maskedEmail(EmailService.maskEmail(user.getEmail()))
                                .role(Role.SHOP_OWNER)
                                .shopStatus("INACTIVE")
                                .shopName(rejectedShop.getShopName())
                                .message("Your shop outlet registration was not approved. Please contact support or re-apply with updated business proofs.")
                                .build();
                    }
                }
            }
        }

        refreshTokenRepository.revokeAllUserTokens(user);
        String accessToken = jwtService.generateAccessToken(user);
        RefreshToken refreshToken = createRefreshToken(user);

        long totalMs = (System.nanoTime() - authStartNs) / 1_000_000L;
        log.info("[GOOGLE_AUTH_TIMING] stage=BACKEND_AUTH_SUCCESS totalDurationMs={} role={}", totalMs, user.getRole());

        return AuthResponse.builder()
                .status("SUCCESS")
                .accessToken(accessToken)
                .refreshToken(refreshToken.getToken())
                .user(UserResponse.fromEntity(user))
                .build();
    }

    private RefreshToken createRefreshToken(User user) {
        RefreshToken refreshToken = RefreshToken.builder()
                .user(user)
                .token(UUID.randomUUID().toString())
                .expiryDate(Instant.now().plusMillis(jwtService.getRefreshExpirationMs()))
                .revoked(false)
                .build();

        return refreshTokenRepository.save(refreshToken);
    }
}

