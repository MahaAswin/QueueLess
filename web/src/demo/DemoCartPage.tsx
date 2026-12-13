import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingCart, Plus, Minus, Trash2, ArrowRight, ArrowLeft } from 'lucide-react';
import { DEMO_STATE_EVENT, demoService, type DemoCartItem } from './demoService';
import { DEMO_SHOP } from './demoShopData';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { ProductImage } from '../components/ui/ProductImage';
import { EmptyState } from '../components/feedback/EmptyState';
import { formatCurrency } from '../utils/formatters';

export const DemoCartPage: React.FC = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState<DemoCartItem[]>(() => demoService.getCart());

  useEffect(() => {
    const sync = () => setItems(demoService.getCart());
    window.addEventListener(DEMO_STATE_EVENT, sync);
    return () => window.removeEventListener(DEMO_STATE_EVENT, sync);
  }, []);

  const totalCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = items.reduce((sum, i) => sum + i.product.price * i.quantity, 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <Link
            to="/demo"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 600, color: 'var(--color-primary)', marginBottom: 6 }}
          >
            <ArrowLeft size={15} />
            <span>Back to Demo Shop</span>
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>Your Demo Cart</h1>
            <Badge variant="warning">DEMO BASKET</Badge>
          </div>
          <p style={{ fontSize: 13.5, color: 'var(--color-text-muted)', margin: '4px 0 0' }}>
            Items from {DEMO_SHOP.name}
          </p>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<ShoppingCart size={36} />}
          title="Your demo cart is empty"
          message="Browse sample groceries and add items to test the QueueLess checkout and pickup flow."
          actionText="Explore Demo Products"
          onAction={() => navigate('/demo')}
        />
      ) : (
        <div className="cart-grid-layout" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.6fr) minmax(280px, 1fr)', gap: 22, alignItems: 'start' }}>
          {/* Items List */}
          <div className="card" style={{ padding: 20, borderRadius: 'var(--radius-xl)', display: 'flex', flexDirection: 'column', gap: 14 }}>
            {items.map((item) => (
              <div
                key={item.product.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 14,
                  paddingBottom: 14,
                  borderBottom: '1px solid var(--color-border-subtle)',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 200 }}>
                  <div style={{ width: 62, height: 62, borderRadius: 12, overflow: 'hidden', flexShrink: 0, backgroundColor: 'var(--color-surface-subtle)' }}>
                    <ProductImage
                      product={item.product}
                      alt={item.product.name}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </div>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-text-main)' }}>
                      {item.product.name}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)' }}>
                      {formatCurrency(item.product.price)} · {item.product.unitLabel}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-md)',
                      padding: '4px 8px',
                      backgroundColor: '#FFFDF9',
                    }}
                  >
                    <button
                      type="button"
                      aria-label={`Decrease quantity for ${item.product.name}`}
                      onClick={() => setItems(demoService.updateQuantity(item.product.id, item.quantity - 1))}
                      style={{ padding: 4, background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--color-primary)' }}
                    >
                      <Minus size={14} />
                    </button>
                    <span style={{ fontSize: 14, fontWeight: 700, minWidth: 20, textAlign: 'center' }}>{item.quantity}</span>
                    <button
                      type="button"
                      aria-label={`Increase quantity for ${item.product.name}`}
                      onClick={() => setItems(demoService.updateQuantity(item.product.id, item.quantity + 1))}
                      style={{ padding: 4, background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--color-primary)' }}
                    >
                      <Plus size={14} />
                    </button>
                  </div>

                  <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--color-text-main)', minWidth: 74, textAlign: 'right' }}>
                    {formatCurrency(item.product.price * item.quantity)}
                  </div>

                  <button
                    type="button"
                    aria-label={`Remove ${item.product.name}`}
                    onClick={() => setItems(demoService.removeFromCart(item.product.id))}
                    style={{ padding: 6, color: 'var(--color-error)', background: 'transparent', border: 'none', cursor: 'pointer' }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <Link to="/demo" style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--color-primary)' }}>
                + Add more demo items
              </Link>
              <button
                type="button"
                onClick={() => {
                  demoService.clearCart();
                  setItems([]);
                }}
                style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--color-error)', background: 'transparent', border: 'none', cursor: 'pointer' }}
              >
                Clear Demo Cart
              </button>
            </div>
          </div>

          {/* Summary Card */}
          <div className="card" style={{ padding: 22, borderRadius: 'var(--radius-xl)', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0 }}>Demo Order Summary</h2>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'var(--color-text-muted)' }}>
              <span>Items ({totalCount})</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'var(--color-text-muted)' }}>
              <span>Demo Platform Fee</span>
              <span style={{ color: 'var(--color-primary)', fontWeight: 700 }}>₹0.00 (Demo)</span>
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
              <span>Simulated Total</span>
              <span style={{ color: 'var(--color-primary)' }}>{formatCurrency(subtotal)}</span>
            </div>

            <Button
              variant="primary"
              size="lg"
              onClick={() => navigate('/demo/checkout')}
              icon={<ArrowRight size={16} />}
              style={{ width: '100%' }}
            >
              Continue to Demo Checkout
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
