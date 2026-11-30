interface CashfreeCheckoutOptions {
  paymentSessionId: string;
  redirectTarget?: '_modal' | '_self' | '_blank';
}

export interface CashfreeCheckoutResult {
  error?: { message: string; code?: string };
  redirect?: boolean;
  paymentDetails?: unknown;
}

declare global {
  interface Window {
    Cashfree?: (config: { mode: 'sandbox' | 'production' }) => {
      checkout: (options: CashfreeCheckoutOptions) => Promise<CashfreeCheckoutResult>;
    };
  }
}

/**
 * Loads the Cashfree Payments Web Checkout SDK dynamically if not already available.
 */
export function loadCashfreeSdk(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window !== 'undefined' && window.Cashfree) {
      resolve();
      return;
    }
    const existing = document.querySelector('script[src*="cashfree.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load Cashfree SDK script.')));
      // If already loaded before listener attached
      if (window.Cashfree) {
        resolve();
      }
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Cashfree SDK script from sdk.cashfree.com'));
    document.head.appendChild(script);
  });
}

/**
 * Launches the Cashfree Checkout popup modal for the given paymentSessionId.
 */
export async function launchCashfreeCheckout(
  paymentSessionId: string,
  environment: string = 'SANDBOX'
): Promise<CashfreeCheckoutResult> {
  await loadCashfreeSdk();

  if (!window.Cashfree) {
    throw new Error('Cashfree Payment Gateway SDK is unavailable.');
  }

  const mode = environment.toUpperCase() === 'PRODUCTION' || environment.toUpperCase() === 'PROD'
    ? 'production'
    : 'sandbox';

  const cashfree = window.Cashfree({ mode });

  return cashfree.checkout({
    paymentSessionId,
    redirectTarget: '_modal',
  });
}
