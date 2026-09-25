import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { IconCross } from './Icons';

interface ErrorBannerProps {
  title?: string;
  message: string;
  onDismiss?: () => void;
  onRetry?: () => void;
}

export const ErrorBanner: React.FC<ErrorBannerProps> = ({
  title,
  message,
  onDismiss,
  onRetry,
}) => {
  const { t } = useLanguage();
  const displayTitle = title ?? t.errorGeneric;

  return (
    <div
      style={{
        backgroundColor: 'var(--color-status-absent-bg)',
        border: '1px solid var(--color-status-absent-border)',
        borderRadius: 'var(--radius-md)',
        padding: '12px 14px',
        margin: '12px 0',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: '12px',
      }}
      role="alert"
    >
      <div style={{ flex: 1 }}>
        {displayTitle && (
          <div
            style={{
              fontSize: '13.5px',
              fontWeight: 600,
              color: 'var(--color-status-absent)',
              marginBottom: '2px',
            }}
          >
            {displayTitle}
          </div>
        )}
        <div style={{ fontSize: '13px', color: '#991B1B', lineHeight: 1.4 }}>
          {message}
        </div>
        {onRetry && (
          <button
            onClick={onRetry}
            style={{
              marginTop: '8px',
              padding: '4px 10px',
              fontSize: '12.5px',
              fontWeight: 600,
              color: 'var(--color-status-absent)',
              backgroundColor: 'transparent',
              border: '1px solid var(--color-status-absent)',
              borderRadius: 'var(--radius-sm)',
              cursor: 'pointer',
            }}
          >
            {t.refreshStatus}
          </button>
        )}
      </div>

      {onDismiss && (
        <button
          onClick={onDismiss}
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--color-status-absent)',
            cursor: 'pointer',
            padding: '2px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          aria-label="Dismiss"
        >
          <IconCross size={16} />
        </button>
      )}
    </div>
  );
};
