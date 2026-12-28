import React from 'react';

export interface ToastBannerProps {
  readonly message: string | null;
  readonly tone?: 'info' | 'warning' | 'error';
  readonly onDismiss: () => void;
}

export const ToastBanner: React.FC<ToastBannerProps> = ({
  message,
  tone = 'info',
  onDismiss,
}) => {
  if (!message) return null;

  const borderColor =
    tone === 'error'
      ? 'var(--status-error)'
      : tone === 'warning'
        ? 'var(--status-warn)'
        : 'var(--accent-primary)';

  return (
    <div
      className="toast-banner"
      role="status"
      aria-live="polite"
      style={{ borderColor }}
    >
      <span style={{ fontSize: 12.5 }}>{message}</span>
      <button type="button" className="btn btn-sm" onClick={onDismiss}>
        Dismiss
      </button>
    </div>
  );
};
