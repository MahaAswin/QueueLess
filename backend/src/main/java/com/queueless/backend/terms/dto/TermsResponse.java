package com.queueless.backend.terms.dto;

import com.queueless.backend.terms.TermsAndConditions;
import com.queueless.backend.terms.TermsStatus;
import com.queueless.backend.user.Role;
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
public class TermsResponse {

    private UUID id;
    private Role targetRole;
    private int versionNumber;
    private String title;
    private String contentHtml;
    private String summaryOfChanges;
    private TermsStatus status;
    private Instant publishedAt;
    private boolean requiresReacceptance;
    private long totalAcceptances;
    private Instant createdAt;

    public static TermsResponse fromEntity(TermsAndConditions terms, long count) {
        return TermsResponse.builder()
                .id(terms.getId())
                .targetRole(terms.getTargetRole())
                .versionNumber(terms.getVersionNumber())
                .title(terms.getTitle())
                .contentHtml(terms.getContentHtml())
                .summaryOfChanges(terms.getSummaryOfChanges())
                .status(terms.getStatus())
                .publishedAt(terms.getPublishedAt())
                .requiresReacceptance(terms.isRequiresReacceptance())
                .totalAcceptances(count)
                .createdAt(terms.getCreatedAt())
                .build();
    }
}
