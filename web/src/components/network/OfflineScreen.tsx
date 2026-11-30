import React from 'react';
import { WifiOff, RefreshCw, Smartphone, Plane, Radio, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Button } from '../ui/Button';
import logoMarkImg from '../../assets/logo-mark.png';

export interface OfflineScreenProps {
  isChecking: boolean;
  onRetry: () => void;
  lastChecked?: Date | null;
  onDismiss?: () => void;
  isOverlay?: boolean;
}

export const OfflineScreen: React.FC<OfflineScreenProps> = ({
  isChecking,
  onRetry,
  lastChecked,
  onDismiss,
  isOverlay = false,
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
    // Perform instant page refresh
    setTimeout(() => {
      if (typeof window !== 'undefined') {
        window.location.reload();
      }
    }, 150);
  };

  const formatTime = (date?: Date | null) => {
    if (!date) return 'Just now';
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  const containerStyle: React.CSSProperties = isOverlay
    ? {
        position: 'fixed',
        inset: 0,
        zIndex: 99998,
        backgroundColor: 'rgba(15, 23, 42, 0.72)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        overflowY: 'auto',
        animation: 'authModalFade 0.25s ease-out',
      }
    : {
        minHeight: '100vh',
        width: '100%',
        backgroundColor: 'var(--color-bg, #FBF6EC)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px',
      };

  return (
    <div style={containerStyle} role="alert" aria-live="assertive">
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: 460,
          backgroundColor: 'var(--color-surface, #FFFFFF)',
          borderRadius: 'var(--radius-xl, 20px)',
          border: '1px solid var(--color-border, #EADFC8)',
          boxShadow: '0 20px 40px -10px rgba(15, 23, 42, 0.22), 0 0 0 1px rgba(0, 0, 0, 0.04)',
          padding: '28px 24px',
          position: 'relative',
          overflow: 'hidden',
          animation: 'authModalSlideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {/* Top Decorative Brand Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 20,
            paddingBottom: 14,
            borderBottom: '1px solid var(--color-border-subtle, #F2E9DA)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img
              src={logoMarkImg}
              alt="QueueLess Logo"
              style={{
                width: 28,
                height: 28,
                objectFit: 'contain',
              }}
            />
            <span
              style={{
                fontFamily: 'var(--font-heading, "Outfit", sans-serif)',
                fontWeight: 800,
                fontSize: 16,
                color: 'var(--color-primary, #0F5132)',
                letterSpacing: '-0.02em',
              }}
            >
              QueueLess
            </span>
          </div>

          {/* Status Badge */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 10px',
              borderRadius: 20,
              backgroundColor: isChecking ? '#FEF3C7' : '#FEE2E2',
              color: isChecking ? '#B45309' : '#DC2626',
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                backgroundColor: isChecking ? '#F59E0B' : '#DC2626',
                display: 'inline-block',
                animation: isChecking ? 'pulse 1s infinite' : undefined,
              }}
            />
            {isChecking ? 'Checking...' : 'Offline'}
          </div>
        </div>

        {/* Pulsing Visual Disconnected Animation */}
        <div style={{ display: 'flex', justifyContent: 'center', margin: '14px 0 20px' }}>
          <div
            style={{
              position: 'relative',
              width: 80,
              height: 80,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {/* Outer animated soft pulse ring */}
            <div
              style={{
                position: 'absolute',
                inset: -6,
                borderRadius: '50%',
                backgroundColor: 'rgba(220, 38, 38, 0.12)',
                animation: 'pulseRing 2.4s ease-out infinite',
              }}
            />
            {/* Inner Icon Container */}
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: '50%',
                backgroundColor: '#FEF2F2',
                border: '2px solid #FECACA',
                color: '#DC2626',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 8px 18px rgba(220, 38, 38, 0.18)',
                zIndex: 1,
              }}
            >
              <WifiOff size={34} strokeWidth={2.2} />
            </div>
          </div>
        </div>

        {/* Content Heading & Subtitle */}
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <h2
            style={{
              fontFamily: 'var(--font-heading, "Outfit", sans-serif)',
              fontSize: 22,
              fontWeight: 800,
              color: 'var(--color-text-main, #1F2937)',
              margin: '0 0 8px 0',
              lineHeight: 1.25,
            }}
          >
            No Internet Connection
          </h2>
          <p
            style={{
              fontSize: 14,
              color: 'var(--color-text-muted, #6B7280)',
              lineHeight: 1.5,
              margin: 0,
            }}
          >
            We couldn’t reach the internet. Please verify your connection to continue using all QueueLess features.
          </p>
        </div>

        {/* Helpful Troubleshooting Steps Card */}
        <div
          style={{
            backgroundColor: 'var(--color-surface-subtle, #FBF6EC)',
            border: '1px solid var(--color-border, #EADFC8)',
            borderRadius: 'var(--radius-lg, 14px)',
            padding: '14px 16px',
            marginBottom: 22,
          }}
        >
          <div
            style={{
              fontSize: 12,
              fontWeight: 700,
              color: 'var(--color-text-main, #1F2937)',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              marginBottom: 10,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Radio size={14} color="var(--color-primary, #0F5132)" />
            Quick Troubleshooting
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13, color: 'var(--color-text, #374151)' }}>
              <Smartphone size={16} style={{ color: 'var(--color-primary, #0F5132)', flexShrink: 0, marginTop: 1 }} />
              <div>
                <strong>Wi-Fi & Mobile Data:</strong> Make sure Wi-Fi or mobile data is switched on and has signal.
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13, color: 'var(--color-text, #374151)' }}>
              <Plane size={16} style={{ color: 'var(--color-primary, #0F5132)', flexShrink: 0, marginTop: 1 }} />
              <div>
                <strong>Airplane Mode:</strong> Verify that Airplane mode is turned off.
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13, color: 'var(--color-text, #374151)' }}>
              <CheckCircle2 size={16} style={{ color: 'var(--color-primary, #0F5132)', flexShrink: 0, marginTop: 1 }} />
              <div>
                <strong>Auto-Recovery:</strong> QueueLess will automatically reconnect once your signal returns.
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <Button
            type="button"
            variant="primary"
            size="lg"
            onClick={handleRetry}
            isLoading={isChecking || isRefreshing}
            loadingText={isRefreshing ? "Refreshing Page..." : "Testing Connection..."}
            icon={<RefreshCw size={17} className={(isChecking || isRefreshing) ? 'spin-animation' : undefined} />}
            style={{
              width: '100%',
              minHeight: 48,
              fontSize: 15,
              fontWeight: 700,
              boxShadow: '0 4px 14px rgba(15, 81, 50, 0.28)',
            }}
          >
            Check Connection & Retry
          </Button>

          {isOverlay && onDismiss && (
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={onDismiss}
              icon={<ArrowLeft size={16} />}
              style={{
                width: '100%',
                minHeight: 44,
                fontSize: 14,
                color: 'var(--color-text, #374151)',
              }}
            >
              Continue with Cached View
            </Button>
          )}
        </div>

        {/* Footer Last Checked Info */}
        <div
          style={{
            marginTop: 16,
            textAlign: 'center',
            fontSize: 11.5,
            color: 'var(--color-text-muted, #9CA3AF)',
          }}
        >
          Last connection check: {formatTime(lastChecked)}
        </div>
      </div>
    </div>
  );
};
