import { useEffect } from 'react';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AlertProvider } from './context/AlertContext';
import { AppRoutes } from './routes/AppRoutes';
import { apiClient } from './api/axiosClient';
import { CapacitorBridge } from './components/native/CapacitorBridge';
import { GlobalLoadingIndicator } from './components/feedback/GlobalLoadingIndicator';
import { OfflineManager } from './components/network/OfflineManager';

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    const mainEl = document.querySelector('main.app-content');
    if (mainEl) {
      mainEl.scrollTop = 0;
    }
  }, [pathname]);

  return null;
}

export function App() {
  useEffect(() => {
    // Proactively wake up backend from Render free-tier sleep on app load
    apiClient.get('/api/health').catch(() => {
      // Ignore background wake-up errors
    });
  }, []);

  return (
    <BrowserRouter>
      <ScrollToTop />
      <CapacitorBridge />
      <GlobalLoadingIndicator />
      <OfflineManager />
      <AlertProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </AlertProvider>
    </BrowserRouter>
  );
}

export default App;
