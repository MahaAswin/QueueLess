package com.queueless.backend.suspension.dto;

import com.queueless.backend.user.Role;
import jakarta.validation.constraints.NotBlank;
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
public class SuspendAccountRequest {

    @NotNull(message = "Account ID is mandatory")
    private UUID accountId;

    @NotNull(message = "Account type is mandatory (CUSTOMER or SHOP_OWNER)")
    private Role accountType;

    @NotBlank(message = "Suspension reason is mandatory")
    private String reason;
}
