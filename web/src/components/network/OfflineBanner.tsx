import React from 'react';
import { WifiOff, RefreshCw, CheckCircle2, ChevronRight, X } from 'lucide-react';

export interface OfflineBannerProps {
  isOnline: boolean;
  isChecking: boolean;
  showReconnectedToast: boolean;
  onRetry: () => void;
  onOpenDetails: () => void;
  onDismissToast: () => void;
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({
  isOnline,
  isChecking,
  showReconnectedToast,
  onRetry,
  onOpenDetails,
  onDismissToast,
}) => {
  const [isRefreshing, setIsRefreshing] = React.useState<boolean>(false);

  const handleRetry = () => {
    setIsRefreshing(true);
    if (onRetry) {
      try {
        onRetry();
      } catch {
        // ignore probe error
      }
    }
    setTimeout(() => {
      if (typeof window !== 'undefined') {
        window.location.reload();
      }
    }, 150);
  };

  // If online and not showing the reconnected toast, render nothing
  if (isOnline && !showReconnectedToast) {
    return null;
  }

  // 1. Reconnected Green Toast
  if (showReconnectedToast) {
    return (
      <div
        role="status"
        aria-live="polite"
        style={{
          position: 'fixed',
          top: 'max(12px, env(safe-area-inset-top, 12px))',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 99995,
          maxWidth: '92%',
          width: 'max-content',
          backgroundColor: '#0F5132',
          color: '#FFFFFF',
          borderRadius: 30,
          padding: '8px 16px',
          boxShadow: '0 8px 24px rgba(15, 81, 50, 0.35), 0 2px 6px rgba(0, 0, 0, 0.12)',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          fontSize: 13,
          fontWeight: 600,
          animation: 'bannerSlideDown 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div
          style={{
            width: 20,
            height: 20,
            borderRadius: '50%',
            backgroundColor: 'rgba(255, 255, 255, 0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <CheckCircle2 size={14} color="#86EFAC" />
        </div>
        <span>Back online! Connection restored.</span>
        <button
          type="button"
          onClick={onDismissToast}
          aria-label="Close notification"
          style={{
            background: 'transparent',
            border: 'none',
            color: 'rgba(255, 255, 255, 0.75)',
            cursor: 'pointer',
            padding: 2,
            marginLeft: 4,
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <X size={14} />
        </button>
      </div>
    );
  }

  // 2. Persistent Offline Floating Banner
  return (
    <div
      role="alert"
      aria-live="assertive"
      style={{
        position: 'fixed',
        top: 'max(10px, env(safe-area-inset-top, 10px))',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 99995,
        width: 'calc(100% - 24px)',
        maxWidth: 580,
        backgroundColor: '#78350F', // Warm amber-brown
        color: '#FEF3C7',
        borderRadius: 14,
        padding: '10px 14px',
        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(254, 243, 199, 0.15)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        fontSize: 13,
        fontWeight: 500,
        animation: 'bannerSlideDown 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
        <div
          style={{
            width: 28,
            height: 28,
            borderRadius: 8,
            backgroundColor: 'rgba(254, 243, 199, 0.18)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <WifiOff size={16} color="#FDE68A" />
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 700, color: '#FFFFFF', fontSize: 13, lineHeight: 1.2 }}>
            You're browsing offline
          </div>
          <div
            style={{
              fontSize: 11.5,
              color: '#FDE68A',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            Some features require an internet connection
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
        <button
          type="button"
          onClick={handleRetry}
          disabled={isChecking || isRefreshing}
          style={{
            padding: '5px 10px',
            fontSize: 12,
            fontWeight: 700,
            borderRadius: 6,
            border: '1px solid rgba(254, 243, 199, 0.35)',
            backgroundColor: 'rgba(255, 255, 255, 0.12)',
            color: '#FFFFFF',
            cursor: isChecking || isRefreshing ? 'not-allowed' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            transition: 'all 0.15s ease',
          }}
        >
          <RefreshCw size={12} className={(isChecking || isRefreshing) ? 'spin-animation' : undefined} />
          <span>{isRefreshing ? 'Refreshing' : isChecking ? 'Checking' : 'Retry'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenDetails}
          style={{
            padding: '5px 8px',
            fontSize: 12,
            fontWeight: 600,
            borderRadius: 6,
            border: 'none',
            backgroundColor: 'transparent',
            color: '#FDE68A',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 2,
          }}
          aria-label="View network troubleshooting options"
        >
          <span>Details</span>
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
};
