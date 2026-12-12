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
public class GoogleAuthRequest {

    /**
     * Google ID token returned by Google Identity Services (Web) or native Android Sign-In.
     */
    private String idToken;

    /**
     * Optional OAuth 2.0 authorization code for PKCE flow (Capacitor Android Custom Tabs).
     */
    private String code;

    private String codeVerifier;

    private String redirectUri;

    /**
     * Selected role during new Google registration (CUSTOMER or SHOP_OWNER only).
     */
    private Role role;

    /**
     * Optional phone number supplied during new Google registration.
     */
    private String phone;

    private Boolean termsAccepted;
}
