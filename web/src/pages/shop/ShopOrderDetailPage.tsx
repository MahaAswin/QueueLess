import React from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  User,
  Clock,
  KeyRound,
  Package,
  RefreshCw,
  AlertCircle,
  Calendar,
  ShieldAlert,
  ShieldCheck,
  Phone,
  Mail,
} from 'lucide-react';
import { useShopOrderDetail } from './hooks/useShopOrderDetail';
import { OrderTimeline } from '../customer/orders/OrderTimeline';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { paymentApi } from '../../api/paymentApi';
import { launchCashfreeCheckout } from '../../utils/cashfree';
import {
  formatCurrency,
  formatOrderId,
  formatDateLong,
  formatDateShort,
  formatTimeLabel,
  formatSlotWindow,
  formatSlotDate,
  getOrderStatusMeta,
} from '../../utils/formatters';
import { ShopOrderActions } from './components/ShopOrderActions';
import { SLOT_STATUS_META } from '../../types/slot.types';

export const ShopOrderDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const {
    order,
    loading,
    error,
    actionLoading,
    handleConfirm,
    handleReject,
    handleStartPreparing,
    handleMarkReady,
    refetch,
  } = useShopOrderDetail(id);

  const [payingShopBrokerage, setPayingShopBrokerage] = React.useState(false);
  const [shopBrokerageMessage, setShopBrokerageMessage] = React.useState<string | null>(null);

  const handlePayShopBrokerage = async () => {
    if (!order) return;
    setPayingShopBrokerage(true);
    setShopBrokerageMessage(null);
    try {
      // 1. Create or retrieve Cashfree payment session
      const initRes = await paymentApi.initiateBrokeragePayment(order.id);

      // 2. Open Cashfree Checkout popup modal
      if (initRes.paymentSessionId) {
        try {
          const checkoutResult = await launchCashfreeCheckout(initRes.paymentSessionId, initRes.environment);
          if (checkoutResult.error) {
            console.warn('Cashfree checkout modal interaction:', checkoutResult.error);
          }
        } catch (checkoutErr) {
          console.warn('Cashfree checkout popup notice:', checkoutErr);
        }
      }

      // 3. Verify payment status on backend
      const verifyRes = await paymentApi.verifyBrokeragePayment({
        orderId: order.id,
        gatewayOrderId: initRes.gatewayOrderId,
      });

      if (verifyRes.shopBrokerageStatus === 'SUCCESS') {
        setShopBrokerageMessage('Shop brokerage paid successfully via Cashfree!');
      } else {
        setShopBrokerageMessage('Shop brokerage payment is pending. Please complete the Cashfree payment.');
      }
      await refetch();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        (err instanceof Error ? err.message : 'Failed to process shop brokerage payment');
      setShopBrokerageMessage(msg);
    } finally {
      setPayingShopBrokerage(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div className="skeleton" style={{ height: 32, width: 200 }} />
        <div className="skeleton" style={{ height: 120, borderRadius: 'var(--radius-lg)' }} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 24 }}>
          <div className="skeleton" style={{ height: 260, borderRadius: 'var(--radius-lg)' }} />
          <div className="skeleton" style={{ height: 260, borderRadius: 'var(--radius-lg)' }} />
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div
        className="card"
        style={{
          maxWidth: 520,
          margin: '40px auto',
          textAlign: 'center',
          padding: '48px 32px',
        }}
      >
        <AlertCircle size={40} color="var(--color-error)" style={{ marginBottom: 12 }} />
        <h2 style={{ fontSize: 20, fontWeight: 800, marginBottom: 8 }}>Order Not Found</h2>
        <p style={{ color: 'var(--color-text-muted)', fontSize: 14, marginBottom: 20 }}>
          {error || 'The requested order could not be found or you do not have permission to access it.'}
        </p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
          <Button variant="outline" size="md" onClick={() => refetch()}>
            Retry
          </Button>
          <Button variant="primary" size="md" onClick={() => navigate('/shop-owner/orders')}>
            Back to Orders
          </Button>
        </div>
      </div>
    );
  }

  const meta = getOrderStatusMeta(order.status);
  const isSlotCounterProposed = order.pickupSlot?.status === 'COUNTER_PROPOSED';
  const isSlotConfirmed =
    order.pickupSlot?.status === 'ACCEPTED' ||
    order.pickupSlot?.status === 'CUSTOMER_ACCEPTED';
  const slotStatusMeta = order.pickupSlot?.status
    ? SLOT_STATUS_META[order.pickupSlot.status as keyof typeof SLOT_STATUS_META]
    : null;

  const slotFormatted = formatSlotWindow(order.pickupSlot);
  const slotDate = formatSlotDate(order.pickupSlot);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Top Header Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: 16,
        }}
      >
        <div>
          <Link
            to="/shop-owner/orders"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 13,
              fontWeight: 700,
              color: 'var(--color-primary-deep)',
              textDecoration: 'none',
              marginBottom: 10,
            }}
          >
            <ArrowLeft size={16} />
            <span>Back to Orders List</span>
          </Link>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <h1
              style={{
                fontSize: 24,
                fontWeight: 800,
                color: 'var(--color-text-main)',
                fontFamily: 'var(--font-heading)',
                margin: 0,
              }}
            >
              Order {formatOrderId(order.id)}
            </h1>
            <Badge variant={meta.badgeVariant}>{meta.label}</Badge>
          </div>

          <p style={{ color: 'var(--color-text-muted)', fontSize: 13.5, marginTop: 4 }}>
            Placed on {formatDateLong(order.createdAt)} • Customer: <strong>{order.customerName || 'Customer'}</strong>
          </p>
        </div>

        {/* Action Controls */}
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <Button
            variant="outline"
            size="md"
            onClick={() => refetch()}
            icon={<RefreshCw size={15} className={actionLoading ? 'spin' : ''} />}
          >
            Refresh
          </Button>

          <ShopOrderActions
            orderId={order.id}
            status={order.status}
            slotStatus={order.pickupSlot?.status}
            isLoading={actionLoading}
            onConfirm={handleConfirm}
            onReject={handleReject}
            onStartPreparing={handleStartPreparing}
            onMarkReady={handleMarkReady}
            size="md"
          />
        </div>
      </div>

      {/* Counter-Proposed Notice Banner */}
      {isSlotCounterProposed && (
        <div
          className="card"
          style={{
            padding: '16px 20px',
            backgroundColor: '#FEF3C7',
            borderColor: '#F59E0B',
            display: 'flex',
            alignItems: 'flex-start',
            gap: 14,
            borderRadius: 'var(--radius-lg)',
          }}
        >
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 'var(--radius-md)',
              backgroundColor: '#FDE68A',
              color: '#B45309',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Clock size={20} />
          </div>

          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 14.5, color: '#92400E' }}>
                Waiting for customer confirmation of the proposed pickup slot.
              </strong>
              <Badge variant="warning">Awaiting Customer</Badge>
            </div>
            <p style={{ fontSize: 13, color: '#78350F', margin: '4px 0 0 0', lineHeight: 1.4 }}>
              You proposed:{' '}
              <strong>
                {order.pickupSlot?.proposedStartTime && order.pickupSlot?.proposedEndTime
                  ? `${formatTimeLabel(order.pickupSlot.proposedStartTime)} – ${formatTimeLabel(order.pickupSlot.proposedEndTime)}`
                  : 'Alternative time'}
              </strong>
              {order.pickupSlot?.proposedDate ? ` on ${formatDateShort(order.pickupSlot.proposedDate)}` : ''}.
              The customer must accept this slot before the order can be marked ready for pickup.
            </p>
          </div>
        </div>
      )}

      {/* Shop Brokerage Payment Banner */}
      {(order.status === 'AWAITING_BROKERAGE' || (order.shopBrokerageStatus && order.shopBrokerageStatus !== 'SUCCESS')) && (
        <div
          className="card"
          style={{
            padding: '18px 22px',
            backgroundColor: '#EFF6FF',
            borderColor: '#3B82F6',
            borderRadius: 'var(--radius-lg)',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            boxShadow: '0 4px 12px rgba(59, 130, 246, 0.12)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: '#DBEAFE',
                  color: '#1D4ED8',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <ShieldAlert size={22} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <h3 style={{ fontSize: 16, fontWeight: 800, color: '#1E3A8A', margin: 0 }}>
                    Shop Brokerage Fee Required
                  </h3>
                  <Badge variant={order.shopBrokerageStatus === 'SUCCESS' ? 'success' : 'warning'}>
                    {order.shopBrokerageStatus === 'SUCCESS' ? 'Shop Brokerage Paid' : 'Awaiting Shop Payment'}
                  </Badge>
                </div>
                <p style={{ color: '#1E40AF', fontSize: 13.5, margin: '6px 0 0 0', lineHeight: 1.5 }}>
                  Please complete the shop brokerage fee payment of{' '}
                  <strong>{formatCurrency(order.shopBrokerageAmount || order.totalAmount * 0.01)}</strong> (1.00%) via Cashfree.
                  Customer personal contact details will be automatically unlocked once both parties' brokerage payments are verified.
                </p>
                {shopBrokerageMessage && (
                  <div style={{ marginTop: 8, fontSize: 13, fontWeight: 600, color: '#15803D' }}>
                    {shopBrokerageMessage}
                  </div>
                )}
              </div>
            </div>

            {order.shopBrokerageStatus !== 'SUCCESS' && (
              <Button
                variant="primary"
                size="md"
                isLoading={payingShopBrokerage}
                onClick={handlePayShopBrokerage}
                icon={<ShieldCheck size={16} />}
              >
                Pay Shop Brokerage {formatCurrency(order.shopBrokerageAmount || order.totalAmount * 0.01)}
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Progress Timeline Tracker */}
      <OrderTimeline status={order.status} updatedAt={order.updatedAt} />

      {/* Main 2-Column Details Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 24,
          alignItems: 'flex-start',
        }}
      >
        {/* Left Column: Basket Items & Customer Details */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Order Items Table Card */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div
              style={{
                padding: '16px 20px',
                borderBottom: '1px solid var(--color-border)',
                backgroundColor: 'var(--color-surface-subtle)',
                fontWeight: 700,
                fontSize: 14,
                color: 'var(--color-text-main)',
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <span>Basket Items ({order.items?.length || 0})</span>
              <span style={{ fontSize: 12.5, color: 'var(--color-text-muted)' }}>Prices in INR (₹)</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {order.items?.map((item, idx) => {
                const unitPrice =
                  typeof item.unitPrice === 'number'
                    ? item.unitPrice
                    : parseFloat(String(item.unitPrice)) || 0;
                const subtotal =
                  typeof item.subtotal === 'number'
                    ? item.subtotal
                    : unitPrice * item.quantity;

                return (
                  <div
                    key={item.id || idx}
                    style={{
                      padding: '16px 20px',
                      borderBottom:
                        idx < (order.items?.length || 0) - 1
                          ? '1px solid var(--color-border-subtle)'
                          : 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 16,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: 'var(--color-light-sage)',
                          color: 'var(--color-primary-deep)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <Package size={20} />
                      </div>

                      <div>
                        <div style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--color-text-main)' }}>
                          {item.productName}
                        </div>
                        <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)', marginTop: 2 }}>
                          {item.quantity} × {formatCurrency(unitPrice)}
                        </div>
                      </div>
                    </div>

                    <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--color-text-main)' }}>
                      {formatCurrency(subtotal)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Customer Profile Card */}
          <div className="card">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12,
              }}
            >
              <div
                style={{
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: 'var(--color-primary-deep)',
                  letterSpacing: 0.6,
                  textTransform: 'uppercase',
                }}
              >
                CUSTOMER INFORMATION
              </div>
              <Badge variant={order.detailsUnlocked ? 'success' : 'warning'}>
                {order.detailsUnlocked ? 'Details Unlocked' : 'Protected'}
              </Badge>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 'var(--radius-full)',
                  backgroundColor: order.detailsUnlocked ? 'var(--color-primary-subtle)' : '#F3F4F6',
                  color: order.detailsUnlocked ? 'var(--color-primary-deep)' : '#6B7280',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: 16,
                }}
              >
                {order.detailsUnlocked && order.customerName ? order.customerName.charAt(0).toUpperCase() : <User size={20} />}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--color-text-main)' }}>
                  {order.detailsUnlocked ? order.customerName : 'Protected Customer'}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)', marginTop: 2 }}>
                  Customer ID: <code style={{ fontSize: 11 }}>{order.customerId || 'Registered User'}</code>
                </div>
              </div>
            </div>

            {order.detailsUnlocked ? (
              <div
                style={{
                  marginTop: 16,
                  paddingTop: 14,
                  borderTop: '1px solid var(--color-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: 'var(--color-text-main)' }}>
                  <Phone size={15} color="var(--color-primary-deep)" />
                  <span>{order.customerPhone || 'Phone unavailable'}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: 'var(--color-text-main)' }}>
                  <Mail size={15} color="var(--color-primary-deep)" />
                  <span>{order.customerEmail || 'Email unavailable'}</span>
                </div>
              </div>
            ) : (
              <div
                style={{
                  marginTop: 14,
                  padding: '10px 12px',
                  backgroundColor: '#FEF3C7',
                  borderRadius: 'var(--radius-md)',
                  fontSize: 12.5,
                  color: '#92400E',
                  lineHeight: 1.4,
                  display: 'flex',
                  gap: 8,
                  alignItems: 'flex-start',
                }}
              >
                <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>
                  Customer phone and email are protected by QueueLess Privacy Shield. They will unlock automatically after both customer (0.5%) and shop (1%) brokerage payments are verified.
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Payment & Pickup Schedule */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Payment Summary */}
          <div className="card">
            <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 16 }}>
              Payment Summary
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                <span style={{ color: 'var(--color-text-muted)' }}>Items Subtotal</span>
                <span style={{ fontWeight: 600 }}>{formatCurrency(order.totalAmount)}</span>
              </div>

              <div
                style={{
                  paddingTop: 14,
                  marginTop: 6,
                  borderTop: '1px solid var(--color-border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                }}
              >
                <span style={{ fontSize: 15, fontWeight: 700 }}>Total Paid</span>
                <span
                  style={{
                    fontSize: 22,
                    fontWeight: 800,
                    color: 'var(--color-primary-deep)',
                    fontFamily: 'var(--font-heading)',
                  }}
                >
                  {formatCurrency(order.totalAmount)}
                </span>
              </div>
            </div>
          </div>

          {/* Pickup Slot Details */}
          <div
            className="card"
            style={{
              backgroundColor: isSlotCounterProposed
                ? '#FEF3C7'
                : 'var(--color-light-sage)',
              borderColor: isSlotCounterProposed
                ? '#F59E0B'
                : 'var(--color-sage)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Clock
                  size={18}
                  color={isSlotCounterProposed ? '#B45309' : 'var(--color-primary-deep)'}
                />
                <div
                  style={{
                    fontSize: 14,
                    fontWeight: 800,
                    color: isSlotCounterProposed ? '#92400E' : 'var(--color-primary-deep)',
                  }}
                >
                  Pickup Slot Schedule
                </div>
              </div>

              {slotStatusMeta && (
                <Badge variant={slotStatusMeta.variant}>{slotStatusMeta.label}</Badge>
              )}
            </div>

            <div
              style={{
                backgroundColor: 'var(--color-surface)',
                padding: '14px 16px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border)',
                marginBottom: 12,
              }}
            >
              <div style={{ fontSize: 11, color: 'var(--color-text-light)', textTransform: 'uppercase', fontWeight: 700 }}>
                {isSlotConfirmed ? 'CONFIRMED WINDOW' : isSlotCounterProposed ? 'PROPOSED WINDOW' : 'SCHEDULED WINDOW'}
              </div>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--color-text-main)', marginTop: 4 }}>
                {slotFormatted}
              </div>
              {slotDate && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--color-text-muted)', marginTop: 4 }}>
                  <Calendar size={13} />
                  <span>Date: <strong>{slotDate}</strong></span>
                </div>
              )}
            </div>

            {order.status === 'READY_FOR_PICKUP' && (
              <Link to="/shop-owner/pickup-verification" style={{ textDecoration: 'none' }}>
                <Button
                  variant="primary"
                  size="md"
                  style={{ width: '100%', justifyContent: 'center' }}
                  icon={<KeyRound size={16} />}
                >
                  Verify Pickup OTP
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
