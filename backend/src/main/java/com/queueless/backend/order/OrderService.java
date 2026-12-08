package com.queueless.backend.order;

import com.queueless.backend.cart.Cart;
import com.queueless.backend.cart.CartItem;
import com.queueless.backend.cart.CartRepository;
import com.queueless.backend.common.OrderNotFoundException;
import com.queueless.backend.common.ProductNotFoundException;
import com.queueless.backend.notification.NotificationService;
import com.queueless.backend.notification.NotificationType;
import com.queueless.backend.payment.CashfreePaymentService;
import com.queueless.backend.payment.PaymentRecordStatus;
import com.queueless.backend.order.dto.CustomerExpenseSummaryResponse;
import com.queueless.backend.order.dto.OrderPageResponse;
import com.queueless.backend.order.dto.OrderResponse;
import com.queueless.backend.product.Product;
import com.queueless.backend.product.ProductRepository;
import com.queueless.backend.shop.Shop;
import com.queueless.backend.shop.ShopRepository;
import com.queueless.backend.slot.PickupSlot;
import com.queueless.backend.slot.PickupSlotRepository;
import com.queueless.backend.slot.PickupSlotStatus;
import com.queueless.backend.slot.dto.PickupSlotResponse;
import com.queueless.backend.user.Role;
import com.queueless.backend.user.User;
import com.queueless.backend.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

