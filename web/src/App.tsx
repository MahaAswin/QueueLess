import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AlertProvider } from './context/AlertContext';
import { AppRoutes } from './routes/AppRoutes';
import { apiClient } from './api/axiosClient';
import { CapacitorBridge } from './components/native/CapacitorBridge';
import { GlobalLoadingIndicator } from './components/feedback/GlobalLoadingIndicator';
import { OfflineManager } from './components/network/OfflineManager';

export function App() {
  useEffect(() => {
    // Proactively wake up backend from Render free-tier sleep on app load
    apiClient.get('/api/health').catch(() => {
      // Ignore background wake-up errors
    });
  }, []);

  return (
    <BrowserRouter>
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
