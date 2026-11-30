package com.queueless.backend.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SendRegistrationOtpRequest {

    @NotBlank(message = "Owner email is required")
    @Email(message = "Invalid email format")
    private String email;
}
