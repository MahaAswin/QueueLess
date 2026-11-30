import React, { useState, useEffect } from 'react';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { OfflineBanner } from './OfflineBanner';
import { OfflineScreen } from './OfflineScreen';

export const OfflineManager: React.FC = () => {
  const {
    isOnline,
    isChecking,
    lastChecked,
    showReconnectedToast,
    checkConnection,
    dismissReconnectedToast,
  } = useNetworkStatus();

  const [showModal, setShowModal] = useState<boolean>(false);

  // If back online, auto-close the offline modal
  useEffect(() => {
    if (isOnline) {
      setShowModal(false);
    }
  }, [isOnline]);

  return (
    <>
      {/* 1. Global Non-Intrusive Floating Top Banner */}
      <OfflineBanner
        isOnline={isOnline}
        isChecking={isChecking}
        showReconnectedToast={showReconnectedToast}
        onRetry={checkConnection}
        onOpenDetails={() => setShowModal(true)}
        onDismissToast={dismissReconnectedToast}
      />

      {/* 2. Full Diagnostics & Action Overlay */}
      {showModal && !isOnline && (
        <OfflineScreen
          isChecking={isChecking}
          onRetry={checkConnection}
          lastChecked={lastChecked}
          onDismiss={() => setShowModal(false)}
          isOverlay={true}
        />
      )}
    </>
  );
};
