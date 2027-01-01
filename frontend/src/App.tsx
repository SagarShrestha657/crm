import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { LoadingScreen } from './components/common/LoadingScreen';
import { ToastHost } from './components/common/ToastHost';
import { AppRoutes } from './routes/AppRoutes';
import { useAuthStore } from './stores/useAuthStore';
import {
  registerForceLogoutHandler,
  subscribeAuthBroadcast,
} from './utils/apiClient';

export function App() {
  const status = useAuthStore((s) => s.status);
  const hydrate = useAuthStore((s) => s.hydrate);
  const clearSession = useAuthStore((s) => s.clearSession);

  useEffect(() => {
    registerForceLogoutHandler(() => {
      clearSession();
    });
    const unsubscribe = subscribeAuthBroadcast({
      onLogout: () => clearSession(),
    });
    hydrate();
    return unsubscribe;
  }, [hydrate, clearSession]);

  if (status === 'booting') {
    return <LoadingScreen />;
  }

  return (
    <BrowserRouter>
      <AppRoutes />
      <ToastHost />
    </BrowserRouter>
  );
}

export default App;
