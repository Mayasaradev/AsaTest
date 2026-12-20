import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { dismissToast } from '../store/slices/uiSlice';

export function Toasts() {
  const toasts = useAppSelector((s) => s.ui.toasts);
  const dispatch = useAppDispatch();

  useEffect(() => {
    const timers = toasts.map((t) =>
      setTimeout(() => dispatch(dismissToast(t.id)), 2500),
    );
    return () => timers.forEach(clearTimeout);
  }, [toasts, dispatch]);

  if (toasts.length === 0) return null;

  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast">{t.message}</div>
      ))}
    </div>
  );
}
