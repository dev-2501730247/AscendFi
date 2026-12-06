import { useEffect } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const useBudgetNotifications = () => {
  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    if (!user?.id) {
      return undefined;
    }

    const socket = io({ withCredentials: true });

    const handleConnectError = (error) => {
      const reason = error?.message || 'Connection failed';
      console.warn(`[AscendFi] Budget notifications unavailable: ${reason}`);
    };

    const handleBudgetAlert = (alert) => {
      if (!alert?.message) {
        return;
      }

      if (alert.threshold >= 100) {
        toast.error(alert.message);
      } else {
        toast.info(alert.message);
      }
    };

    socket.on('budget:alert', handleBudgetAlert);
    socket.on('connect_error', handleConnectError);

    return () => {
      socket.off('budget:alert', handleBudgetAlert);
      socket.off('connect_error', handleConnectError);
      socket.disconnect();
    };
  }, [toast, user?.id]);
};
