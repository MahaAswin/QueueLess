import React, { useState } from 'react';
import { Star, X, Sparkles, Send } from 'lucide-react';
import { Button } from '../ui/Button';
import { reviewService } from '../../services/reviewService';
import type { Order } from '../../types/order.types';
import { formatOrderId } from '../../utils/formatters';
import { getApiErrorMessage } from '../../utils/errors';

interface OrderReviewModalProps {
  order: Order;
  onClose: () => void;
  onSubmitted: (orderId: string, rating: number) => void;
  onSkipped: (orderId: string) => void;
}

const RATING_LABELS: Record<number, { title: string; subtitle: string; color: string }> = {
  1: { title: 'Poor', subtitle: 'Sorry it was not great. Tell us what went wrong.', color: '#DC2626' },
  2: { title: 'Fair', subtitle: 'There is room to improve your pickup experience.', color: '#EA580C' },
  3: { title: 'Good', subtitle: 'It was okay, with a few things to improve.', color: '#D97706' },
  4: { title: 'Very Good', subtitle: 'Great pickup experience! Almost perfect.', color: '#16A34A' },
  5: { title: 'Excellent!', subtitle: 'Awesome! Everything was smooth and zero-wait.', color: '#0F5132' },
};

export const OrderReviewModal: React.FC<OrderReviewModalProps> = ({
  order,
  onClose,
  onSubmitted,
  onSkipped,
}) => {
  const [selectedStars, setSelectedStars] = useState<number>(5);
  const [hoveredStars, setHoveredStars] = useState<number>(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeStars = hoveredStars || selectedStars;
  const ratingMeta = RATING_LABELS[activeStars] || RATING_LABELS[5];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || skipping) return;
    setErrorMsg(null);

    try {
      setSubmitting(true);
      await reviewService.submitReview(order.id, selectedStars, comment);
      localStorage.setItem(`queueless_review_handled_${order.id}`, 'submitted');
      onSubmitted(order.id, selectedStars);
    } catch (err: unknown) {
      setErrorMsg(getApiErrorMessage(err, 'Could not submit your review right now. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSkip = async () => {
    if (submitting || skipping) return;
    setErrorMsg(null);
    try {
      setSkipping(true);
      await reviewService.skipReview(order.id);
    } catch {
      // Allow local dismissal even if network fails momentarily
    } finally {
      localStorage.setItem(`queueless_review_handled_${order.id}`, 'skipped');
      setSkipping(false);
      onSkipped(order.id);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-review-modal-title"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !submitting && !skipping) {
          onClose();
        }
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
        aria-label="Close review modal"
        tabIndex={-1}
        onClick={() => {
          if (!submitting && !skipping) onClose();
        }}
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
          maxWidth: 440,
          backgroundColor: '#FFFFFF',
          borderRadius: 22,
          padding: '26px 24px 22px',
          boxShadow: '0 25px 50px -12px rgba(15, 81, 50, 0.25)',
          border: '1px solid var(--color-border)',
        }}
      >
        <button
          type="button"
          aria-label="Skip and close"
          onClick={() => {
            void handleSkip();
          }}
          disabled={submitting || skipping}
          style={{
            position: 'absolute',
            top: 14,
            right: 14,
            width: 32,
            height: 32,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--color-text-muted)',
            backgroundColor: 'var(--color-bg)',
            border: '1px solid var(--color-border)',
            cursor: 'pointer',
          }}
        >
          <X size={16} />
        </button>

        <div style={{ textAlign: 'center', marginBottom: 18 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '5px 12px',
              borderRadius: 9999,
              backgroundColor: '#ECFDF5',
              border: '1px solid #BBF7D0',
              color: '#0F5132',
              fontSize: 11.5,
              fontWeight: 800,
              marginBottom: 10,
            }}
          >
            <Sparkles size={13} />
            <span>ORDER COMPLETED</span>
          </div>

          <h3
            id="order-review-modal-title"
            style={{
              fontSize: 21,
              fontWeight: 800,
              color: '#0F172A',
              margin: '0 0 6px',
            }}
          >
            Rate {order.shopName || 'this Shop'}
          </h3>
          <p style={{ fontSize: 13, color: 'var(--color-text-muted)', margin: 0 }}>
            Order {formatOrderId(order.id)} was picked up! How was your experience?
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Interactive 5-Star Selector */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              gap: 10,
              marginBottom: 12,
            }}
          >
            {[1, 2, 3, 4, 5].map((star) => {
              const filled = star <= activeStars;
              return (
                <button
                  key={star}
                  type="button"
                  aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                  onMouseEnter={() => setHoveredStars(star)}
                  onMouseLeave={() => setHoveredStars(0)}
                  onClick={() => setSelectedStars(star)}
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 14,
                    border: filled ? '1.5px solid #F59E0B' : '1.5px solid #E5E7EB',
                    backgroundColor: filled ? '#FFFBEB' : '#F9FAFB',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    transition: 'transform 0.15s ease, background-color 0.15s ease',
                    transform: filled ? 'scale(1.04)' : 'scale(1)',
                  }}
                >
                  <Star
                    size={24}
                    fill={filled ? '#F59E0B' : 'none'}
                    color={filled ? '#F59E0B' : '#9CA3AF'}
                  />
                </button>
              );
            })}
          </div>

          <div style={{ textAlign: 'center', marginBottom: 16 }}>
            <div style={{ fontSize: 14.5, fontWeight: 800, color: ratingMeta.color }}>
              {ratingMeta.title} ({activeStars}/5)
            </div>
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>
              {ratingMeta.subtitle}
            </div>
          </div>

          <div style={{ marginBottom: 16 }}>
            <label
              htmlFor="order-review-comment"
              style={{
                display: 'block',
                fontSize: 12.5,
                fontWeight: 600,
                color: 'var(--color-text-main)',
                marginBottom: 6,
              }}
            >
              Optional feedback
            </label>
            <textarea
              id="order-review-comment"
              rows={3}
              maxLength={500}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share anything about order quality, speed, or counter service..."
              style={{
                width: '100%',
                borderRadius: 12,
                border: '1px solid var(--color-border)',
                padding: '10px 12px',
                fontSize: 13.5,
                resize: 'vertical',
                outline: 'none',
                fontFamily: 'inherit',
                backgroundColor: '#FFFDF9',
              }}
            />
          </div>

          {errorMsg && (
            <div
              style={{
                marginBottom: 14,
                padding: '9px 12px',
                borderRadius: 10,
                backgroundColor: 'var(--color-error-bg)',
                border: '1px solid var(--color-error-border)',
                color: 'var(--color-error)',
                fontSize: 12.5,
                fontWeight: 600,
              }}
            >
              {errorMsg}
            </div>
          )}

          <div style={{ display: 'flex', gap: 10 }}>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void handleSkip();
              }}
              isLoading={skipping}
              disabled={submitting}
              style={{ flex: 1 }}
            >
              Skip
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={submitting}
              disabled={skipping}
              icon={<Send size={15} />}
              style={{ flex: 1.5 }}
            >
              Submit Rating
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
