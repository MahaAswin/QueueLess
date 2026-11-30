import React from 'react';
import { Link } from 'react-router-dom';
import { Check, X, ChefHat, CheckCircle2, KeyRound, Clock } from 'lucide-react';
import type { OrderStatus } from '../../../types/order.types';
import type { PickupSlotStatus } from '../../../types/slot.types';
import { Button } from '../../../components/ui/Button';

interface ShopOrderActionsProps {
  orderId?: string;
  status: OrderStatus;
  slotStatus?: PickupSlotStatus | string;
  isLoading?: boolean;
  onConfirm: () => void;
  onReject: () => void;
  onStartPreparing: () => void;
  onMarkReady: () => void;
  size?: 'sm' | 'md';
}

export const ShopOrderActions: React.FC<ShopOrderActionsProps> = ({
  status,
  slotStatus,
  isLoading = false,
  onConfirm,
  onReject,
  onStartPreparing,
  onMarkReady,
  size = 'sm',
}) => {
  if (status === 'PENDING') {
    return (
      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <Button
          size={size}
          variant="primary"
          disabled={isLoading}
          onClick={(e) => {
            e.stopPropagation();
            onConfirm();
          }}
          icon={<Check size={14} />}
        >
          Accept
        </Button>
        <Button
          size={size}
          variant="danger"
          disabled={isLoading}
          onClick={(e) => {
            e.stopPropagation();
            onReject();
          }}
          icon={<X size={14} />}
        >
          Decline
        </Button>
      </div>
    );
  }

  if (status === 'AWAITING_BROKERAGE') {
    return (
      <Button
        size={size}
        variant="outline"
        disabled={true}
        icon={<Clock size={14} color="#D97706" />}
        title="Awaiting brokerage payments from customer and shop before preparation."
        style={{ opacity: 0.9, color: '#B45309', borderColor: '#FCD34D', backgroundColor: '#FEF3C7' }}
      >
        Awaiting Brokerage
      </Button>
    );
  }

  if (status === 'CONFIRMED' || status === 'ACCEPTED') {
    return (
      <Button
        size={size}
        variant="secondary"
        disabled={isLoading}
        onClick={(e) => {
          e.stopPropagation();
          onStartPreparing();
        }}
        icon={<ChefHat size={14} />}
      >
        Start Prep
      </Button>
    );
  }

  if (status === 'PREPARING') {
    const isSlotPendingCustomer = slotStatus === 'COUNTER_PROPOSED';
    const isSlotRequested = slotStatus === 'REQUESTED';

    if (isSlotPendingCustomer) {
      return (
        <Button
          size={size}
          variant="outline"
          disabled={true}
          icon={<Clock size={14} color="#D97706" />}
          title="Waiting for customer confirmation of the proposed pickup slot."
          style={{ opacity: 0.75, cursor: 'not-allowed', color: '#B45309', borderColor: '#FCD34D', backgroundColor: '#FEF3C7' }}
        >
          Awaiting Slot Approval
        </Button>
      );
    }

    if (isSlotRequested) {
      return (
        <Button
          size={size}
          variant="outline"
          disabled={isLoading}
          onClick={(e) => {
            e.stopPropagation();
            onMarkReady();
          }}
          icon={<Clock size={14} color="#D97706" />}
          title="Customer requested a pickup slot. Please confirm the pickup slot first."
          style={{ color: '#B45309', borderColor: '#FCD34D', backgroundColor: '#FEF3C7' }}
        >
          Confirm Slot First
        </Button>
      );
    }

    return (
      <Button
        size={size}
        variant="primary"
        disabled={isLoading}
        onClick={(e) => {
          e.stopPropagation();
          onMarkReady();
        }}
        icon={<CheckCircle2 size={14} />}
      >
        Mark Ready
      </Button>
    );
  }

  if (status === 'READY_FOR_PICKUP') {
    return (
      <Link
        to="/shop-owner/pickup-verification"
        onClick={(e) => e.stopPropagation()}
        style={{ textDecoration: 'none' }}
      >
        <Button size={size} variant="outline" icon={<KeyRound size={14} />}>
          Verify OTP
        </Button>
      </Link>
    );
  }

  return (
    <span style={{ fontSize: 12.5, color: 'var(--color-text-light)', fontWeight: 500 }}>
      {status === 'COLLECTED' || status === 'COMPLETED' ? 'Completed' : 'Closed'}
    </span>
  );
};
