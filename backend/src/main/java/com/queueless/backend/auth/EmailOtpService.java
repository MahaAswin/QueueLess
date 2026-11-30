package com.queueless.backend.auth;

import com.queueless.backend.auth.dto.EmailOtpPurpose;
import com.queueless.backend.common.InvalidCredentialsException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class EmailOtpService {

    private final EmailOtpRepository emailOtpRepository;
    private final EmailService emailService;
    private final PasswordEncoder passwordEncoder;
    private final SecureRandom secureRandom = new SecureRandom();

    private static final int OTP_EXPIRY_MINUTES = 5;
    private static final int RESEND_COOLDOWN_SECONDS = 60;
    private static final int MAX_FAILED_ATTEMPTS = 5;

    /**
     * Generate, hash, and dispatch a single-use 6-digit OTP
     */
    @Transactional
    public int generateAndSendOtp(String email, EmailOtpPurpose purpose) {
        String cleanEmail = email.trim().toLowerCase();

        // 1. Check Resend Cooldown (60s)
        Optional<EmailOtp> activeOtpOpt = emailOtpRepository
                .findTopByEmailIgnoreCaseAndPurposeAndUsedFalseOrderByCreatedAtDesc(cleanEmail, purpose);

        if (activeOtpOpt.isPresent()) {
            EmailOtp activeOtp = activeOtpOpt.get();
            Instant now = Instant.now();
            if (activeOtp.getResendCooldownUntil() != null && activeOtp.getResendCooldownUntil().isAfter(now)) {
                long remainingSeconds = Duration.between(now, activeOtp.getResendCooldownUntil()).getSeconds();
                if (remainingSeconds < 1) remainingSeconds = 1;
                throw new IllegalArgumentException("Please wait " + remainingSeconds + " seconds before requesting a new code.");
            }
        }

        // 2. Invalidate any previous unused OTPs for this email & purpose
        emailOtpRepository.invalidatePreviousOtps(cleanEmail, purpose);

        // 3. Generate Cryptographically Secure 6-Digit OTP
        int code = 100000 + secureRandom.nextInt(900000);
        String rawOtp = String.valueOf(code);

        // 4. Securely Hash OTP with BCrypt (Never store or log plaintext OTP)
        String hashedOtp = passwordEncoder.encode(rawOtp);

        Instant now = Instant.now();
        Instant expiresAt = now.plus(OTP_EXPIRY_MINUTES, ChronoUnit.MINUTES);
        Instant cooldownUntil = now.plus(RESEND_COOLDOWN_SECONDS, ChronoUnit.SECONDS);

        EmailOtp newOtp = EmailOtp.builder()
                .email(cleanEmail)
                .otpHash(hashedOtp)
                .purpose(purpose)
                .expiresAt(expiresAt)
                .resendCooldownUntil(cooldownUntil)
                .failedAttempts(0)
                .used(false)
                .build();

        // 5. Dispatch email first; if SMTP fails, EmailDeliveryException rolls back transaction
        if (purpose == EmailOtpPurpose.CUSTOMER_LOGIN) {
            emailService.sendCustomerLoginOtp(cleanEmail, rawOtp);
        } else if (purpose == EmailOtpPurpose.SHOP_OWNER_LOGIN) {
            emailService.sendShopOwnerOtp(cleanEmail, rawOtp, false);
        } else {
            emailService.sendShopOwnerOtp(cleanEmail, rawOtp, true);
        }

        emailOtpRepository.save(newOtp);

        log.info("Secure single-use OTP dispatched for purpose [{}] to [{}]", purpose, EmailService.maskEmail(cleanEmail));
        return RESEND_COOLDOWN_SECONDS;
    }

    /**
     * Atomically verify an entered 6-digit OTP
     */
    @Transactional
    public boolean verifyOtp(String email, String rawOtp, EmailOtpPurpose purpose) {
        String cleanEmail = email.trim().toLowerCase();
        String trimmedOtp = rawOtp != null ? rawOtp.trim() : "";

        EmailOtp otpEntity = emailOtpRepository
                .findTopByEmailIgnoreCaseAndPurposeAndUsedFalseOrderByCreatedAtDesc(cleanEmail, purpose)
                .orElseThrow(() -> new InvalidCredentialsException(
                        "No active verification code found for this email. Please request a new code."));

        Instant now = Instant.now();

        // 1. Check Expiry (5 minutes)
        if (otpEntity.getExpiresAt().isBefore(now)) {
            otpEntity.setUsed(true);
            emailOtpRepository.save(otpEntity);
            throw new InvalidCredentialsException("Verification code has expired. Please request a new code.");
        }

        // 2. Check Maximum Failed Attempts (5 attempts)
        if (otpEntity.getFailedAttempts() >= MAX_FAILED_ATTEMPTS) {
            otpEntity.setUsed(true);
            emailOtpRepository.save(otpEntity);
            throw new InvalidCredentialsException("Too many incorrect attempts. This code has been invalidated. Please request a new code.");
        }

        // 3. Verify OTP against BCrypt hash
        if (passwordEncoder.matches(trimmedOtp, otpEntity.getOtpHash())) {
            // Success: mark as used
            otpEntity.setUsed(true);
            emailOtpRepository.save(otpEntity);
            log.info("OTP verified successfully for purpose [{}] and email [{}]", purpose, EmailService.maskEmail(cleanEmail));
            return true;
        } else {
            // Failed attempt: increment counter
            int attempts = otpEntity.getFailedAttempts() + 1;
            otpEntity.setFailedAttempts(attempts);

            if (attempts >= MAX_FAILED_ATTEMPTS) {
                otpEntity.setUsed(true);
                emailOtpRepository.save(otpEntity);
                throw new InvalidCredentialsException("Incorrect verification code. Maximum attempts exceeded. Please request a new code.");
            } else {
                emailOtpRepository.save(otpEntity);
                int remaining = MAX_FAILED_ATTEMPTS - attempts;
                throw new InvalidCredentialsException("Incorrect verification code. " + remaining + " " + (remaining == 1 ? "attempt" : "attempts") + " remaining.");
            }
        }
    }
}
