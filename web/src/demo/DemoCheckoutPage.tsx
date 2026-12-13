import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Clock, ShieldAlert, CheckCircle2, AlertCircle } from 'lucide-react';
import { DEMO_STATE_EVENT, demoService, type DemoPickupSlot } from './demoService';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/feedback/EmptyState';
import { formatCurrency } from '../utils/formatters';

export const DemoCheckoutPage: React.FC = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState(() => demoService.getCart());
  const [slots, setSlots] = useState<DemoPickupSlot[]>(() => demoService.getPickupSlots());
  const [shop, setShop] = useState(() => demoService.getShop());
  const [selectedSlotId, setSelectedSlotId] = useState<string>(() => {
    const firstAvailable = demoService
      .getPickupSlots()
      .find((s) => s.enabled && s.bookedCount < s.maxCapacity);
    return firstAvailable?.id || '';
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    const sync = () => {
      setItems(demoService.getCart());
      const nextSlots = demoService.getPickupSlots();
      setSlots(nextSlots);
      setShop(demoService.getShop());
      setSelectedSlotId((prev) => {
        const stillValid = nextSlots.find(
          (s) => s.id === prev && s.enabled && s.bookedCount < s.maxCapacity
        );
        if (stillValid) return prev;
        const firstAvailable = nextSlots.find((s) => s.enabled && s.bookedCount < s.maxCapacity);
        return firstAvailable?.id || '';
      });
    };
    window.addEventListener(DEMO_STATE_EVENT, sync);
    return () => window.removeEventListener(DEMO_STATE_EVENT, sync);
  }, []);

  const subtotal = items.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
  const selectedSlot = slots.find((s) => s.id === selectedSlotId) || null;

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<Clock size={36} />}
        title="No items for demo checkout"
        message="Add at least one sample item in the Demo Shop before trying checkout."
        actionText="Go to Demo Shop"
        onAction={() => navigate('/demo')}
      />
    );
  }

  const handlePlaceDemoOrder = () => {
    if (placing) return;
    setErrorMsg(null);
    if (!selectedSlotId) {
      setErrorMsg('Please select an available pickup slot (or create/enable one in Shop Owner Demo).');
      return;
    }
    try {
      setPlacing(true);
      const created = demoService.placeDemoOrder(selectedSlotId);
      navigate(`/demo/orders/${created.id}`, { replace: true, state: { justPlaced: true } });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to place demo order.');
      setSlots(demoService.getPickupSlots());
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div>
        <Link
          to="/demo/cart"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 600, color: 'var(--color-primary)', marginBottom: 6 }}
        >
          <ArrowLeft size={15} />
          <span>Back to Demo Cart</span>
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>Demo Checkout</h1>
          <Badge variant="warning">NO REAL PAYMENT</Badge>
        </div>
        <p style={{ fontSize: 13.5, color: 'var(--color-text-muted)', margin: '4px 0 0' }}>
          Choose a pickup slot configured by the Shop Owner Demo for {shop.name}.
        </p>
      </div>

      {/* Explicit Demo Isolation Notice */}
      <div
        role="note"
        style={{
          padding: '14px 18px',
          borderRadius: 14,
          backgroundColor: '#FFFBEB',
          border: '1.5px solid #FCD34D',
          color: '#92400E',
          display: 'flex',
          alignItems: 'flex-start',
          gap: 10,
          fontSize: 13.5,
          fontWeight: 600,
          lineHeight: 1.5,
        }}
      >
        <ShieldAlert size={19} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>
          You&apos;re placing a DEMO ORDER. No real order will be created, no payment will be collected, and no shop will receive this request.
        </span>
      </div>

      {errorMsg && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 12,
            backgroundColor: 'var(--color-error-bg)',
            border: '1px solid var(--color-error-border)',
            color: 'var(--color-error)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 13.5,
            fontWeight: 600,
          }}
        >
          <AlertCircle size={17} />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="cart-grid-layout" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(280px, 1fr)', gap: 22, alignItems: 'start' }}>
        {/* Live Shop-Owner Configured Pickup Slots */}
        <div className="card" style={{ padding: 22, borderRadius: 'var(--radius-xl)', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0 }}>1. Select Pickup Time Slot</h2>
            <Link to="/demo/merchant/slots" style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--color-primary)' }}>
              Manage slots as Shop Owner →
            </Link>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {slots.map((slot) => {
              const remaining = Math.max(0, slot.maxCapacity - slot.bookedCount);
              const isFull = remaining === 0;
              const isUnavailable = !slot.enabled || isFull;
              const selected = slot.id === selectedSlotId && !isUnavailable;

              return (
                <button
                  key={slot.id}
                  type="button"
                  disabled={isUnavailable}
                  onClick={() => setSelectedSlotId(slot.id)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '14px 16px',
                    borderRadius: 14,
                    border: selected ? '2px solid var(--color-primary)' : '1px solid var(--color-border)',
                    backgroundColor: isUnavailable ? '#F8FAFC' : selected ? '#F0FDF4' : '#FFFFFF',
                    opacity: isUnavailable ? 0.65 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    cursor: isUnavailable ? 'not-allowed' : 'pointer',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 14.5, fontWeight: 700, color: '#0F172A' }}>
                      <Clock size={15} color="#0F5132" />
                      <span>{slot.label}</span>
                      {!slot.enabled ? (
                        <Badge variant="neutral">Disabled</Badge>
                      ) : isFull ? (
                        <Badge variant="error">Full (0 left)</Badge>
                      ) : (
                        <Badge variant="success">{remaining} of {slot.maxCapacity} left</Badge>
                      )}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)', marginTop: 4 }}>
                      Date: {slot.date} · Booked: {slot.bookedCount}/{slot.maxCapacity}
                    </div>
                  </div>
                  {selected && <CheckCircle2 size={20} color="#0F5132" style={{ flexShrink: 0 }} />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Final Demo Order Summary */}
        <div className="card" style={{ padding: 22, borderRadius: 'var(--radius-xl)', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0 }}>2. Final Demo Summary</h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {items.map((item) => (
              <div key={item.product.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13.5 }}>
                <span style={{ color: 'var(--color-text-main)' }}>
                  {item.quantity} × {item.product.name} ({formatCurrency(item.product.price)})
                </span>
                <strong style={{ color: 'var(--color-text-main)' }}>
                  {formatCurrency(item.product.price * item.quantity)}
                </strong>
              </div>
            ))}
          </div>

          <div style={{ paddingTop: 12, borderTop: '1px solid var(--color-border-subtle)', fontSize: 13, color: 'var(--color-text-muted)' }}>
            <div><strong>Selected Slot:</strong> {selectedSlot ? `${selectedSlot.date} · ${selectedSlot.label}` : 'None available'}</div>
            <div><strong>Brokerage / Payment:</strong> Bypassed in Demo Mode</div>
          </div>

          <div
            style={{
              paddingTop: 12,
              borderTop: '1px solid var(--color-border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 17,
              fontWeight: 800,
            }}
          >
            <span>Simulated Subtotal</span>
            <span style={{ color: 'var(--color-primary)' }}>{formatCurrency(subtotal)}</span>
          </div>

          <Button
            variant="primary"
            size="lg"
            isLoading={placing}
            disabled={!selectedSlot || !shop.isOpen}
            onClick={handlePlaceDemoOrder}
            icon={<CheckCircle2 size={16} />}
            style={{ width: '100%' }}
          >
            Place Demo Order
          </Button>
        </div>
      </div>
    </div>
  );
};
