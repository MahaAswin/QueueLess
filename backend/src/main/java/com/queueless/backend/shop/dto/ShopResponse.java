package com.queueless.backend.shop.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.queueless.backend.auth.dto.UserResponse;
import com.queueless.backend.shop.Shop;
import com.queueless.backend.shop.ShopCategory;
import com.queueless.backend.shop.ShopStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.LocalTime;
import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ShopResponse {

    private UUID id;
    private UserResponse owner;
    private String shopName;
    private String description;
    private String imageUrl;
    private ShopCategory category;
    private String phone;
    private String address;
    private String city;
    private Double latitude;
    private Double longitude;

    private String ownerAadhaarNumber;
    private String ownerAadhaarImageUrl;
    private String ownerPanNumber;
    private String ownerPanImageUrl;
    private String ownerPhotoUrl;
    private String ownerName;
    private String email;

    @JsonFormat(pattern = "HH:mm[:ss]")
    private LocalTime openingTime;

    @JsonFormat(pattern = "HH:mm[:ss]")
    private LocalTime closingTime;

    private ShopStatus status;
    private int validComplaintCount;
    private int suspensionCount;
    private Double rating;
    private int reviewCount;
    private boolean showReviewsPublicly;
    private Instant createdAt;
    private Instant updatedAt;

    public static ShopResponse fromEntity(Shop shop) {
        return ShopResponse.builder()
                .id(shop.getId())
                .owner(UserResponse.fromEntity(shop.getOwner()))
                .shopName(shop.getShopName())
                .description(shop.getDescription())
                .imageUrl(shop.getImageUrl())
                .category(shop.getCategory())
                .phone(shop.getPhone())
                .address(shop.getAddress())
                .city(shop.getCity())
                .latitude(shop.getLatitude())
                .longitude(shop.getLongitude())
                .ownerAadhaarNumber(shop.getOwnerAadhaarNumber())
                .ownerAadhaarImageUrl(shop.getOwnerAadhaarImageUrl())
                .ownerPanNumber(shop.getOwnerPanNumber())
                .ownerPanImageUrl(shop.getOwnerPanImageUrl())
                .ownerPhotoUrl(shop.getOwnerPhotoUrl())
                .ownerName(shop.getOwnerName() != null ? shop.getOwnerName() : (shop.getOwner() != null ? shop.getOwner().getFullName() : null))
                .email(shop.getEmail() != null ? shop.getEmail() : (shop.getOwner() != null ? shop.getOwner().getEmail() : null))
                .openingTime(shop.getOpeningTime())
                .closingTime(shop.getClosingTime())
                .status(shop.getStatus())
                .validComplaintCount(shop.getValidComplaintCount())
                .suspensionCount(shop.getSuspensionCount())
                .rating(shop.getReviewCount() > 0 ? shop.getRating() : null)
                .reviewCount(shop.getReviewCount())
                .showReviewsPublicly(shop.isShowReviewsPublicly())
                .createdAt(shop.getCreatedAt())
                .updatedAt(shop.getUpdatedAt())
                .build();
    }

    public static ShopResponse fromPublicEntity(Shop shop) {
        boolean publicReviewsVisible = shop.isShowReviewsPublicly();
        return ShopResponse.builder()
                .id(shop.getId())
                .owner(UserResponse.fromEntity(shop.getOwner()))
                .shopName(shop.getShopName())
                .description(shop.getDescription())
                .imageUrl(shop.getImageUrl())
                .category(shop.getCategory())
                .phone(shop.getPhone())
                .address(shop.getAddress())
                .city(shop.getCity())
                .latitude(shop.getLatitude())
                .longitude(shop.getLongitude())
                .ownerName(shop.getOwnerName() != null ? shop.getOwnerName() : (shop.getOwner() != null ? shop.getOwner().getFullName() : null))
                .openingTime(shop.getOpeningTime())
                .closingTime(shop.getClosingTime())
                .status(shop.getStatus())
                .validComplaintCount(shop.getValidComplaintCount())
                .suspensionCount(shop.getSuspensionCount())
                .rating(publicReviewsVisible && shop.getReviewCount() > 0 ? shop.getRating() : null)
                .reviewCount(publicReviewsVisible ? shop.getReviewCount() : 0)
                .showReviewsPublicly(publicReviewsVisible)
                .createdAt(shop.getCreatedAt())
                .updatedAt(shop.getUpdatedAt())
                .build();
    }
}
