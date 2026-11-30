package com.queueless.backend.terms.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TermsAcceptanceResponse {
    private UUID id;
    private UUID userId;
    private String userFullName;
    private String userEmail;
    private String targetRole;
    private UUID termsId;
    private int termsVersion;
    private Instant acceptedAt;
    private String ipAddress;
    private String userAgent;
}
