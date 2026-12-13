import React, { useEffect, useState } from 'react';
import { Star, X, MessageSquare } from 'lucide-react';
import { reviewService, type OrderReviewItem } from '../../services/reviewService';
import { formatRelativeTime } from '../../utils/formatters';

interface ShopReviewsModalProps {
  shopId: string;
  shopName: string;
  rating?: number | null;
  reviewCount?: number;
  isOpen: boolean;
  onClose: () => void;
}

export const ShopReviewsModal: React.FC<ShopReviewsModalProps> = ({
  shopId,
  shopName,
  rating,
  reviewCount = 0,
  isOpen,
  onClose,
}) => {
  const [reviews, setReviews] = useState<OrderReviewItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !shopId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    reviewService
      .getShopReviews(shopId)
      .then((data) => {
        if (!cancelled) setReviews(data || []);
      })
      .catch(() => {
        if (!cancelled) setError('Unable to load customer reviews right now.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, shopId]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shop-reviews-modal-title"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(15, 23, 42, 0.58)',
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
        padding: 16,
      }}
    >
      <button
        type="button"
        aria-label="Close reviews modal"
        tabIndex={-1}
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
          background: 'transparent',
          border: 'none',
          padding: 0,
          cursor: 'default',
        }}
      />

      <div
        className="card"
        style={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          maxWidth: 540,
          maxHeight: '84dvh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          backgroundColor: '#FFFFFF',
          borderRadius: 22,
          boxShadow: '0 25px 50px -12px rgba(15, 81, 50, 0.25)',
          border: '1px solid var(--color-border)',
        }}
      >
        <div
          style={{
            padding: '18px 22px',
            borderBottom: '1px solid var(--color-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div>
            <h3
              id="shop-reviews-modal-title"
              style={{ fontSize: 18, fontWeight: 800, color: '#0F172A', margin: 0 }}
            >
              Customer Reviews — {shopName}
            </h3>
            {reviewCount > 0 && rating != null && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4, fontSize: 13 }}>
                <Star size={14} fill="#F59E0B" color="#F59E0B" />
                <strong style={{ color: '#B45309' }}>{rating.toFixed(1)} / 5.0</strong>
                <span style={{ color: 'var(--color-text-muted)' }}>
                  ({reviewCount} {reviewCount === 1 ? 'review' : 'reviews'})
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            aria-label="Close reviews"
            onClick={onClose}
            style={{
              width: 34,
              height: 34,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'var(--color-bg)',
              border: '1px solid var(--color-border)',
              color: 'var(--color-text-muted)',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '18px 22px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '28px 0', color: 'var(--color-text-muted)', fontSize: 14 }}>
              Loading reviews...
            </div>
          ) : error ? (
            <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--color-error)', fontSize: 13.5 }}>
              {error}
            </div>
          ) : reviews.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '32px 12px', color: 'var(--color-text-muted)' }}>
              <MessageSquare size={32} style={{ margin: '0 auto 10px', opacity: 0.45 }} />
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-text-main)', marginBottom: 4 }}>
                No customer reviews yet
              </div>
              <div style={{ fontSize: 13 }}>
                Reviews will appear here after customers rate completed orders.
              </div>
            </div>
          ) : (
            reviews.map((rev) => (
              <div
                key={rev.id}
                style={{
                  padding: '14px 16px',
                  borderRadius: 14,
                  backgroundColor: '#FFFDF9',
                  border: '1px solid var(--color-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 14, fontWeight: 700, color: '#0F172A' }}>
                    {rev.customerName || 'Customer'}
                  </span>
                  <span style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>
                    {formatRelativeTime(rev.createdAt)}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      size={14}
                      fill={star <= rev.rating ? '#F59E0B' : 'none'}
                      color={star <= rev.rating ? '#F59E0B' : '#CBD5E1'}
                    />
                  ))}
                  <span style={{ marginLeft: 6, fontSize: 12, fontWeight: 700, color: '#B45309' }}>
                    {rev.rating}/5
                  </span>
                </div>

                {rev.comment && (
                  <p style={{ margin: '2px 0 0', fontSize: 13.5, color: '#334155', lineHeight: 1.45 }}>
                    {rev.comment}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
