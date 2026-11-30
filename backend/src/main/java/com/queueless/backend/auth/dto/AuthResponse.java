package com.queueless.backend.auth.dto;

import com.queueless.backend.user.Role;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AuthResponse {

    private String accessToken;
    private String refreshToken;

    @Builder.Default
    private String tokenType = "Bearer";

    private UserResponse user;

    @Builder.Default
    private String status = "SUCCESS";

    private String email;
    private String maskedEmail;
    private Role role;
    private String shopStatus;
    private String shopName;
    private String message;
    private Integer cooldownSeconds;
    private Boolean termsAcceptanceRequired;
    private Integer currentTermsVersion;
}
