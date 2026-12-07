import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { AlertModal, type AlertModalOptions } from '../components/ui/AlertModal';

interface AlertContextType {
  showAlert: (options: AlertModalOptions | string) => void;
  showConfirm: (options: AlertModalOptions) => void;
  closeAlert: () => void;
}

const AlertContext = createContext<AlertContextType | undefined>(undefined);

export const AlertProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [modalOptions, setModalOptions] = useState<AlertModalOptions | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const showAlert = useCallback((options: AlertModalOptions | string) => {
    let opts: AlertModalOptions;
    if (typeof options === 'string') {
      let type: 'warning' | 'error' | 'info' | 'success' = 'warning';
      let title = 'Action Required';

      if (/slot/i.test(options)) {
        title = 'Pickup Slot Required';
        type = 'warning';
      } else if (/error|failed|invalid|cannot|unable|rejected/i.test(options)) {
        title = 'Notice';
        type = 'error';
      } else if (/success|verified|completed|saved/i.test(options)) {
        title = 'Success';
        type = 'success';
      }

      opts = {
        title,
        message: options,
        type,
      };
    } else {
      opts = options;
    }

    setModalOptions(opts);
    setIsOpen(true);
  }, []);

  const showConfirm = useCallback((options: AlertModalOptions) => {
    setModalOptions({
      ...options,
      cancelLabel: options.cancelLabel || 'Cancel',
      confirmLabel: options.confirmLabel || 'Confirm',
    });
    setIsOpen(true);
  }, []);

  const closeAlert = useCallback(() => {
    setIsOpen(false);
  }, []);

  // Intercept window.alert so all native browser alerts become attractive QueueLess modals
  useEffect(() => {
    const originalAlert = window.alert;

    window.alert = (message?: any) => {
      const msg = typeof message === 'string' ? message : String(message || '');
      showAlert(msg);
    };

    return () => {
      window.alert = originalAlert;
    };
  }, [showAlert]);

  return (
    <AlertContext.Provider value={{ showAlert, showConfirm, closeAlert }}>
      {children}
      <AlertModal isOpen={isOpen} options={modalOptions} onClose={closeAlert} />
    </AlertContext.Provider>
  );
};

export const useAlert = (): AlertContextType => {
  const context = useContext(AlertContext);
  if (!context) {
    throw new Error('useAlert must be used within an AlertProvider');
  }
  return context;
};
