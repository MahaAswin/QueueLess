import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { orderService } from '../../../services/orderService';
import { pickupService } from '../../../services/pickupService';
import { cartService } from '../../../services/cartService';
import { useAlert } from '../../../context/AlertContext';
import type { Order } from '../../../types/order.types';
import type { PickupQrResponse } from '../../../types/slot.types';
import { isOrderActive } from './useCustomerOrders';

export const useOrderDetail = (orderId?: string) => {
  const navigate = useNavigate();
  const { showConfirm, showAlert } = useAlert();
  const [order, setOrder] = useState<Order | null>(null);
  const [qrData, setQrData] = useState<PickupQrResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [proposalLoading, setProposalLoading] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);

  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchOrder = useCallback(
    async (silent = false) => {
      if (!orderId) {
        setError('Invalid order ID.');
        setLoading(false);
        return;
      }

      if (!silent) {
        setLoading(true);
      }
      setError(null);

      try {
        const orderData = await orderService.getCustomerOrderById(orderId);
        setOrder(orderData);

        // If order is ready for pickup, attempt to fetch real QR verification token
        if (orderData.status === 'READY_FOR_PICKUP') {
          try {
            const qr = await pickupService.getPickupQR(orderId);
            setQrData(qr);
          } catch {
            // QR endpoint soft fallback
          }
        }
      } catch (err: any) {
        const message =
          err?.response?.status === 404
            ? 'Order not found.'
            : err?.response?.data?.message || 'Unable to load order details.';
        if (!silent) {
          setError(message);
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [orderId]
  );

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  // Live polling for active orders
  const isOrderCurrentlyActive = Boolean(order && isOrderActive(order.status));

  useEffect(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }

    if (isOrderCurrentlyActive) {
      pollTimerRef.current = setInterval(() => {
        fetchOrder(true);
      }, 10000);
    }

    return () => {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, [isOrderCurrentlyActive, fetchOrder]);

  // Handle counter proposal acceptance
  const handleAcceptProposal = async () => {
    const slotId = order?.pickupSlot?.slotId || order?.pickupSlot?.id;
    if (!slotId) return;

    setProposalLoading(true);
    try {
      await pickupService.customerAcceptSlot(slotId);
      await fetchOrder(false);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to accept the proposed pickup slot.');
    } finally {
      setProposalLoading(false);
    }
  };

  // Handle counter proposal rejection
  const handleRejectProposal = () => {
    const slotId = order?.pickupSlot?.slotId || order?.pickupSlot?.id;
    if (!slotId) return;

    showConfirm({
      title: 'Decline Proposed Time?',
      message: 'Are you sure you want to decline the proposed pickup time?',
      type: 'warning',
      hint: 'You can request a different pickup slot after declining this proposal.',
      confirmLabel: 'Decline Time',
      cancelLabel: 'Keep Proposal',
      danger: true,
      onConfirm: async () => {
        setProposalLoading(true);
        try {
          await pickupService.customerRejectSlot(slotId);
          await fetchOrder(false);
        } catch (err: any) {
          showAlert(err?.response?.data?.message || 'Failed to decline the proposed pickup slot.');
        } finally {
          setProposalLoading(false);
        }
      },
    });
  };

  // Cancel order
  const handleCancelOrder = () => {
    if (!orderId) return;

    showConfirm({
      title: 'Cancel Order?',
      message: 'Are you sure you want to cancel this order?',
      type: 'warning',
      hint: 'Once cancelled, reserved items are released back to the shop. Any eligible brokerage refund follows active platform policy.',
      confirmLabel: 'Yes, Cancel Order',
      cancelLabel: 'Keep Order',
      danger: true,
      onConfirm: async () => {
        setCancelling(true);
        try {
          await orderService.cancelOrder(orderId);
          await fetchOrder(false);
        } catch (err: any) {
          showAlert(err?.response?.data?.message || 'Unable to cancel this order.');
        } finally {
          setCancelling(false);
        }
      },
    });
  };

  // Reorder
  const handleReorder = async () => {
    if (!order || !order.items || order.items.length === 0) return;

    setReordering(true);
    try {
      await Promise.all(
        order.items
          .filter((item) => Boolean(item.productId))
          .map((item) => cartService.addToCart(item.productId, item.quantity))
      );
      navigate('/customer/cart');
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to reorder items.');
    } finally {
      setReordering(false);
    }
  };

  return {
    order,
    qrData,
    loading,
    error,
    cancelling,
    reordering,
    proposalLoading,
    showQRModal,
    setShowQRModal,
    handleAcceptProposal,
    handleRejectProposal,
    handleCancelOrder,
    handleReorder,
    refetch: fetchOrder,
  };
};
