package com.queueless.backend.terms;

import com.queueless.backend.auth.AuthService;
import com.queueless.backend.auth.EmailOtpService;
import com.queueless.backend.auth.JwtService;
import com.queueless.backend.auth.dto.EmailOtpPurpose;
import com.queueless.backend.auth.dto.RegisterRequest;
import com.queueless.backend.shop.ShopRepository;
import com.queueless.backend.terms.dto.TermsResponse;
import com.queueless.backend.user.Role;
import com.queueless.backend.user.User;
import com.queueless.backend.user.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TermsAcceptanceRegistrationTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private JwtService jwtService;
    @Mock
    private AuthenticationManager authenticationManager;
    @Mock
    private ShopRepository shopRepository;
    @Mock
    private EmailOtpService emailOtpService;
    @Mock
    private TermsService termsService;
    @Mock
    private TermsAcceptanceRepository termsAcceptanceRepository;

    @InjectMocks
    private AuthService authService;

    @Test
    @DisplayName("Registration fails when termsAccepted is false")
    void registrationRejectsWhenTermsNotAccepted() {
        RegisterRequest req = RegisterRequest.builder()
                .fullName("Rahul Sharma")
                .email("rahul@example.com")
                .phone("+919876543210")
                .password("secret123")
                .role(Role.CUSTOMER)
                .termsAccepted(false)
                .build();

        assertThatThrownBy(() -> authService.register(req, "127.0.0.1", "JUnit"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Terms & Conditions");

        verify(userRepository, never()).save(any());
        verify(termsAcceptanceRepository, never()).save(any());
    }

    @Test
    @DisplayName("Registration records accepted policy version, timestamp, and userId in TermsAcceptance")
    void registrationRecordsTermsAcceptanceWithVersionTimestampAndUserId() {
        UUID termsId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();

        when(userRepository.existsByEmailIgnoreCase("owner@example.com")).thenReturn(false);
        when(userRepository.existsByPhone("+919876543211")).thenReturn(false);
        when(passwordEncoder.encode("secret123")).thenReturn("$2a$encoded");
        when(termsService.getCurrentTerms(Role.SHOP_OWNER)).thenReturn(TermsResponse.builder()
                .id(termsId)
                .targetRole(Role.SHOP_OWNER)
                .versionNumber(3)
                .title("Shop Owner Merchant Partner Agreement")
                .build());
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(userId);
            return u;
        });
        when(emailOtpService.generateAndSendOtp(eq("owner@example.com"), eq(EmailOtpPurpose.SHOP_OWNER_LOGIN)))
                .thenReturn(60);

        RegisterRequest req = RegisterRequest.builder()
                .fullName("Shop Partner")
                .email("owner@example.com")
                .phone("+919876543211")
                .password("secret123")
                .role(Role.SHOP_OWNER)
                .termsAccepted(true)
                .build();

        authService.register(req, "10.0.0.1", "Mozilla/5.0");

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        assertThat(userCaptor.getValue().getTermsAcceptedVersion()).isEqualTo("3");
        assertThat(userCaptor.getValue().getTermsAcceptedAt()).isNotNull();

        ArgumentCaptor<TermsAcceptance> acceptanceCaptor = ArgumentCaptor.forClass(TermsAcceptance.class);
        verify(termsAcceptanceRepository).save(acceptanceCaptor.capture());
        TermsAcceptance savedAcceptance = acceptanceCaptor.getValue();
        assertThat(savedAcceptance.getUserId()).isEqualTo(userId);
        assertThat(savedAcceptance.getTermsId()).isEqualTo(termsId);
        assertThat(savedAcceptance.getTermsVersion()).isEqualTo(3);
        assertThat(savedAcceptance.getTargetRole()).isEqualTo(Role.SHOP_OWNER);
        assertThat(savedAcceptance.getAcceptedAt()).isBeforeOrEqualTo(Instant.now());
        assertThat(savedAcceptance.getIpAddress()).isEqualTo("10.0.0.1");
    }
}
