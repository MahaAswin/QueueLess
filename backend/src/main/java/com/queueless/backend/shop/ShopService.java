package com.queueless.backend.shop;

import com.queueless.backend.common.ShopNotFoundException;
import com.queueless.backend.shop.dto.CreateShopRequest;
import com.queueless.backend.shop.dto.ShopResponse;
import com.queueless.backend.shop.dto.UpdateShopRequest;
import com.queueless.backend.user.Role;
import com.queueless.backend.user.User;
import com.queueless.backend.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ShopService {

    private final ShopRepository shopRepository;
    private final UserRepository userRepository;

    @org.springframework.beans.factory.annotation.Value("${queueless.upload.dir:uploads}")
    private String uploadDir;

    @Transactional
    public ShopResponse createShop(CreateShopRequest request, String currentUserEmail) {
        User user = getUserByEmail(currentUserEmail);

        if (user.getRole() != Role.SHOP_OWNER) {
            throw new AccessDeniedException("Only shop owners can create shops");
        }

        validateOperatingHours(request.getOpeningTime(), request.getClosingTime());

        Shop shop = Shop.builder()
                .owner(user)
                .shopName(request.getShopName())
                .description(request.getDescription())
                .imageUrl(request.getImageUrl())
                .category(request.getCategory())
                .phone(request.getPhone())
                .address(request.getAddress())
                .city(request.getCity())
                .latitude(request.getLatitude() != null ? request.getLatitude() : 12.9716)
                .longitude(request.getLongitude() != null ? request.getLongitude() : 77.5946)
                .openingTime(request.getOpeningTime())
                .closingTime(request.getClosingTime())
                .status(ShopStatus.PENDING)
                .ownerAadhaarNumber(request.getOwnerAadhaarNumber())
                .ownerAadhaarImageUrl(request.getOwnerAadhaarImageUrl())
                .ownerPanNumber(request.getOwnerPanNumber())
                .ownerPanImageUrl(request.getOwnerPanImageUrl())
                .ownerPhotoUrl(request.getOwnerPhotoUrl())
                .ownerName(request.getOwnerName() != null && !request.getOwnerName().isBlank() ? request.getOwnerName() : user.getFullName())
                .email(request.getEmail() != null && !request.getEmail().isBlank() ? request.getEmail() : user.getEmail())
                .build();

        Shop savedShop = shopRepository.save(shop);
        return ShopResponse.fromEntity(savedShop);
    }

    @Transactional
    public ShopResponse updateShop(UUID shopId, UpdateShopRequest request, String currentUserEmail) {
        Shop shop = getShopEntityById(shopId);

        if (!shop.getOwner().getEmail().equalsIgnoreCase(currentUserEmail)) {
            throw new AccessDeniedException("You are not authorized to update this shop");
        }

        if (shop.getStatus() == ShopStatus.SUSPENDED) {
            throw new AccessDeniedException("Suspended shops cannot be modified");
        }

        LocalTime newOpen = request.getOpeningTime() != null ? request.getOpeningTime() : shop.getOpeningTime();
        LocalTime newClose = request.getClosingTime() != null ? request.getClosingTime() : shop.getClosingTime();
        validateOperatingHours(newOpen, newClose);

        if (request.getShopName() != null && !request.getShopName().isBlank()) {
            shop.setShopName(request.getShopName());
        }
        if (request.getDescription() != null) {
            shop.setDescription(request.getDescription());
        }
        if (request.getImageUrl() != null) {
            shop.setImageUrl(request.getImageUrl().isBlank() ? null : request.getImageUrl());
        }
        if (request.getCategory() != null) {
            shop.setCategory(request.getCategory());
        }
        if (request.getPhone() != null && !request.getPhone().isBlank()) {
            shop.setPhone(request.getPhone());
        }
        if (request.getAddress() != null && !request.getAddress().isBlank()) {
            shop.setAddress(request.getAddress());
        }
        if (request.getCity() != null && !request.getCity().isBlank()) {
            shop.setCity(request.getCity());
        }
        if (request.getLatitude() != null) {
            shop.setLatitude(request.getLatitude());
        }
        if (request.getLongitude() != null) {
            shop.setLongitude(request.getLongitude());
        }
        if (request.getOwnerAadhaarNumber() != null) {
            shop.setOwnerAadhaarNumber(request.getOwnerAadhaarNumber());
        }
        if (request.getOwnerAadhaarImageUrl() != null) {
            shop.setOwnerAadhaarImageUrl(request.getOwnerAadhaarImageUrl());
        }
        if (request.getOwnerPanNumber() != null) {
            shop.setOwnerPanNumber(request.getOwnerPanNumber());
        }
        if (request.getOwnerPanImageUrl() != null) {
            shop.setOwnerPanImageUrl(request.getOwnerPanImageUrl());
        }
        if (request.getOwnerPhotoUrl() != null) {
            shop.setOwnerPhotoUrl(request.getOwnerPhotoUrl());
        }
        if (request.getOwnerName() != null && !request.getOwnerName().isBlank()) {
            shop.setOwnerName(request.getOwnerName());
        }
        if (request.getEmail() != null && !request.getEmail().isBlank()) {
            shop.setEmail(request.getEmail());
        }
        if (request.getOpeningTime() != null) {
            shop.setOpeningTime(request.getOpeningTime());
        }
        if (request.getClosingTime() != null) {
            shop.setClosingTime(request.getClosingTime());
        }
        if (request.getStatus() != null) {
            if (request.getStatus() == ShopStatus.SUSPENDED) {
                throw new AccessDeniedException("Shop owners cannot suspend their own shop");
            }
            shop.setStatus(request.getStatus());
        }
        if (request.getShowReviewsPublicly() != null) {
            shop.setShowReviewsPublicly(request.getShowReviewsPublicly());
        }

        Shop updatedShop = shopRepository.save(shop);
        return ShopResponse.fromEntity(updatedShop);
    }

    @Transactional
    public ShopResponse uploadShopImage(UUID shopId, org.springframework.web.multipart.MultipartFile file, String currentUserEmail) {
        Shop shop = getShopEntityById(shopId);

        if (!shop.getOwner().getEmail().equalsIgnoreCase(currentUserEmail)) {
            throw new AccessDeniedException("You are not authorized to modify this shop");
        }

        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Uploaded file cannot be empty");
        }

        // 5MB limit
        if (file.getSize() > 5 * 1024 * 1024) {
            throw new IllegalArgumentException("File size exceeds the 5MB maximum limit");
        }

        String contentType = file.getContentType();
        if (contentType == null || (!contentType.equalsIgnoreCase("image/jpeg")
                && !contentType.equalsIgnoreCase("image/jpg")
                && !contentType.equalsIgnoreCase("image/png")
                && !contentType.equalsIgnoreCase("image/webp"))) {
            throw new IllegalArgumentException("Unsupported image format. Allowed formats: JPG, JPEG, PNG, WEBP");
        }

        String originalFilename = file.getOriginalFilename();
        String ext = "jpg";
        if (originalFilename != null && originalFilename.contains(".")) {
            ext = originalFilename.substring(originalFilename.lastIndexOf(".") + 1).toLowerCase();
        } else if (contentType.contains("/")) {
            ext = contentType.substring(contentType.indexOf("/") + 1).toLowerCase();
        }

        try {
            java.nio.file.Path targetDir = java.nio.file.Paths.get(uploadDir, "shops").toAbsolutePath().normalize();
            java.io.File dirFile = targetDir.toFile();
            if (!dirFile.exists()) {
                dirFile.mkdirs();
            }

            String fileName = "shop_" + shop.getId().toString().replace("-", "") + "_" + System.currentTimeMillis() + "." + ext;
            java.nio.file.Path targetFile = targetDir.resolve(fileName);
            file.transferTo(targetFile.toFile());

            String imageUrl = "/api/uploads/shops/" + fileName;
            shop.setImageUrl(imageUrl);
            Shop saved = shopRepository.save(shop);
            return ShopResponse.fromEntity(saved);
        } catch (java.io.IOException e) {
            throw new RuntimeException("Failed to store uploaded shop image", e);
        }
    }

    @Transactional
    public ShopResponse removeShopImage(UUID shopId, String currentUserEmail) {
        Shop shop = getShopEntityById(shopId);

        if (!shop.getOwner().getEmail().equalsIgnoreCase(currentUserEmail)) {
            throw new AccessDeniedException("You are not authorized to modify this shop");
        }

        shop.setImageUrl(null);
        Shop saved = shopRepository.save(shop);
        return ShopResponse.fromEntity(saved);
    }

    @Transactional(readOnly = true)
    public ShopResponse getShopById(UUID shopId) {
        Shop shop = getShopEntityById(shopId);
        return ShopResponse.fromEntity(shop);
    }

    @Transactional(readOnly = true)
    public List<ShopResponse> getMyShops(String currentUserEmail) {
        User user = getUserByEmail(currentUserEmail);
        return shopRepository.findByOwner(user).stream()
                .map(ShopResponse::fromEntity)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<ShopResponse> getActiveShops() {
        return shopRepository.findByStatus(ShopStatus.ACTIVE).stream()
                .map(ShopResponse::fromPublicEntity)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<ShopResponse> searchShops(String name) {
        if (name == null || name.isBlank()) {
            return getActiveShops();
        }
        return shopRepository.findByStatusAndShopNameContainingIgnoreCase(ShopStatus.ACTIVE, name).stream()
                .map(ShopResponse::fromPublicEntity)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<ShopResponse> filterByCategory(ShopCategory category) {
        return shopRepository.findByStatusAndCategory(ShopStatus.ACTIVE, category).stream()
                .map(ShopResponse::fromPublicEntity)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public com.queueless.backend.shop.dto.NearbyShopsResponse getNearbyShops(
            double latitude,
            double longitude,
            double radiusMeters,
            ShopCategory category) {

        if (latitude < -90.0 || latitude > 90.0) {
            throw new IllegalArgumentException("Latitude must be between -90 and 90 degrees");
        }
        if (longitude < -180.0 || longitude > 180.0) {
            throw new IllegalArgumentException("Longitude must be between -180 and 180 degrees");
        }
        if (radiusMeters <= 0) {
            throw new IllegalArgumentException("Radius must be greater than 0 meters");
        }

        List<Shop> activeShops = category != null
                ? shopRepository.findByStatusAndCategory(ShopStatus.ACTIVE, category)
                : shopRepository.findByStatus(ShopStatus.ACTIVE);

        List<com.queueless.backend.shop.dto.NearbyShopResponse> nearbyShops = activeShops.stream()
                .filter(s -> s.getLatitude() != null && s.getLongitude() != null)
                .map(shop -> {
                    double distance = calculateHaversineDistanceMeters(
                            latitude, longitude,
                            shop.getLatitude(), shop.getLongitude()
                    );
                    boolean isOpen = isShopCurrentlyOpen(shop);
                    int avgWait = calculateAverageWaitMinutes(shop);
                    return com.queueless.backend.shop.dto.NearbyShopResponse.fromEntity(shop, distance, isOpen, avgWait);
                })
                .filter(resp -> resp.getDistanceMeters() <= radiusMeters)
                .sorted(java.util.Comparator.comparingDouble(com.queueless.backend.shop.dto.NearbyShopResponse::getDistanceMeters))
                .collect(Collectors.toList());

        return com.queueless.backend.shop.dto.NearbyShopsResponse.builder()
                .shops(nearbyShops)
                .radiusMeters(radiusMeters)
                .count(nearbyShops.size())
                .userLatitude(latitude)
                .userLongitude(longitude)
                .build();
    }

    /**
     * Calculates geodesic distance in meters using Haversine formula.
     */
    public static double calculateHaversineDistanceMeters(double lat1, double lon1, double lat2, double lon2) {
        final double EARTH_RADIUS = 6371000.0; // in meters
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);

        double a = Math.sin(dLat / 2.0) * Math.sin(dLat / 2.0)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2.0) * Math.sin(dLon / 2.0);

        double c = 2.0 * Math.atan2(Math.sqrt(a), Math.sqrt(1.0 - a));
        return EARTH_RADIUS * c;
    }

    private boolean isShopCurrentlyOpen(Shop shop) {
        if (shop.getOpeningTime() == null || shop.getClosingTime() == null) {
            return true;
        }
        LocalTime now = LocalTime.now();
        if (shop.getOpeningTime().isBefore(shop.getClosingTime())) {
            return !now.isBefore(shop.getOpeningTime()) && now.isBefore(shop.getClosingTime());
        } else {
            return !now.isBefore(shop.getOpeningTime()) || now.isBefore(shop.getClosingTime());
        }
    }

    private int calculateAverageWaitMinutes(Shop shop) {
        // Average queue pickup estimation
        return 5;
    }

    private User getUserByEmail(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new UsernameNotFoundException("User not found with email: " + email));
    }

    private Shop getShopEntityById(UUID shopId) {
        return shopRepository.findById(shopId)
                .orElseThrow(() -> new ShopNotFoundException("Shop not found with ID: " + shopId));
    }

    private void validateOperatingHours(LocalTime open, LocalTime close) {
        if (open != null && close != null && !open.isBefore(close)) {
            throw new IllegalArgumentException("Closing time must be after opening time");
        }
    }
}
