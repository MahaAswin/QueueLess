package com.queueless.backend.order;

import com.queueless.backend.notification.NotificationService;
import com.queueless.backend.payment.cashfree.CashfreePaymentService;
import com.queueless.backend.product.ProductRepository;
import com.queueless.backend.revenue.BrokerageService;
import com.queueless.backend.shop.Shop;
import com.queueless.backend.shop.ShopRepository;
import com.queueless.backend.slot.PickupSlot;
import com.queueless.backend.slot.PickupSlotRepository;
import com.queueless.backend.slot.PickupSlotStatus;
import com.queueless.backend.user.Role;
import com.queueless.backend.user.User;
import com.queueless.backend.user.UserRepository;
import com.queueless.backend.verification.PickupOtpRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OrderReadyWithRequestedSlotTest {

    @Mock private OrderRepository orderRepository;
    @Mock private UserRepository userRepository;
    @Mock private ShopRepository shopRepository;
    @Mock private ProductRepository productRepository;
    @Mock private PickupSlotRepository pickupSlotRepository;
    @Mock private PickupOtpRepository pickupOtpRepository;
    @Mock private NotificationService notificationService;
    @Mock private BrokerageService brokerageService;
    @Mock private CashfreePaymentService cashfreePaymentService;

    @InjectMocks
    private OrderService orderService;

    @Test
    @DisplayName("Marking order ready auto-accepts a REQUESTED pickup slot and sets order READY_FOR_PICKUP")
    void markReadyAutoAcceptsRequestedSlot() {
        User owner = User.builder().id(UUID.randomUUID()).email("owner@shop.com").role(Role.SHOP_OWNER).build();
        User customer = User.builder().id(UUID.randomUUID()).email("cust@test.com").role(Role.CUSTOMER).build();
        Shop shop = Shop.builder().id(UUID.randomUUID()).shopName("Test Cafe").owner(owner).build();

        Order order = Order.builder()
                .id(UUID.randomUUID())
                .customer(customer)
                .shop(shop)
                .totalAmount(new BigDecimal("200.00"))
                .status(OrderStatus.PREPARING)
                .build();

        PickupSlot slot = PickupSlot.builder()
                .id(UUID.randomUUID())
                .order(order)
                .pickupDate(LocalDate.now())
                .requestedStartTime(LocalTime.now().minusMinutes(10))
                .requestedEndTime(LocalTime.now().plusMinutes(5))
                .status(PickupSlotStatus.REQUESTED)
                .build();

        when(userRepository.findByEmail("owner@shop.com")).thenReturn(Optional.of(owner));
        when(orderRepository.findById(order.getId())).thenReturn(Optional.of(order));
        when(pickupSlotRepository.findByOrder(order)).thenReturn(Optional.of(slot));
        when(pickupSlotRepository.save(any(PickupSlot.class))).thenAnswer(inv -> inv.getArgument(0));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        var response = orderService.markOrderReadyForPickup(order.getId(), "owner@shop.com");

        assertThat(slot.getStatus()).isEqualTo(PickupSlotStatus.ACCEPTED);
        assertThat(order.getStatus()).isEqualTo(OrderStatus.READY_FOR_PICKUP);
        assertThat(response.getStatus()).isEqualTo(OrderStatus.READY_FOR_PICKUP);
        verify(pickupSlotRepository).save(slot);
        verify(orderRepository).save(order);
    }

    @Test
    @DisplayName("Marking order ready still rejects when slot is COUNTER_PROPOSED")
    void markReadyRejectsCounterProposedSlot() {
        User owner = User.builder().id(UUID.randomUUID()).email("owner@shop.com").role(Role.SHOP_OWNER).build();
        User customer = User.builder().id(UUID.randomUUID()).email("cust@test.com").role(Role.CUSTOMER).build();
        Shop shop = Shop.builder().id(UUID.randomUUID()).shopName("Test Cafe").owner(owner).build();

        Order order = Order.builder()
                .id(UUID.randomUUID())
                .customer(customer)
                .shop(shop)
                .totalAmount(new BigDecimal("200.00"))
                .status(OrderStatus.PREPARING)
                .build();

        PickupSlot slot = PickupSlot.builder()
                .id(UUID.randomUUID())
                .order(order)
                .pickupDate(LocalDate.now())
                .requestedStartTime(LocalTime.now())
                .requestedEndTime(LocalTime.now().plusMinutes(15))
                .status(PickupSlotStatus.COUNTER_PROPOSED)
                .build();

        when(userRepository.findByEmail("owner@shop.com")).thenReturn(Optional.of(owner));
        when(orderRepository.findById(order.getId())).thenReturn(Optional.of(order));
        when(pickupSlotRepository.findByOrder(order)).thenReturn(Optional.of(slot));

        assertThatThrownBy(() -> orderService.markOrderReadyForPickup(order.getId(), "owner@shop.com"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("COUNTER_PROPOSED");
    }
}
