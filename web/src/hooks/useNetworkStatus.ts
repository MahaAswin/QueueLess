import { useState, useEffect, useCallback, useRef } from 'react';

export interface NetworkStatus {
  isOnline: boolean;
  wasOffline: boolean;
  isChecking: boolean;
  lastChecked: Date | null;
  showReconnectedToast: boolean;
  checkConnection: () => Promise<boolean>;
  dismissReconnectedToast: () => void;
}

export function useNetworkStatus(): NetworkStatus {
  const [isOnline, setIsOnline] = useState<boolean>(() => {
    return typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? navigator.onLine
      : true;
  });
  const [wasOffline, setWasOffline] = useState<boolean>(false);
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [lastChecked, setLastChecked] = useState<Date | null>(() => new Date());
  const [showReconnectedToast, setShowReconnectedToast] = useState<boolean>(false);

  const reconnectedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissReconnectedToast = useCallback(() => {
    setShowReconnectedToast(false);
  }, []);

  /**
   * Actively probe internet connectivity beyond local network association.
   */
  const checkConnection = useCallback(async (): Promise<boolean> => {
    setIsChecking(true);
    setLastChecked(new Date());

    // 1. Fast browser status check
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setIsOnline(false);
      setWasOffline(true);
      setIsChecking(false);
      return false;
    }

    // 2. Active network ping check with abort timeout
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);

      // Probe a small static asset with a timestamp to bust caches
      const pingUrl = `/favicon.ico?_ping=${Date.now()}`;
      const response = await fetch(pingUrl, {
        method: 'HEAD',
        cache: 'no-store',
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const online = response.ok || response.status === 304 || response.type === 'opaque';
      setIsOnline(online);

      if (online && wasOffline) {
        setShowReconnectedToast(true);
        if (reconnectedTimerRef.current) clearTimeout(reconnectedTimerRef.current);
        reconnectedTimerRef.current = setTimeout(() => {
          setShowReconnectedToast(false);
          setWasOffline(false);
        }, 3500);
      } else if (!online) {
        setWasOffline(true);
      }

      setIsChecking(false);
      return online;
    } catch {
      // Fetch aborted or network error -> offline
      setIsOnline(false);
      setWasOffline(true);
      setIsChecking(false);
      return false;
    }
  }, [wasOffline]);

  // Listen to browser online / offline lifecycle events
  useEffect(() => {
    const handleOnline = () => {
      // Double-check with an active probe to ensure true upstream internet
      checkConnection().then((online) => {
        if (online && wasOffline) {
          setShowReconnectedToast(true);
          if (reconnectedTimerRef.current) clearTimeout(reconnectedTimerRef.current);
          reconnectedTimerRef.current = setTimeout(() => {
            setShowReconnectedToast(false);
            setWasOffline(false);
          }, 3500);
        }
      });
    };

    const handleOffline = () => {
      setIsOnline(false);
      setWasOffline(true);
      setShowReconnectedToast(false);
      setLastChecked(new Date());
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (reconnectedTimerRef.current) {
        clearTimeout(reconnectedTimerRef.current);
      }
    };
  }, [checkConnection, wasOffline]);

  return {
    isOnline,
    wasOffline,
    isChecking,
    lastChecked,
    showReconnectedToast,
    checkConnection,
    dismissReconnectedToast,
  };
}
