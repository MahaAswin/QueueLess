import { useState, useEffect, useCallback, useMemo } from 'react';
import { shopService } from '../../../services/shopService';
import { orderService } from '../../../services/orderService';
import { pickupService } from '../../../services/pickupService';
import type { QueueMetrics } from '../../../services/shopOwnerService';
import type { Shop } from '../../../types/shop.types';
import type { Order, OrderStatus } from '../../../types/order.types';
import type { PickupSlotResponse } from '../../../types/slot.types';
import { getApiErrorMessage } from '../../../utils/errors';

export const useShopOwnerDashboard = () => {
  const [shops, setShops] = useState<Shop[]>([]);
  const [activeShop, setActiveShop] = useState<Shop | null>(null);
  const [shopsLoading, setShopsLoading] = useState(true);
  const [shopsError, setShopsError] = useState<string | null>(null);

  const [orders, setOrders] = useState<Order[]>([]);
  const [totalOrdersCount, setTotalOrdersCount] = useState(0);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  const [pickupSlots, setPickupSlots] = useState<PickupSlotResponse[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [slotsError, setSlotsError] = useState<string | null>(null);

  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const fetchShops = useCallback(async () => {
    setShopsLoading(true);
    setShopsError(null);
    try {
      const result = await shopService.getMyShops();
      setShops(result);
      if (result.length > 0) {
        setActiveShop((prev) => {
          if (prev && result.some((s) => s.id === prev.id)) {
            return result.find((s) => s.id === prev.id) || result[0];
          }
          return result[0];
        });
      }
    } catch (err: unknown) {
      setShopsError(getApiErrorMessage(err, 'Failed to load shop profile.'));
    } finally {
      setShopsLoading(false);
    }
  }, []);

  const fetchOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      const ordersPage = await orderService.getShopOrders(undefined, 0, 50);
      const list = ordersPage.content || [];
      setOrders(list);
      setTotalOrdersCount(ordersPage.totalElements || list.length);
    } catch (err: unknown) {
      setOrdersError(getApiErrorMessage(err, 'Failed to load store orders.'));
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  const fetchPickupSlots = useCallback(async () => {
    setSlotsLoading(true);
    setSlotsError(null);
    try {
      const slots = await pickupService.getShopPickupSlots();
      setPickupSlots(slots || []);
    } catch (err: unknown) {
      setSlotsError(getApiErrorMessage(err, 'Failed to load pickup slots.'));
    } finally {
      setSlotsLoading(false);
    }
  }, []);

  const fetchDashboard = useCallback(async () => {
    await Promise.allSettled([fetchShops(), fetchOrders(), fetchPickupSlots()]);
  }, [fetchShops, fetchOrders, fetchPickupSlots]);

  useEffect(() => {
    void fetchDashboard();
  }, [fetchDashboard]);

  const statusBreakdown = useMemo<Record<OrderStatus, number>>(() => {
    const breakdown: Record<OrderStatus, number> = {
      PENDING: 0,
      AWAITING_BROKERAGE: 0,
      CONFIRMED: 0,
      ACCEPTED: 0,
      PREPARING: 0,
      READY_FOR_PICKUP: 0,
      COLLECTED: 0,
      COMPLETED: 0,
      CANCELLED: 0,
      REJECTED: 0,
    };
    orders.forEach((order) => {
      if (breakdown[order.status] !== undefined) {
        breakdown[order.status]++;
      }
    });
    return breakdown;
  }, [orders]);

  const queueMetrics = useMemo<QueueMetrics>(() => {
    const waitingConfirmation = statusBreakdown.PENDING;
    const inPreparation =
      (statusBreakdown.CONFIRMED || 0) +
      (statusBreakdown.ACCEPTED || 0) +
      (statusBreakdown.PREPARING || 0);
    const readyAtCounter = statusBreakdown.READY_FOR_PICKUP;
    const totalInQueue = waitingConfirmation + inPreparation + readyAtCounter;
    const pendingSlotsCount = pickupSlots.filter((s) => s.status === 'REQUESTED').length;
    const activeSlotsCount = pickupSlots.filter(
      (s) =>
        s.status === 'ACCEPTED' ||
        s.status === 'CUSTOMER_ACCEPTED' ||
        s.status === 'COUNTER_PROPOSED'
    ).length;

    return {
      waitingConfirmation,
      inPreparation,
      readyAtCounter,
      totalInQueue,
      activeSlotsCount,
      pendingSlotsCount,
    };
  }, [statusBreakdown, pickupSlots]);

  const recentOrders = useMemo(() => orders.slice(0, 10), [orders]);

  const handleConfirmOrder = async (orderId: string) => {
    setActionLoadingId(orderId);
    try {
      await orderService.confirmOrder(orderId);
      await fetchOrders();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to confirm order.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleStartPreparing = async (orderId: string) => {
    setActionLoadingId(orderId);
    try {
      await orderService.startPreparingOrder(orderId);
      await fetchOrders();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to move order to preparing.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleMarkReady = async (orderId: string) => {
    setActionLoadingId(orderId);
    try {
      await orderService.markOrderReady(orderId);
      await fetchOrders();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to mark order ready for pickup.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleRejectOrder = async (orderId: string) => {
    if (!window.confirm('Are you sure you want to reject this order?')) return;
    setActionLoadingId(orderId);
    try {
      await orderService.rejectOrder(orderId);
      await fetchOrders();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to reject order.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const loading = shopsLoading || ordersLoading || slotsLoading;

  return {
    shops,
    activeShop,
    setActiveShop,
    shopsLoading,
    shopsError,
    orders,
    recentOrders,
    totalOrdersCount,
    ordersLoading,
    ordersError,
    pickupSlots,
    slotsLoading,
    slotsError,
    statusBreakdown,
    queueMetrics,
    loading,
    actionLoadingId,
    handleConfirmOrder,
    handleStartPreparing,
    handleMarkReady,
    handleRejectOrder,
    refetchShops: fetchShops,
    refetchOrders: fetchOrders,
    refetchSlots: fetchPickupSlots,
    refetch: fetchDashboard,
  };
};
