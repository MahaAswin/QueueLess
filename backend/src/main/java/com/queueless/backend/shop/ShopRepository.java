package com.queueless.backend.shop;

import com.queueless.backend.user.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ShopRepository extends JpaRepository<Shop, UUID> {

    @EntityGraph(attributePaths = {"owner"})
    List<Shop> findByOwner(User owner);

    @EntityGraph(attributePaths = {"owner"})
    List<Shop> findByStatus(ShopStatus status);

    Page<Shop> findByStatus(ShopStatus status, Pageable pageable);

    @EntityGraph(attributePaths = {"owner"})
    List<Shop> findByStatusAndCategory(ShopStatus status, ShopCategory category);

    List<Shop> findByStatusAndCityIgnoreCase(ShopStatus status, String city);

    @EntityGraph(attributePaths = {"owner"})
    List<Shop> findByStatusAndShopNameContainingIgnoreCase(ShopStatus status, String name);

    long countByStatus(ShopStatus status);

    long countByValidComplaintCountGreaterThan(int count);

    List<Shop> findTop10ByValidComplaintCountGreaterThanOrderByValidComplaintCountDesc(int count);

    @Query("SELECT s FROM Shop s WHERE " +
           "(:status IS NULL OR s.status = :status) AND " +
           "(:category IS NULL OR s.category = :category) AND " +
           "(:city IS NULL OR :city = '' OR LOWER(s.city) = LOWER(CAST(:city AS string))) AND " +
           "(:search IS NULL OR :search = '' OR LOWER(s.shopName) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')))")
    Page<Shop> findAdminShopsFilter(
            @Param("status") ShopStatus status,
            @Param("category") ShopCategory category,
            @Param("city") String city,
            @Param("search") String search,
            Pageable pageable);
}
