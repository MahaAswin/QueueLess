import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Menu, Zap } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { notificationService } from '../../services/notificationService';

interface ShopOwnerHeaderProps {
  onToggleMenu: () => void;
  isExpanded?: boolean;
}

export const ShopOwnerHeader: React.FC<ShopOwnerHeaderProps> = ({
  onToggleMenu,
  isExpanded,
}) => {
  const navigate = useNavigate();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let mounted = true;
    const fetchUnread = async () => {
      try {
        const count = await notificationService.getUnreadCount();
        if (mounted) setUnreadCount(count ?? 0);
      } catch {
        // Soft fail
      }
    };

    const handleNotificationsUpdated = () => {
      void fetchUnread();
    };
    void fetchUnread();
    window.addEventListener('queueless:notifications-updated', handleNotificationsUpdated);
    return () => {
      mounted = false;
      window.removeEventListener('queueless:notifications-updated', handleNotificationsUpdated);
    };
  }, []);

  return (
    <header className="app-header glass-header" style={{ gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
        <button
          onClick={onToggleMenu}
          aria-label={isExpanded ? 'Collapse navigation rail' : 'Expand navigation rail'}
          aria-expanded={isExpanded}
          aria-controls="shop-owner-sidebar"
          className="menu-toggle-btn mobile-menu-btn"
          style={{ flexShrink: 0 }}
        >
          <Menu size={22} />
        </button>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h2
            style={{
              fontSize: 'clamp(14.5px, 3.6vw, 18px)',
              fontWeight: 700,
              margin: 0,
              color: 'var(--color-text-main)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            Store Management Portal
          </h2>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
        <button
          type="button"
          onClick={() => navigate('/shop-owner/notifications')}
          aria-label="Shop Notifications"
          title="Shop Notifications"
          style={{
            position: 'relative',
            width: 36,
            height: 36,
            borderRadius: 'var(--radius-full)',
            border: '1px solid var(--color-border)',
            backgroundColor: 'var(--color-surface)',
            color: 'var(--color-text-main)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          <Bell size={17} />
          {unreadCount > 0 && (
            <span
              style={{
                position: 'absolute',
                top: -4,
                right: -4,
                minWidth: 18,
                height: 18,
                padding: '0 5px',
                borderRadius: '9999px',
                backgroundColor: '#0F5132',
                color: '#FFFFFF',
                fontSize: 10.5,
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '2px solid #FFFFFF',
              }}
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>

        <style>{`@media (max-width: 640px) { .shop-status-badge-desktop { display: none !important; } }`}</style>
        <div className="shop-status-badge-desktop" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Badge variant="success">
            <Zap size={13} style={{ marginRight: 2 }} />
            Express Counter Online
          </Badge>
        </div>
      </div>
    </header>
  );
};
