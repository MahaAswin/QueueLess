package com.queueless.backend.shop;

import com.queueless.backend.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.time.LocalTime;
import java.util.UUID;

@Entity
@Table(
    name = "shops",
    indexes = {
        @Index(name = "idx_shop_owner", columnList = "owner_id"),
        @Index(name = "idx_shop_category", columnList = "category"),
        @Index(name = "idx_shop_status", columnList = "status"),
        @Index(name = "idx_shop_city", columnList = "city"),
        @Index(name = "idx_shop_name", columnList = "shopName")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Shop {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id", nullable = false)
    private User owner;

    @Column(nullable = false)
    private String shopName;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(columnDefinition = "TEXT")
    private String imageUrl;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private ShopCategory category;

    @Column(nullable = false)
    private String phone;

    @Column(nullable = false)
    private String address;

    @Column(nullable = false)
    private String city;

    @Column(nullable = true)
    private Double latitude;

    @Column(nullable = true)
    private Double longitude;

    @Column(name = "owner_aadhaar_number")
    private String ownerAadhaarNumber;

    @Column(name = "owner_aadhaar_image_url", columnDefinition = "TEXT")
    private String ownerAadhaarImageUrl;

    @Column(name = "owner_pan_number")
    private String ownerPanNumber;

    @Column(name = "owner_pan_image_url", columnDefinition = "TEXT")
    private String ownerPanImageUrl;

    @Column(name = "owner_photo_url", columnDefinition = "TEXT")
    private String ownerPhotoUrl;

    @Column(name = "owner_name")
    private String ownerName;

    @Column(name = "email")
    private String email;

    @Column(nullable = false)
    private LocalTime openingTime;

    @Column(nullable = false)
    private LocalTime closingTime;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private ShopStatus status;

    @Builder.Default
    @Column(nullable = false)
    private int validComplaintCount = 0;

    @Builder.Default
    @Column(name = "suspension_count", nullable = false, columnDefinition = "integer default 0")
    private int suspensionCount = 0;

    @Builder.Default
    @Column(name = "rating", nullable = false, columnDefinition = "double precision default 5.0")
    private Double rating = 5.0;

    @Builder.Default
    @Column(name = "review_count", nullable = false, columnDefinition = "integer default 0")
    private int reviewCount = 0;

    @Builder.Default
    @Column(name = "rating_sum", nullable = false, columnDefinition = "integer default 0")
    private int ratingSum = 0;

    @Builder.Default
    @Column(name = "show_reviews_publicly", nullable = false, columnDefinition = "BOOLEAN DEFAULT TRUE")
    private boolean showReviewsPublicly = true;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;


    @Column(nullable = false)
    private Instant updatedAt;

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
        if (this.status == null) {
            this.status = ShopStatus.PENDING;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }
}
