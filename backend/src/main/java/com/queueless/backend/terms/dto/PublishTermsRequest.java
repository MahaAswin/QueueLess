package com.queueless.backend.terms.dto;

import com.queueless.backend.user.Role;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PublishTermsRequest {

    @NotNull(message = "Target role is required")
    private Role targetRole;

    @NotBlank(message = "Title is required")
    private String title;

    @NotBlank(message = "Content HTML is required")
    private String contentHtml;

    private String summaryOfChanges;

    @Builder.Default
    private boolean requiresReacceptance = true;
}