import com.queueless.backend.otp.PickupOtpRepository;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class OrderService {

    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final CartRepository cartRepository;
    private final ProductRepository productRepository;
    private final ShopRepository shopRepository;
    private final UserRepository userRepository;
    private final PickupSlotRepository pickupSlotRepository;
    private final NotificationService notificationService;
    private final PickupOtpRepository pickupOtpRepository;
    private final com.queueless.backend.revenue.BrokerageService brokerageService;
    private final CashfreePaymentService cashfreePaymentService;

    @Transactional
    public OrderResponse checkout(String currentUserEmail) {
        User customer = getCustomerUser(currentUserEmail);

        Cart cart = cartRepository.findByCustomer(customer)
                .orElseThrow(() -> new IllegalArgumentException("Cart is empty"));

        if (cart.getItems() == null || cart.getItems().isEmpty()) {
            throw new IllegalArgumentException("Cart is empty");
        }

        Shop targetShop = null;
        List<OrderItem> orderItems = new ArrayList<>();
        BigDecimal totalAmount = BigDecimal.ZERO;

        Order order = Order.builder()
                .customer(customer)
                .status(OrderStatus.PENDING)
                .totalAmount(BigDecimal.ZERO)
                .build();

        for (CartItem cartItem : cart.getItems()) {
            Product product = productRepository.findByIdWithLock(cartItem.getProduct().getId())
                    .orElseThrow(() -> new ProductNotFoundException("Product not found with ID: " + cartItem.getProduct().getId()));

            if (Boolean.FALSE.equals(product.getAvailable()) || product.getStockQuantity() <= 0) {
                throw new IllegalArgumentException("Product is unavailable: " + product.getName());
            }

            if (product.getShop().getStatus() == com.queueless.backend.shop.ShopStatus.SUSPENDED) {
                throw new IllegalStateException("Suspended shop cannot receive new orders");
            }

            if (product.getStockQuantity() < cartItem.getQuantity()) {
                throw new IllegalArgumentException("Insufficient stock for product: " + product.getName());
            }

            if (targetShop == null) {
                targetShop = product.getShop();
            } else if (!targetShop.getId().equals(product.getShop().getId())) {
                throw new IllegalArgumentException("Cart can contain products from only one shop.");
            }

            BigDecimal itemSubtotal = product.getPrice().multiply(BigDecimal.valueOf(cartItem.getQuantity()));
            totalAmount = totalAmount.add(itemSubtotal);

            OrderItem orderItem = OrderItem.builder()
                    .order(order)
                    .product(product)
                    .productNameSnapshot(product.getName())
                    .unitPriceSnapshot(product.getPrice())
                    .quantity(cartItem.getQuantity())
                    .subtotal(itemSubtotal)
                    .build();

            orderItems.add(orderItem);

            // Deduct stock
            int updatedStock = product.getStockQuantity() - cartItem.getQuantity();
            product.setStockQuantity(updatedStock);
            if (updatedStock == 0) {
                product.setAvailable(false);
            }
            productRepository.save(product);
        }

        order.setShop(targetShop);
        order.setTotalAmount(totalAmount);
        order.setItems(orderItems);

        Order savedOrder = orderRepository.save(order);
        brokerageService.applyAndRecordOrderBrokerage(savedOrder);

        // Clear cart
        cart.getItems().clear();
        cartRepository.save(cart);

        notificationService.createNotification(
                targetShop.getOwner(),
                NotificationType.ORDER_PLACED,
                "New Order",
                "You have received a new order.",
                savedOrder.getId(),
                targetShop.getId()
        );

        return toOrderResponse(savedOrder, Role.CUSTOMER);
    }

    @Transactional(readOnly = true)
    public OrderPageResponse getCustomerOrders(String currentUserEmail, int page, int size) {
        User customer = getCustomerUser(currentUserEmail);
        PageRequest pageRequest = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<Order> orderPage = orderRepository.findByCustomerAndHiddenForCustomerFalse(customer, pageRequest);

        List<OrderResponse> content = toOrderResponses(orderPage.getContent(), Role.CUSTOMER);

        return OrderPageResponse.builder()
                .content(content)
                .page(orderPage.getNumber())
                .size(orderPage.getSize())
                .totalElements(orderPage.getTotalElements())
                .totalPages(orderPage.getTotalPages())
                .hasNext(orderPage.hasNext())
                .build();
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getCustomerOrders(String currentUserEmail) {
        User customer = getCustomerUser(currentUserEmail);
        return toOrderResponses(
                orderRepository.findByCustomerAndHiddenForCustomerFalseOrderByCreatedAtDesc(customer),
                Role.CUSTOMER
        );
    }

    @Transactional(readOnly = true)
    public OrderResponse getCustomerOrderById(UUID orderId, String currentUserEmail) {
        User customer = getCustomerUser(currentUserEmail);
        Order order = getOrderEntityById(orderId);

        if (!order.getCustomer().getId().equals(customer.getId())) {
            throw new AccessDeniedException("You are not authorized to view this order");
        }

        if (order.isHiddenForCustomer()) {
            throw new com.queueless.backend.common.OrderNotFoundException("Order not found");
        }

        return toOrderResponse(order, Role.CUSTOMER);
    }

    @Transactional
    public void hideOrderForCustomer(UUID orderId, String currentUserEmail) {
        User customer = getCustomerUser(currentUserEmail);
        Order order = getOrderEntityById(orderId);

        if (!order.getCustomer().getId().equals(customer.getId())) {
            throw new AccessDeniedException("You are not authorized to remove this order");
        }

        if (order.getStatus() != OrderStatus.COLLECTED &&
            order.getStatus() != OrderStatus.CANCELLED &&
            order.getStatus() != OrderStatus.REJECTED) {
            throw new IllegalStateException("Active orders cannot be removed from history. Current status: " + order.getStatus());
        }

        order.setHiddenForCustomer(true);
        orderRepository.save(order);
    }

    @Transactional
    public OrderResponse cancelOrder(UUID orderId, String currentUserEmail) {
        User customer = getCustomerUser(currentUserEmail);
        Order order = getOrderEntityById(orderId);

        if (!order.getCustomer().getId().equals(customer.getId())) {
            throw new AccessDeniedException("You are not authorized to cancel this order");
        }

        if (order.getStatus() != OrderStatus.PENDING 
                && order.getStatus() != OrderStatus.AWAITING_BROKERAGE 
                && order.getStatus() != OrderStatus.CONFIRMED) {
            throw new IllegalStateException("Only orders prior to preparation can be cancelled. Current status: " + order.getStatus());
        }

        order.setStatus(OrderStatus.CANCELLED);
        restoreStockForOrder(order);

        // Process independent brokerage refunds for any verified payments
        cashfreePaymentService.processBrokerageRefundsOnCancellation(order, "Order cancelled by customer");

        Order updatedOrder = orderRepository.save(order);

        notificationService.createNotification(
                updatedOrder.getShop().getOwner(),
                NotificationType.ORDER_CANCELLED,
                "Order Cancelled",
                "An order was cancelled by customer.",
                updatedOrder.getId(),
                updatedOrder.getShop().getId()
        );

        return toOrderResponse(updatedOrder, Role.CUSTOMER);
    }

    @Transactional(readOnly = true)
    public CustomerExpenseSummaryResponse getCustomerExpenseSummary(String currentUserEmail) {
        User customer = getCustomerUser(currentUserEmail);
        List<Order> customerOrders = orderRepository.findByCustomerOrderByCreatedAtDesc(customer);

        List<Order> validOrders = customerOrders.stream()
                .filter(o -> o.getStatus() != OrderStatus.CANCELLED && o.getStatus() != OrderStatus.REJECTED)
                .collect(Collectors.toList());

        long completedOrders = customerOrders.stream()
                .filter(o -> o.getStatus() == OrderStatus.COLLECTED)
                .count();

        long activeOrders = customerOrders.stream()
                .filter(o -> o.getStatus() == OrderStatus.PENDING ||
                             o.getStatus() == OrderStatus.CONFIRMED ||
                             o.getStatus() == OrderStatus.PREPARING ||
                             o.getStatus() == OrderStatus.READY_FOR_PICKUP)
                .count();

        BigDecimal totalSpent = validOrders.stream()
                .map(Order::getTotalAmount)
                .filter(java.util.Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal averageOrderValue = BigDecimal.ZERO;
        long divisor = completedOrders > 0 ? completedOrders : validOrders.size();
        if (divisor > 0 && totalSpent.compareTo(BigDecimal.ZERO) > 0) {
            averageOrderValue = totalSpent.divide(BigDecimal.valueOf(divisor), 2, RoundingMode.HALF_UP);
        }

        return CustomerExpenseSummaryResponse.builder()
                .totalSpent(totalSpent.setScale(2, RoundingMode.HALF_UP))
                .completedOrders(completedOrders)
                .totalOrders((long) validOrders.size())
                .activeOrders(activeOrders)
                .averageOrderValue(averageOrderValue.setScale(2, RoundingMode.HALF_UP))
                .build();
    }

    @Transactional(readOnly = true)
    public OrderPageResponse getShopOrders(String currentUserEmail, OrderStatus status, int page, int size) {
        User owner = getShopOwnerUser(currentUserEmail);
        List<Shop> shops = shopRepository.findByOwner(owner);

        PageRequest pageRequest = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<Order> orderPage;
        if (status != null) {
            orderPage = orderRepository.findByShopInAndStatus(shops, status, pageRequest);
        } else {
            orderPage = orderRepository.findByShopIn(shops, pageRequest);
        }

        List<OrderResponse> content = toOrderResponses(orderPage.getContent(), Role.SHOP_OWNER);

        return OrderPageResponse.builder()
                .content(content)
                .page(orderPage.getNumber())
                .size(orderPage.getSize())
                .totalElements(orderPage.getTotalElements())
                .totalPages(orderPage.getTotalPages())
                .hasNext(orderPage.hasNext())
                .build();
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getShopOrders(String currentUserEmail) {
        User owner = getShopOwnerUser(currentUserEmail);
        List<Shop> shops = shopRepository.findByOwner(owner);
        if (shops.isEmpty()) {
            return Collections.emptyList();
        }
        return toOrderResponses(orderRepository.findByShopInOrderByCreatedAtDesc(shops), Role.SHOP_OWNER);
    }

    @Transactional(readOnly = true)
    public OrderResponse getShopOrderById(UUID orderId, String currentUserEmail) {
        User owner = getShopOwnerUser(currentUserEmail);
        Order order = getOrderEntityById(orderId);

        if (!order.getShop().getOwner().getId().equals(owner.getId())) {
            throw new AccessDeniedException("You are not authorized to view orders for this shop");
        }

        return toOrderResponse(order, Role.SHOP_OWNER);
    }

    @Transactional
    public OrderResponse confirmOrder(UUID orderId, String currentUserEmail) {
        User owner = getShopOwnerUser(currentUserEmail);
        Order order = getOrderEntityById(orderId);

        if (!order.getShop().getOwner().getId().equals(owner.getId())) {
            throw new AccessDeniedException("You are not authorized to manage orders for this shop");
        }

        if (order.getStatus() != OrderStatus.PENDING) {
            throw new IllegalStateException("Only PENDING orders can be confirmed. Current status: " + order.getStatus());
        }

        // Acceptance moves order to AWAITING_BROKERAGE until both customer and shop payments succeed
        order.setStatus(OrderStatus.AWAITING_BROKERAGE);
        Order updatedOrder = orderRepository.save(order);

        // Notify customer that shop accepted order and customer brokerage payment is required
        notificationService.createNotification(
                updatedOrder.getCustomer(),
                NotificationType.BROKERAGE_PAYMENT_REQUIRED,
                "Order Accepted - Brokerage Payment Required",
                String.format("Shop '%s' accepted your order #%s. Please pay customer brokerage of ₹%s to proceed.",
                        updatedOrder.getShop().getShopName(),
                        updatedOrder.getId().toString().substring(0, 8),
                        updatedOrder.getCustomerBrokerageAmount()),
                updatedOrder.getId(),
                updatedOrder.getShop().getId()
        );

        // Notify shop owner that shop brokerage payment is required
        notificationService.createNotification(
                owner,
                NotificationType.BROKERAGE_PAYMENT_REQUIRED,
                "Order Accepted - Shop Brokerage Required",
                String.format("You accepted order #%s. Please pay shop brokerage of ₹%s to unlock customer details and proceed to fulfillment.",
                        updatedOrder.getId().toString().substring(0, 8),
                        updatedOrder.getShopBrokerageAmount()),
                updatedOrder.getId(),
                updatedOrder.getShop().getId()
        );

        return toOrderResponse(updatedOrder, Role.SHOP_OWNER);
    }

    @Transactional
    public OrderResponse rejectOrder(UUID orderId, String currentUserEmail) {
        User owner = getShopOwnerUser(currentUserEmail);
        Order order = getOrderEntityById(orderId);

        if (!order.getShop().getOwner().getId().equals(owner.getId())) {
            throw new AccessDeniedException("You are not authorized to manage orders for this shop");
        }

        if (order.getStatus() != OrderStatus.PENDING && order.getStatus() != OrderStatus.AWAITING_BROKERAGE) {
            throw new IllegalStateException("Only PENDING or AWAITING_BROKERAGE orders can be rejected. Current status: " + order.getStatus());
        }

        order.setStatus(OrderStatus.REJECTED);
        restoreStockForOrder(order);

        // Process any refunds if brokerage was already paid
        cashfreePaymentService.processBrokerageRefundsOnCancellation(order, "Order rejected by shop owner");

        Order updatedOrder = orderRepository.save(order);

        notificationService.createNotification(
                updatedOrder.getCustomer(),
                NotificationType.ORDER_REJECTED,
                "Order Rejected",
                "Your order was rejected.",
                updatedOrder.getId(),
                updatedOrder.getShop().getId()
        );

        return toOrderResponse(updatedOrder, Role.SHOP_OWNER);
    }

    @Transactional
    public OrderResponse startPreparing(UUID orderId, String currentUserEmail) {
        User owner = getShopOwnerUser(currentUserEmail);
        Order order = getOrderEntityById(orderId);

        if (!order.getShop().getOwner().getId().equals(owner.getId())) {
            throw new AccessDeniedException("You are not authorized to manage orders for this shop");
        }

        if (order.getStatus() == OrderStatus.AWAITING_BROKERAGE || !order.isBrokerageFullyPaid()) {
            throw new IllegalStateException("Cannot start preparing until both customer and shop brokerage payments are verified.");
        }

        if (order.getStatus() != OrderStatus.CONFIRMED) {
            throw new IllegalStateException("Only CONFIRMED orders can be moved to PREPARING. Current status: " + order.getStatus());
        }

        order.setStatus(OrderStatus.PREPARING);
        Order updatedOrder = orderRepository.save(order);

        notificationService.createNotification(
                updatedOrder.getCustomer(),
                NotificationType.ORDER_PREPARING,
                "Order Preparation Started",
                "Your order is now being prepared.",
                updatedOrder.getId(),
                updatedOrder.getShop().getId()
        );

        return toOrderResponse(updatedOrder, Role.SHOP_OWNER);
    }

    @Transactional
    public OrderResponse markOrderReadyForPickup(UUID orderId, String currentUserEmail) {
        User owner = getShopOwnerUser(currentUserEmail);
        Order order = getOrderEntityById(orderId);

        if (!order.getShop().getOwner().getId().equals(owner.getId())) {
            throw new AccessDeniedException("You are not authorized to manage orders for this shop");
        }

        if (order.getStatus() != OrderStatus.PREPARING) {
            throw new IllegalStateException("Only PREPARING orders can be marked READY_FOR_PICKUP. Current status: " + order.getStatus());
        }

        Optional<PickupSlot> slotOpt = pickupSlotRepository.findByOrder(order);
        if (slotOpt.isPresent()) {
            PickupSlot slot = slotOpt.get();
            if (slot.getStatus() == PickupSlotStatus.REQUESTED) {
                // Shop owner marking the order ready implicitly confirms the customer's requested slot
                // (including when confirmed at or after the slot start time).
                slot.setStatus(PickupSlotStatus.ACCEPTED);
                pickupSlotRepository.save(slot);
            } else if (slot.getStatus() != PickupSlotStatus.ACCEPTED && slot.getStatus() != PickupSlotStatus.CUSTOMER_ACCEPTED) {
                throw new IllegalStateException("Cannot mark order READY_FOR_PICKUP without a confirmed pickup slot. Current slot status: " + slot.getStatus());
            }
        }

        order.setStatus(OrderStatus.READY_FOR_PICKUP);
        Order updatedOrder = orderRepository.save(order);

        notificationService.createNotification(
                updatedOrder.getCustomer(),
                NotificationType.ORDER_READY_FOR_PICKUP,
                "Order Ready for Pickup",
                "Your order is ready for pickup.",
                updatedOrder.getId(),
                updatedOrder.getShop().getId()
        );

        return toOrderResponse(updatedOrder, Role.SHOP_OWNER);
    }

    @Transactional
    public OrderResponse completeOrder(UUID orderId, String currentUserEmail) {
        User owner = getShopOwnerUser(currentUserEmail);
        Order order = getOrderEntityById(orderId);

        if (!order.getShop().getOwner().getId().equals(owner.getId())) {
            throw new AccessDeniedException("You are not authorized to manage orders for this shop");
        }

        if (order.getStatus() == OrderStatus.COLLECTED) {
            throw new IllegalStateException("Order has already been collected");
        }

        if (order.getStatus() != OrderStatus.READY_FOR_PICKUP) {
            throw new IllegalStateException("Only READY_FOR_PICKUP orders can be marked as COLLECTED. Current status: " + order.getStatus());
        }

        order.setStatus(OrderStatus.COLLECTED);
        Order updatedOrder = orderRepository.save(order);

        pickupOtpRepository.findByOrder(order).ifPresent(otp -> {
            otp.setConsumed(true);
            otp.setConsumedAt(LocalDateTime.now());
            pickupOtpRepository.save(otp);
        });

        notificationService.createNotification(
                updatedOrder.getCustomer(),
                NotificationType.ORDER_COLLECTED,
                "Order Collected",
                "Your order has been collected.",
                updatedOrder.getId(),
                updatedOrder.getShop().getId()
        );

        return toOrderResponse(updatedOrder, Role.SHOP_OWNER);
    }

    private List<OrderResponse> toOrderResponses(List<Order> orders, Role viewerRole) {
        if (orders == null || orders.isEmpty()) {
            return Collections.emptyList();
        }
        List<UUID> orderIds = orders.stream().map(Order::getId).collect(Collectors.toList());
        Map<UUID, PickupSlotResponse> slotsByOrderId = pickupSlotRepository.findByOrderIdIn(orderIds).stream()
                .collect(Collectors.toMap(
                        slot -> slot.getOrder().getId(),
                        PickupSlotResponse::fromEntity,
                        (first, second) -> first
                ));
        return orders.stream()
                .map(order -> OrderResponse.fromEntity(order, slotsByOrderId.get(order.getId()), viewerRole))
                .collect(Collectors.toList());
    }

    private OrderResponse toOrderResponse(Order order, Role viewerRole) {
        PickupSlotResponse slotResponse = pickupSlotRepository.findByOrder(order)
                .map(PickupSlotResponse::fromEntity)
                .orElse(null);
        return OrderResponse.fromEntity(order, slotResponse, viewerRole);
    }

    private OrderResponse toOrderResponse(Order order) {
        return toOrderResponse(order, null);
    }

    private void restoreStockForOrder(Order order) {
        for (OrderItem item : order.getItems()) {
            productRepository.findByIdWithLock(item.getProduct().getId()).ifPresent(product -> {
                int restoredStock = product.getStockQuantity() + item.getQuantity();
                product.setStockQuantity(restoredStock);
                if (restoredStock > 0) {
                    product.setAvailable(true);
                }
                productRepository.save(product);
            });
        }
    }

    private User getCustomerUser(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new UsernameNotFoundException("User not found with email: " + email));

        if (user.getRole() != Role.CUSTOMER) {
            throw new AccessDeniedException("Only CUSTOMER users can perform customer order operations");
        }
        return user;
    }

    private User getShopOwnerUser(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new UsernameNotFoundException("User not found with email: " + email));

        if (user.getRole() != Role.SHOP_OWNER) {
            throw new AccessDeniedException("Only SHOP_OWNER users can perform shop order operations");
        }
        return user;
    }

    private Order getOrderEntityById(UUID orderId) {
        return orderRepository.findById(orderId)
                .orElseThrow(() -> new OrderNotFoundException("Order not found with ID: " + orderId));
    }
}
