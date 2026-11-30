package com.queueless.backend.suspension.dto;

import com.queueless.backend.user.Role;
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
public class ReactivateAccountRequest {

    @NotNull(message = "Account ID is mandatory")
    private UUID accountId;

    @NotNull(message = "Account type is mandatory")
    private Role accountType;

    private String reason;

    private boolean waiveFee;
}
