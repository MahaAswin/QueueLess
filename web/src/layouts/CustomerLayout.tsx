import React, { useState, useEffect, useMemo } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  Home,
  Store,
  ShoppingCart,
  Receipt,
  User,
  LogOut,
  Bell,
  Search,
  Menu,
  X,
} from 'lucide-react';
import { QueueLessLogo } from '../components/ui/QueueLessLogo';
import { useAuth } from '../context/AuthContext';
import { notificationService } from '../services/notificationService';
import { cartService } from '../services/cartService';
import { shopService } from '../services/shopService';
import type { Shop } from '../types/shop.types';
import { NotificationToastPoller } from '../components/feedback/NotificationToastPoller';

interface CustomerNavItem {
  label: string;
  mobileLabel?: string;
  path: string;
  icon: React.ComponentType<{ size?: number; className?: string; color?: string; strokeWidth?: number }>;
  end?: boolean;
}

const CUSTOMER_NAV_ITEMS: CustomerNavItem[] = [
  { label: 'Home', mobileLabel: 'Home', path: '/customer', icon: Home, end: true },
  { label: 'Explore Shops', mobileLabel: 'Shops', path: '/customer/shops', icon: Store },
  { label: 'My Cart', mobileLabel: 'Cart', path: '/customer/cart', icon: ShoppingCart },
  { label: 'Orders & Pickups', mobileLabel: 'Orders', path: '/customer/orders', icon: Receipt },
  { label: 'Account Profile', mobileLabel: 'Profile', path: '/customer/profile', icon: User },
];

