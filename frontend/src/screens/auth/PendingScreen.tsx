import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Logo } from '../../components/common/Logo';
import { IconRefresh, IconLogout, IconClock } from '../../components/common/Icons';

export const PendingScreen: React.FC = () => {
  const { user, refreshUser, logout } = useAuth();
  const { t } = useLanguage();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshUser();
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
        padding: '32px 24px',
        backgroundColor: 'var(--color-bg)',
        justifyContent: 'space-between',
        alignItems: 'center',
        textAlign: 'center',
      }}
    >
      <div style={{ marginTop: '20px' }}>
        <Logo size="medium" showSubtitle={true} />
      </div>

      <div
        style={{
          maxWidth: '380px',
          padding: '24px 20px',
          backgroundColor: 'var(--color-surface)',
          border: '1px solid var(--color-gold-border)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div
          style={{
            width: '56px',
            height: '56px',
            borderRadius: '50%',
            backgroundColor: 'var(--color-gold-light)',
            color: 'var(--color-gold-dark)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 16px',
          }}
        >
          <IconClock size={28} color="var(--color-gold-dark)" />
        </div>

        <h3
          style={{
            fontSize: '18px',
            fontWeight: 700,
            color: 'var(--color-text-primary)',
            marginBottom: '10px',
          }}
        >
          {t.pendingTitle}
        </h3>

        <p
          style={{
            fontSize: '14px',
            color: 'var(--color-text-secondary)',
            lineHeight: 1.5,
            marginBottom: '16px',
          }}
        >
          {t.pendingDesc}
        </p>

        {user && (
          <div
            style={{
              padding: '10px 14px',
              backgroundColor: 'var(--color-surface-subtle)',
              borderRadius: 'var(--radius-sm)',
              fontSize: '13px',
              color: 'var(--color-text-secondary)',
              marginBottom: '20px',
            }}
          >
            <div><strong>{user.fullName}</strong></div>
            <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>{user.email}</div>
          </div>
        )}

        <button
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="btn btn-primary"
          style={{ width: '100%', marginBottom: '10px' }}
        >
          <IconRefresh size={16} />
          <span>{isRefreshing ? t.loading : t.refreshStatus}</span>
        </button>

        <button
          onClick={() => { void logout().catch(() => {}); }}
          className="btn btn-secondary"
          style={{ width: '100%' }}
        >
          <IconLogout size={16} />
          <span>{t.logoutButton}</span>
        </button>
      </div>

      <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
        {t.footerText}
      </div>
    </div>
  );
};
