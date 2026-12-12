import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  ArrowLeft,
  CheckCheck,
  RefreshCw,
  Sparkles,
  Trash2,
  ArrowRight,
  Clock,
} from 'lucide-react';
import { useAlert } from '../../context/AlertContext';
import { useNotifications, type NotificationFilter } from '../customer/profile/useNotifications';
import { NotificationsListSkeleton } from '../customer/profile/NotificationsListSkeleton';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { ErrorState } from '../../components/feedback/ErrorState';
import { EmptyState } from '../../components/feedback/EmptyState';
import { formatRelativeTime } from '../../utils/formatters';

export const ShopNotificationsPage: React.FC = () => {
  const { showConfirm } = useAlert();
  const navigate = useNavigate();
  const {
    notifications,
    rawCount,
    unreadCount,
    loading,
    error,
    filter,
    setFilter,
    actionLoadingId,
    markingAll,
    clearingAll,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearAllNotifications,
    refresh,
  } = useNotifications();

  const filterTabs: { key: NotificationFilter; label: string }[] = [
    { key: 'ALL', label: `All (${rawCount})` },
    { key: 'UNREAD', label: `Unread (${unreadCount})` },
    { key: 'ORDERS', label: 'Order Updates' },
    { key: 'SLOTS', label: 'Pickup Slots' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22, maxWidth: 900, margin: '0 auto' }}>
      <div>
        <Link
          to="/shop-owner"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 13.5,
            fontWeight: 600,
            color: 'var(--color-primary-deep)',
            textDecoration: 'none',
            padding: '6px 12px',
            borderRadius: 'var(--radius-full)',
            backgroundColor: 'var(--color-surface-hover)',
          }}
        >
          <ArrowLeft size={15} />
          <span>Back to Shop Dashboard</span>
        </Link>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 12px',
              backgroundColor: 'var(--color-primary-subtle)',
              borderRadius: 'var(--radius-full)',
              color: 'var(--color-primary-deep)',
              fontSize: 12,
              fontWeight: 700,
              marginBottom: 8,
            }}
          >
            <Sparkles size={13} />
            <span>SHOP ALERTS & ACTIVITY</span>
          </div>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--color-text-main)', margin: 0 }}>
            Shop Notifications
          </h1>
          <p style={{ color: 'var(--color-text-muted)', fontSize: 14, margin: '4px 0 0 0' }}>
            New customer orders, brokerage verification alerts, and pickup slot requests for your shop.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Button
            variant="outline"
            size="sm"
            onClick={markAllAsRead}
            disabled={unreadCount === 0 || markingAll}
            isLoading={markingAll}
            icon={<CheckCheck size={15} />}
          >
            All Read
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() =>
              showConfirm({
                title: 'Clear All Notifications?',
                message: 'Are you sure you want to clear all shop notifications? This cannot be undone.',
                type: 'warning',
                confirmLabel: 'Clear All',
                cancelLabel: 'Cancel',
                danger: true,
                onConfirm: () => {
                  void clearAllNotifications();
                },
              })
            }
            disabled={rawCount === 0 || clearingAll}
            isLoading={clearingAll}
            icon={<Trash2 size={15} />}
          >
            Clear All
          </Button>
          <Button variant="outline" size="sm" onClick={refresh} disabled={loading} icon={<RefreshCw size={15} />}>
            Refresh
          </Button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {filterTabs.map((tab) => {
          const active = filter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              style={{
                padding: '7px 14px',
                borderRadius: 'var(--radius-full)',
                border: active ? '1px solid #0F5132' : '1px solid var(--color-border)',
                backgroundColor: active ? '#0F5132' : 'var(--color-surface)',
                color: active ? '#FFFFFF' : 'var(--color-text-main)',
                fontSize: 13,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* List */}
      {loading ? (
        <NotificationsListSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={<Bell size={34} />}
          title="No shop notifications"
          message="Incoming orders, brokerage payments, and pickup slot requests will show up here."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {notifications.map((n) => (
            <div
              key={n.id}
              className="card"
              style={{
                padding: '16px 20px',
                borderLeft: n.read ? '1px solid var(--color-border)' : '4px solid #0F5132',
                backgroundColor: n.read ? 'var(--color-surface)' : '#F0FDF4',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 14,
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: n.read ? 700 : 800, fontSize: 15, color: 'var(--color-text-main)' }}>
                    {n.title}
                  </span>
                  {!n.read && <Badge variant="success">New</Badge>}
                </div>
                <p style={{ fontSize: 13.5, color: 'var(--color-text-muted)', margin: '5px 0 8px 0', lineHeight: 1.5 }}>
                  {n.message}
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: 'var(--color-text-light)' }}>
                    <Clock size={12} />
                    {formatRelativeTime(n.createdAt)}
                  </span>

                  {n.relatedOrderId && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!n.read) void markAsRead(n.id).catch(() => {});
                        navigate(`/shop-owner/orders/${n.relatedOrderId}`);
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        border: 'none',
                        background: 'transparent',
                        color: '#0F5132',
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      <span>View Order</span>
                      <ArrowRight size={13} />
                    </button>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                {!n.read && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={actionLoadingId === n.id}
                    onClick={() => markAsRead(n.id)}
                  >
                    Mark Read
                  </Button>
                )}
                <button
                  type="button"
                  aria-label="Delete notification"
                  disabled={actionLoadingId === n.id}
                  onClick={() => deleteNotification(n.id)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--color-text-light)',
                    cursor: 'pointer',
                    padding: 6,
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
