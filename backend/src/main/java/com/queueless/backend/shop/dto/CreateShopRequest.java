package com.queueless.backend.shop.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.queueless.backend.shop.ShopCategory;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CreateShopRequest {

    @NotBlank(message = "Shop name is required")
    private String shopName;

    private String ownerName;

    private String email;

    private String description;

    private String imageUrl;

    @NotNull(message = "Shop category is required")
    private ShopCategory category;

    @NotBlank(message = "Phone number is required")
    @Pattern(regexp = "^\\+?[0-9]{10,15}$", message = "Invalid phone number format")
    private String phone;

    @NotBlank(message = "Address is required")
    private String address;

    @NotBlank(message = "City is required")
    private String city;

    @NotNull(message = "Latitude coordinate is mandatory")
    @DecimalMin(value = "-90.0", message = "Latitude must be greater than or equal to -90.0")
    @DecimalMax(value = "90.0", message = "Latitude must be less than or equal to 90.0")
    private Double latitude;

    @NotNull(message = "Longitude coordinate is mandatory")
    @DecimalMin(value = "-180.0", message = "Longitude must be greater than or equal to -180.0")
    @DecimalMax(value = "180.0", message = "Longitude must be less than or equal to 180.0")
    private Double longitude;

    @NotBlank(message = "Owner Aadhaar number is mandatory")
    @Pattern(regexp = "^[0-9]{12}$", message = "Aadhaar number must be exactly 12 digits")
    private String ownerAadhaarNumber;

    @NotBlank(message = "Owner Aadhaar document copy (image or PDF) is mandatory")
    private String ownerAadhaarImageUrl;

    @NotBlank(message = "Owner PAN number is mandatory")
    @Pattern(regexp = "^[A-Z]{5}[0-9]{4}[A-Z]{1}$", message = "Invalid PAN number format (e.g. ABCDE1234F)")
    private String ownerPanNumber;

    @NotBlank(message = "Owner PAN document copy (image or PDF) is mandatory")
    private String ownerPanImageUrl;

    private String ownerPhotoUrl;

    @NotNull(message = "Opening time is required")
    @JsonFormat(pattern = "HH:mm[:ss]")
    private LocalTime openingTime;

    @NotNull(message = "Closing time is required")
    @JsonFormat(pattern = "HH:mm[:ss]")
    private LocalTime closingTime;

    public void setPhone(String phone) {
        this.phone = phone != null ? phone.replaceAll("[\\s\\-\\(\\)]", "") : null;
    }

    public void setOwnerAadhaarNumber(String ownerAadhaarNumber) {
        this.ownerAadhaarNumber = ownerAadhaarNumber != null ? ownerAadhaarNumber.replaceAll("\\s+", "") : null;
    }

    public void setOwnerPanNumber(String ownerPanNumber) {
        this.ownerPanNumber = ownerPanNumber != null ? ownerPanNumber.trim().toUpperCase() : null;
    }
}
