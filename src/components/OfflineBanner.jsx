import { useEffect, useState } from 'react';
import { WifiOff, Wifi } from 'lucide-react';

// Shows a fixed banner while the browser has no internet connection, and a
// brief "back online" confirmation once it reconnects.
function OfflineBanner() {
  const [offline, setOffline] = useState(!navigator.onLine);
  const [justReconnected, setJustReconnected] = useState(false);

  useEffect(() => {
    const handleOffline = () => {
      setOffline(true);
      setJustReconnected(false);
    };

    const handleOnline = () => {
      setOffline(false);
      setJustReconnected(true);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  useEffect(() => {
    if (!justReconnected) return;
    const timer = setTimeout(() => setJustReconnected(false), 4000);
    return () => clearTimeout(timer);
  }, [justReconnected]);

  if (offline) {
    return (
      <div
        role="alert"
        className="fixed inset-x-0 top-0 z-100 flex items-center justify-center gap-2 bg-amber-500 px-4 py-2 text-sm font-medium text-slate-900 shadow-lg"
      >
        <WifiOff className="h-4 w-4 shrink-0" />
        You are offline — reconnect to save your changes.
      </div>
    );
  }

  if (justReconnected) {
    return (
      <div
        role="status"
        className="fixed inset-x-0 top-0 z-100 flex items-center justify-center gap-2 bg-emerald-500 px-4 py-2 text-sm font-medium text-white shadow-lg"
      >
        <Wifi className="h-4 w-4 shrink-0" />
        Back online — you can save again.
      </div>
    );
  }

  return null;
}

export default OfflineBanner;
