package com.queueless.backend.order;

import com.queueless.backend.shop.Shop;
import com.queueless.backend.user.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Repository
public interface OrderRepository extends JpaRepository<Order, UUID>, JpaSpecificationExecutor<Order> {

    List<Order> findByCustomerOrderByCreatedAtDesc(User customer);

    @EntityGraph(attributePaths = {"customer", "shop"})
    List<Order> findByCustomerAndHiddenForCustomerFalseOrderByCreatedAtDesc(User customer);

    List<Order> findByShopOrderByCreatedAtDesc(Shop shop);

    @EntityGraph(attributePaths = {"customer", "shop"})
    List<Order> findByShopInOrderByCreatedAtDesc(List<Shop> shops);

    List<Order> findByShopIdOrderByCreatedAtDesc(UUID shopId);

    List<Order> findByCustomerIdOrderByCreatedAtDesc(UUID customerId);

    Page<Order> findByCustomer(User customer, Pageable pageable);

    @EntityGraph(attributePaths = {"customer", "shop"})
    Page<Order> findByCustomerAndHiddenForCustomerFalse(User customer, Pageable pageable);

    @EntityGraph(attributePaths = {"customer", "shop"})
    Page<Order> findByShopIn(List<Shop> shops, Pageable pageable);

    @EntityGraph(attributePaths = {"customer", "shop"})
    Page<Order> findByShopInAndStatus(List<Shop> shops, OrderStatus status, Pageable pageable);

    @Query("SELECT COUNT(o), SUM(o.totalAmount) FROM Order o WHERE o.customer = :customer AND o.status = com.queueless.backend.order.OrderStatus.COLLECTED")
    List<Object[]> getCustomerOrderAggregatesByStatus(@Param("customer") User customer);

    long countByStatus(OrderStatus status);

    long countByCreatedAtBetween(Instant from, Instant to);

    long countByStatusAndCreatedAtBetween(OrderStatus status, Instant from, Instant to);

    @Query("SELECT SUM(o.totalAmount) FROM Order o WHERE o.status = :status")
    BigDecimal sumTotalAmountByStatus(@Param("status") OrderStatus status);

    @Query("SELECT SUM(o.totalAmount) FROM Order o WHERE o.status = :status AND o.createdAt BETWEEN :from AND :to")
    BigDecimal sumTotalAmountByStatusAndCreatedAtBetween(@Param("status") OrderStatus status, @Param("from") Instant from, @Param("to") Instant to);

    @Query("SELECT COUNT(DISTINCT o.shop.id) FROM Order o")
    long countDistinctShopsWithOrders();

    @Query("SELECT o.shop.id, o.shop.shopName, COUNT(o) FROM Order o GROUP BY o.shop.id, o.shop.shopName ORDER BY COUNT(o) DESC")
    List<Object[]> findTopShopsByOrderCount(Pageable pageable);


    @Query("SELECT o.status, COUNT(o), SUM(o.totalAmount) FROM Order o WHERE o.createdAt >= :from AND o.createdAt <= :to GROUP BY o.status")
    List<Object[]> findOrderStatusAggregatesBetween(@Param("from") Instant from, @Param("to") Instant to);

    @Query("SELECT o.status, COUNT(o), SUM(o.totalAmount) FROM Order o GROUP BY o.status")
    List<Object[]> findAllOrderStatusAggregates();

    @Query("SELECT o.shop.id, o.shop.shopName, o.shop.category, o.shop.status, o.shop.validComplaintCount, " +
           "COUNT(o), " +
           "SUM(CASE WHEN o.status = com.queueless.backend.order.OrderStatus.COLLECTED THEN 1L ELSE 0L END), " +
           "SUM(CASE WHEN o.status = com.queueless.backend.order.OrderStatus.CANCELLED THEN 1L ELSE 0L END), " +
           "SUM(o.totalAmount) " +
           "FROM Order o WHERE o.createdAt >= :from AND o.createdAt <= :to " +
           "GROUP BY o.shop.id, o.shop.shopName, o.shop.category, o.shop.status, o.shop.validComplaintCount " +
           "ORDER BY COUNT(o) DESC")
    List<Object[]> findTopShopsPerformanceBetween(@Param("from") Instant from, @Param("to") Instant to, Pageable pageable);

    @Query("SELECT o.shop.id, o.shop.shopName, o.shop.category, o.shop.status, o.shop.validComplaintCount, " +
           "COUNT(o), " +
           "SUM(CASE WHEN o.status = com.queueless.backend.order.OrderStatus.COLLECTED THEN 1L ELSE 0L END), " +
           "SUM(CASE WHEN o.status = com.queueless.backend.order.OrderStatus.CANCELLED THEN 1L ELSE 0L END), " +
           "SUM(o.totalAmount) " +
           "FROM Order o " +
           "GROUP BY o.shop.id, o.shop.shopName, o.shop.category, o.shop.status, o.shop.validComplaintCount " +
           "ORDER BY COUNT(o) DESC")
    List<Object[]> findAllTopShopsPerformance(Pageable pageable);

    List<Order> findByCreatedAtBetweenOrderByCreatedAtAsc(Instant from, Instant to);

    List<Order> findAllByOrderByCreatedAtAsc();
}