export const CustomerLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isExpanded, setIsExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState<number>(0);
  const [cartCount, setCartCount] = useState<number>(0);
  const [hoveredTooltip, setHoveredTooltip] = useState<{ label: string; top: number } | null>(null);
  const [cachedShops, setCachedShops] = useState<Shop[]>([]);
  const [searchFocused, setSearchFocused] = useState(false);

  const searchSuggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || cachedShops.length === 0) return [];
    return cachedShops
      .filter((s) => {
        const name = (s.shopName || s.name || '').toLowerCase();
        const cat = (s.category || '').toLowerCase();
        const city = (s.city || '').toLowerCase();
        return name.includes(q) || cat.includes(q) || city.includes(q);
      })
      .slice(0, 6);
  }, [searchQuery, cachedShops]);

  // Extract friendly display name from logged-in user profile
  const displayName = useMemo(() => {
    if (user?.fullName && user.fullName.trim()) {
      const trimmed = user.fullName.trim();
      const parts = trimmed.split(/\s+/);
      // Skip common honorifics (e.g. "Dr. Sharma" -> "Sharma")
      if (
        ['mr', 'mr.', 'mrs', 'mrs.', 'ms', 'ms.', 'dr', 'dr.', 'shri', 'sri', 'prof', 'prof.'].includes(
          parts[0].toLowerCase()
        ) &&
        parts.length > 1
      ) {
        return parts[1];
      }
      return parts[0];
    }
    // Fallback to email username if fullName is not yet set
    if (user?.email && user.email.trim()) {
      const emailPrefix = user.email.split('@')[0].trim();
      if (emailPrefix) {
        return emailPrefix.charAt(0).toUpperCase() + emailPrefix.slice(1);
      }
    }
    return 'Customer';
  }, [user?.fullName, user?.email]);

  // Auto-close expanded drawer on navigation on mobile
  useEffect(() => {
    if (window.innerWidth <= 768) {
      setIsExpanded(false);
    }
  }, [location.pathname]);

  // Handle Escape key to collapse sidebar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isExpanded) {
        setIsExpanded(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isExpanded]);

  // Lock body scroll when drawer is open on mobile screen
  useEffect(() => {
    if (isExpanded && window.innerWidth <= 768) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isExpanded]);

  useEffect(() => {
    let isMounted = true;
    const fetchUnread = async () => {
      try {
        const count = await notificationService.getUnreadCount();
        if (isMounted) setUnreadNotificationsCount(count ?? 0);
      } catch {
        // Soft fail
      }
    };

    const fetchCart = async () => {
      try {
        const cart = await cartService.getCart();
        if (isMounted) setCartCount(cart?.totalItemCount ?? 0);
      } catch {
        // Soft fail
      }
    };

    fetchUnread();
    fetchCart();

    const handleUpdate = () => {
      fetchUnread();
    };
    const handleCartUpdate = () => {
      fetchCart();
    };

    window.addEventListener('queueless:notifications-updated', handleUpdate);
    window.addEventListener('queueless:cart-updated', handleCartUpdate);
    return () => {
      isMounted = false;
      window.removeEventListener('queueless:notifications-updated', handleUpdate);
      window.removeEventListener('queueless:cart-updated', handleCartUpdate);
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/customer/shops?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const handleNavClick = () => {
    setHoveredTooltip(null);
    if (window.innerWidth <= 768) {
      setIsExpanded(false);
    }
  };

  return (
    <div className={`app-layout customer-layout ${isExpanded ? 'sidebar-open' : ''}`}>
      {/* Mobile Backdrop Overlay */}
      <div
        className={`drawer-backdrop ${isExpanded ? 'active' : ''}`}
        onClick={() => setIsExpanded(false)}
        role="presentation"
        aria-hidden="true"
      />

      {/* Floating Hover Tooltip for Collapsed Rail */}
      {!isExpanded && hoveredTooltip && (
        <div
          style={{
            position: 'fixed',
            left: 80,
            top: hoveredTooltip.top,
            transform: 'translateY(-50%)',
            backgroundColor: '#0F172A',
            color: '#FFFFFF',
            fontSize: 12.5,
            fontWeight: 600,
            padding: '6px 12px',
            borderRadius: 'var(--radius-sm)',
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
            boxShadow: '0 4px 16px rgba(15, 23, 42, 0.3)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            letterSpacing: '0.2px',
          }}
        >
          <div
            style={{
              position: 'absolute',
              right: '100%',
              top: '50%',
              transform: 'translateY(-50%)',
              borderWidth: 5,
              borderStyle: 'solid',
              borderColor: 'transparent #0F172A transparent transparent',
            }}
          />
          {hoveredTooltip.label}
        </div>
      )}

      {/* Navigation Rail / Collapsible Sidebar */}
      <aside
        id="customer-sidebar"
        role="navigation"
        aria-label="Customer Navigation"
        className={`app-sidebar ${isExpanded ? 'expanded open' : 'collapsed'}`}
      >
        {/* Brand Header */}
        <div
          style={{
            height: 'var(--header-height)',
            display: 'flex',
            alignItems: 'center',
            padding: isExpanded ? '0 20px' : '0 12px',
            borderBottom: '1px solid var(--color-border)',
            justifyContent: isExpanded ? 'space-between' : 'center',
            minHeight: 'var(--header-height)',
          }}
        >
          {isExpanded ? (
            <>
              <QueueLessLogo size="md" subtitle="EXPRESS PICKUP" variant="standard" />
              <button
                onClick={() => setIsExpanded(false)}
                aria-label="Close navigation menu"
                className="mobile-close-btn"
              >
                <X size={20} color="var(--color-text-muted)" />
              </button>
            </>
          ) : (
            <div
              className="nav-rail-item"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
              onClick={() => setIsExpanded(true)}
              onMouseEnter={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                setHoveredTooltip({ label: 'QueueLess Express (Expand)', top: rect.top + rect.height / 2 });
              }}
              onMouseLeave={() => setHoveredTooltip(null)}
              title="QueueLess - Click to expand"
            >
              <QueueLessLogo size={36} variant="mark-only" />
            </div>
          )}
        </div>

        {/* Navigation Links */}
        <div style={{ flex: 1, padding: isExpanded ? '20px 14px' : '16px 8px', overflowY: 'auto' }}>
          {isExpanded && (
            <div
              className="sidebar-section-title"
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: 'var(--color-text-light)',
                textTransform: 'uppercase',
                letterSpacing: '0.8px',
                padding: '0 8px 10px',
              }}
            >
              Customer Menu
            </div>
          )}

          {CUSTOMER_NAV_ITEMS.map((item) => (
            <div className="nav-rail-item" key={item.path}>
              <NavLink
                to={item.path}
                end={item.end}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={handleNavClick}
                aria-label={item.label}
                onMouseEnter={(e) => {
                  if (!isExpanded) {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setHoveredTooltip({ label: item.label, top: rect.top + rect.height / 2 });
                  }
                }}
                onMouseLeave={() => setHoveredTooltip(null)}
              >
                <item.icon size={19} className="nav-icon" />
                <span className="nav-label">{item.label}</span>
              </NavLink>
            </div>
          ))}
        </div>

        {/* User Card Footer */}
        <div
          style={{
            padding: isExpanded ? '16px' : '12px 8px',
            borderTop: '1px solid var(--color-border)',
            display: 'flex',
            flexDirection: isExpanded ? 'row' : 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: isExpanded ? 10 : 8,
            backgroundColor: 'var(--color-bg)',
          }}
        >
          {isExpanded ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, overflow: 'hidden' }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 'var(--radius-full)',
                    backgroundColor: 'var(--color-tint)',
                    color: 'var(--color-primary)',
                    border: '1px solid var(--color-tint-border)',
                    fontWeight: 700,
                    fontSize: 14,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {user?.fullName?.charAt(0).toUpperCase() || 'C'}
                </div>
                <div className="user-info-text" style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      color: 'var(--color-text)',
                      whiteSpace: 'nowrap',
                      textOverflow: 'ellipsis',
                      overflow: 'hidden',
                    }}
                  >
                    {user?.fullName || 'Customer'}
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      color: 'var(--color-text-muted)',
                      whiteSpace: 'nowrap',
                      textOverflow: 'ellipsis',
                      overflow: 'hidden',
                    }}
                  >
                    {user?.email || 'customer@queueless.com'}
                  </div>
                </div>
              </div>
              <button
                onClick={handleLogout}
                title="Sign Out"
                aria-label="Sign Out"
                style={{
                  padding: 6,
                  borderRadius: 'var(--radius-sm)',
                  color: 'var(--color-text-muted)',
                  display: 'flex',
                  alignItems: 'center',
                  cursor: 'pointer',
                }}
              >
                <LogOut size={18} />
              </button>
            </>
          ) : (
            <div
              className="user-rail-item"
              style={{
                position: 'relative',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '100%',
                padding: '4px 0',
              }}
              onClick={() => navigate('/customer/profile')}
              onMouseEnter={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                setHoveredTooltip({ label: `Account (${user?.fullName || 'Customer'})`, top: rect.top + rect.height / 2 });
              }}
              onMouseLeave={() => setHoveredTooltip(null)}
              title={`Account (${user?.fullName || 'Customer'})`}
            >
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 'var(--radius-full)',
                  backgroundColor: 'var(--color-tint)',
                  color: 'var(--color-primary)',
                  border: '1px solid var(--color-tint-border)',
                  fontWeight: 700,
                  fontSize: 14,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {user?.fullName?.charAt(0).toUpperCase() || 'C'}
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Main Wrapper */}
      <div className={`app-main-wrapper ${isExpanded ? 'sidebar-expanded' : ''}`}>
        {/* Top Header */}
        <header className="app-header glass-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flex: 1, maxWidth: 580 }}>
            <button
              onClick={() => setIsExpanded((prev) => !prev)}
              aria-label={isExpanded ? 'Collapse navigation rail' : 'Expand navigation rail'}
              aria-expanded={isExpanded}
              aria-controls="customer-sidebar"
              className="menu-toggle-btn mobile-menu-btn"
            >
              <Menu size={22} />
            </button>
            <form onSubmit={handleSearchSubmit} style={{ width: '100%', position: 'relative' }}>
              <Search
                size={17}
                style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)', pointerEvents: 'none' }}
              />
              <input
                type="search"
                autoComplete="on"
                autoCorrect="on"
                spellCheck={true}
                enterKeyHint="search"
                placeholder="Search partner shops, categories, or items..."
                value={searchQuery}
                onFocus={() => {
                  setSearchFocused(true);
                  if (cachedShops.length === 0) {
                    shopService.getActiveShops().then(setCachedShops).catch(() => {});
                  }
                }}
                onBlur={() => {
                  window.setTimeout(() => setSearchFocused(false), 180);
                }}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (cachedShops.length === 0) {
                    shopService.getActiveShops().then(setCachedShops).catch(() => {});
                  }
                }}
                style={{
                  width: '100%',
                  padding: '9px 14px 9px 36px',
                  backgroundColor: 'var(--color-surface)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-full)',
                  fontSize: 13.5,
                  outline: 'none',
                  color: 'var(--color-text)',
                }}
              />

              {searchFocused && searchQuery.trim().length > 0 && (
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 6px)',
                    left: 0,
                    right: 0,
                    backgroundColor: '#FFFFFF',
                    border: '1px solid var(--color-border)',
                    borderRadius: 14,
                    boxShadow: '0 12px 28px rgba(15, 23, 42, 0.14)',
                    zIndex: 120,
                    overflow: 'hidden',
                  }}
                >
                  {searchSuggestions.length > 0 ? (
                    searchSuggestions.map((shop) => (
                      <button
                        key={shop.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setSearchFocused(false);
                          setSearchQuery('');
                          navigate(`/customer/shop/${shop.id}`);
                        }}
                        style={{
                          width: '100%',
                          padding: '10px 14px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          textAlign: 'left',
                          borderBottom: '1px solid var(--color-border-subtle)',
                          backgroundColor: '#FFFFFF',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--color-text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {shop.shopName || shop.name}
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>
                            {shop.category} • {shop.city}
                          </div>
                        </div>
                        <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--color-primary)', flexShrink: 0 }}>
                          Open →
                        </span>
                      </button>
                    ))
                  ) : (
                    <button
                      type="submit"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setSearchFocused(false);
                        navigate(`/customer/shops?search=${encodeURIComponent(searchQuery.trim())}`);
                      }}
                      style={{
                        width: '100%',
                        padding: '11px 14px',
                        textAlign: 'left',
                        fontSize: 13,
                        fontWeight: 600,
                        color: 'var(--color-primary)',
                        backgroundColor: '#FFFFFF',
                        cursor: 'pointer',
                      }}
                    >
                      Search for “{searchQuery.trim()}” →
                    </button>
                  )}
                </div>
              )}
            </form>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <NavLink
              to="/customer/cart"
              style={{
                position: 'relative',
                padding: 8,
                borderRadius: 'var(--radius-full)',
                backgroundColor: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                color: 'var(--color-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              aria-label="My Cart"
            >
              <ShoppingCart size={20} />
              {cartCount > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: 2,
                    right: 2,
                    minWidth: 16,
                    height: 16,
                    borderRadius: 'var(--radius-full)',
                    backgroundColor: 'var(--color-accent)',
                    color: '#0F5132',
                    fontSize: 10,
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0 4px',
                    boxShadow: '0 0 0 2px var(--color-surface)',
                  }}
                >
                  {cartCount > 99 ? '99+' : cartCount}
                </span>
              )}
            </NavLink>

            <NavLink
              to="/customer/profile/notifications"
              style={{
                position: 'relative',
                padding: 8,
                borderRadius: 'var(--radius-full)',
                backgroundColor: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                color: 'var(--color-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              title="Notifications"
              aria-label="Notifications"
            >
              <Bell size={20} />
              {unreadNotificationsCount > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: 2,
                    right: 2,
                    minWidth: 16,
                    height: 16,
                    borderRadius: 'var(--radius-full)',
                    backgroundColor: 'var(--color-primary)',
                    color: '#FFFFFF',
                    fontSize: 10,
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0 4px',
                    boxShadow: '0 0 0 2px var(--color-surface)',
                  }}
                >
                  {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                </span>
              )}
            </NavLink>

            {/* Top Header User Profile Pill */}
            <NavLink
              to="/customer/profile"
              className="header-profile-link"
              title={`Account Profile (${displayName})`}
              aria-label="My Account Profile"
            >
              <div className="header-profile-avatar">
                {displayName.charAt(0).toUpperCase()}
              </div>
              <span className="header-profile-name">
                {displayName}
              </span>
            </NavLink>
          </div>
        </header>

        {/* Page Content */}
        <main className="app-content">
          <Outlet />
        </main>
        <NotificationToastPoller role="CUSTOMER" />
      </div>

      {/* Mobile Bottom Navigation Bar (Handheld phones & Android App) */}
      <nav className="mobile-bottom-nav" aria-label="Mobile Bottom Navigation">
        {CUSTOMER_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isCart = item.path === '/customer/cart';
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.end}
              className={({ isActive }) => `mobile-bottom-nav-item ${isActive ? 'active' : ''}`}
            >
              {({ isActive }) => (
                <>
                  <div className={`mobile-bottom-nav-icon-wrap ${isActive ? 'active' : ''}`}>
                    <Icon size={20} strokeWidth={isActive ? 2.3 : 1.9} />
                    {isCart && cartCount > 0 && (
                      <span className="mobile-cart-badge">
                        {cartCount > 99 ? '99+' : cartCount}
                      </span>
                    )}
                  </div>
                  <span className="mobile-bottom-nav-label">
                    {item.mobileLabel || item.label}
                  </span>
                  {isActive && <span className="mobile-nav-active-dot" />}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
};
