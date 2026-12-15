import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

interface ToastNotificationProps {
  message: string | null;
  variant?: 'success' | 'error';
  onClose: () => void;
}

export function ToastNotification({
  message,
  variant = 'success',
  onClose,
}: ToastNotificationProps) {
  const [exiting, setExiting] = useState(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!message) {
      setExiting(false);
      return;
    }

    setExiting(false);
    const exitTimer = window.setTimeout(() => {
      setExiting(true);
    }, 2650);

    const closeTimer = window.setTimeout(() => {
      onCloseRef.current();
    }, 3000);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(closeTimer);
    };
  }, [message]);

  if (!message) return null;

  const isError = variant === 'error';

  return (
    <div
      className="toast-container"
      style={isError ? { top: 82 } : undefined}
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
    >
      <div
        className={`toast-card ${isError ? 'toast-card--error' : ''} ${
          exiting ? 'toast-card--exit' : 'toast-card--enter'
        }`}
      >
        {isError ? (
          <AlertCircle size={18} color="#f87171" style={{ flexShrink: 0 }} />
        ) : (
          <CheckCircle2 size={18} color="#34d399" style={{ flexShrink: 0 }} />
        )}
        <span>{message}</span>
      </div>
    </div>
  );
}
