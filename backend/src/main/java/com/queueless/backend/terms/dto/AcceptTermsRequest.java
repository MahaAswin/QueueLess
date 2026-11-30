package com.queueless.backend.terms.dto;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AcceptTermsRequest {

    @NotNull(message = "Terms ID is required")
    private UUID termsId;

    private int termsVersion;
}
