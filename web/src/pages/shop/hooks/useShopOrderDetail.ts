import { useState, useEffect, useCallback, useRef } from 'react';
import { orderService } from '../../../services/orderService';
import { useAlert } from '../../../context/AlertContext';
import type { Order } from '../../../types/order.types';

export const useShopOrderDetail = (orderId?: string) => {
  const { showConfirm, showAlert } = useAlert();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchOrderDetail = useCallback(async (silent = false) => {
    if (!orderId) {
      setLoading(false);
      return;
    }
    if (!silent) {
      setLoading(true);
    }
    setError(null);
    try {
      const res = await orderService.getShopOrderById(orderId);
      setOrder(res);
    } catch (err: any) {
      if (!silent) {
        setError(
          err?.response?.data?.message || 'Failed to load order details. You may not have access to this order.'
        );
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [orderId]);

  useEffect(() => {
    fetchOrderDetail();
  }, [fetchOrderDetail]);

  // Live polling for active orders so counter-proposal acceptances reflect automatically
  useEffect(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }

    if (
      order &&
      (order.status === 'PENDING' ||
        order.status === 'CONFIRMED' ||
        order.status === 'PREPARING')
    ) {
      pollTimerRef.current = setInterval(() => {
        fetchOrderDetail(true);
      }, 8000);
    }

    return () => {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, [order, fetchOrderDetail]);

  const handleConfirm = async () => {
    if (!orderId) return;
    setActionLoading(true);
    try {
      const updated = await orderService.confirmOrder(orderId);
      setOrder(updated);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to confirm order.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = () => {
    if (!orderId) return;
    showConfirm({
      title: 'Decline Order?',
      message: 'Are you sure you want to decline this order? Stock will be restored.',
      type: 'warning',
      hint: 'Declining restores reserved product stock and notifies the customer immediately.',
      confirmLabel: 'Yes, Decline Order',
      cancelLabel: 'Keep Order',
      danger: true,
      onConfirm: async () => {
        setActionLoading(true);
        try {
          const updated = await orderService.rejectOrder(orderId);
          setOrder(updated);
        } catch (err: any) {
          showAlert(err?.response?.data?.message || 'Failed to decline order.');
        } finally {
          setActionLoading(false);
        }
      },
    });
  };

  const handleStartPreparing = async () => {
    if (!orderId) return;
    setActionLoading(true);
    try {
      const updated = await orderService.startPreparingOrder(orderId);
      setOrder(updated);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to start preparation.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleMarkReady = async () => {
    if (!orderId) return;
    setActionLoading(true);
    try {
      const updated = await orderService.markOrderReady(orderId);
      setOrder(updated);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to mark order ready for pickup.');
    } finally {
      setActionLoading(false);
    }
  };

  return {
    order,
    loading,
    error,
    actionLoading,
    handleConfirm,
    handleReject,
    handleStartPreparing,
    handleMarkReady,
    refetch: fetchOrderDetail,
  };
};
