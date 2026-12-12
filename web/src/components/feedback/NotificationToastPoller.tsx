import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, X, ArrowRight } from 'lucide-react';
import { notificationService } from '../../services/notificationService';
import type { NotificationItem } from '../../types/notification.types';

interface NotificationToastPollerProps {
  role: 'CUSTOMER' | 'SHOP_OWNER';
}

const POLL_INTERVAL_MS = 15000;
const TOAST_TTL_MS = 6500;

export const NotificationToastPoller: React.FC<NotificationToastPollerProps> = ({ role }) => {
  const navigate = useNavigate();
  const [toasts, setToasts] = useState<NotificationItem[]>([]);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);

  useEffect(() => {
    let active = true;

    const pollNotifications = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const res = await notificationService.getUserNotifications(0, 8, true);
        if (!active) return;

        const items = res?.content || [];
        if (!initializedRef.current) {
          items.forEach((n) => seenIdsRef.current.add(n.id));
          initializedRef.current = true;
          return;
        }

        const freshUnread = items.filter((n) => !n.read && !seenIdsRef.current.has(n.id));
        if (freshUnread.length > 0) {
          freshUnread.forEach((n) => seenIdsRef.current.add(n.id));
          setToasts((prev) => [...freshUnread.slice(0, 3), ...prev].slice(0, 3));
          window.dispatchEvent(new Event('queueless:notifications-updated'));
        }
      } catch {
        // Silent background polling
      }
    };

    void pollNotifications();
    const timer = window.setInterval(() => {
      void pollNotifications();
    }, POLL_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void pollNotifications();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  useEffect(() => {
    if (toasts.length === 0) return;
    const timer = window.setTimeout(() => {
      setToasts((prev) => prev.slice(0, -1));
    }, TOAST_TTL_MS);
    return () => window.clearTimeout(timer);
  }, [toasts]);

  if (toasts.length === 0) return null;

  const handleOpenToast = (item: NotificationItem) => {
    setToasts((prev) => prev.filter((t) => t.id !== item.id));
    notificationService.markAsRead(item.id).catch(() => {});
    window.dispatchEvent(new Event('queueless:notifications-updated'));

    if (item.relatedOrderId) {
      navigate(
        role === 'CUSTOMER'
          ? `/customer/orders/${item.relatedOrderId}`
          : `/shop-owner/orders/${item.relatedOrderId}`
      );
    } else if (role === 'CUSTOMER') {
      navigate('/customer/profile/notifications');
    } else {
      navigate('/shop-owner/notifications');
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 76,
        right: 20,
        zIndex: 9998,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        maxWidth: 360,
        width: 'calc(100vw - 32px)',
        pointerEvents: 'none',
      }}
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          role="status"
          style={{
            pointerEvents: 'auto',
            backgroundColor: '#FFFFFF',
            borderRadius: 14,
            border: '1px solid #D1FAE5',
            borderLeft: '4px solid #0F5132',
            boxShadow: '0 14px 32px rgba(15, 23, 42, 0.14)',
            padding: '12px 14px',
            display: 'flex',
            alignItems: 'flex-start',
            gap: 11,
          }}
        >
          <button
            type="button"
            onClick={() => handleOpenToast(item)}
            style={{
              flex: 1,
              minWidth: 0,
              display: 'flex',
              alignItems: 'flex-start',
              gap: 11,
              background: 'transparent',
              border: 'none',
              padding: 0,
              textAlign: 'left',
              cursor: 'pointer',
              font: 'inherit',
            }}
          >
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                backgroundColor: '#ECFDF5',
                color: '#0F5132',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Bell size={17} />
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: '#0F172A', lineHeight: 1.3 }}>
                {item.title}
              </div>
              <div
                style={{
                  fontSize: 12.5,
                  color: '#475569',
                  marginTop: 3,
                  lineHeight: 1.4,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
              >
                {item.message}
              </div>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: '#0F5132',
                  marginTop: 6,
                }}
              >
                View details <ArrowRight size={12} />
              </div>
            </div>
          </button>

          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => {
              setToasts((prev) => prev.filter((t) => t.id !== item.id));
            }}
            style={{
              border: 'none',
              background: 'transparent',
              color: '#94A3B8',
              cursor: 'pointer',
              padding: 2,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
};
