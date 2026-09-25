import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Logo } from '../../components/common/Logo';
import { IconLogout, IconLock } from '../../components/common/Icons';

export const BlockedScreen: React.FC = () => {
  const { user, logout } = useAuth();
  const { t } = useLanguage();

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
          border: '1px solid var(--color-status-absent-border)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div
          style={{
            width: '56px',
            height: '56px',
            borderRadius: '50%',
            backgroundColor: 'var(--color-status-absent-bg)',
            color: 'var(--color-status-absent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 16px',
          }}
        >
          <IconLock size={28} color="var(--color-status-absent)" />
        </div>

        <h3
          style={{
            fontSize: '18px',
            fontWeight: 700,
            color: 'var(--color-status-absent)',
            marginBottom: '10px',
          }}
        >
          {t.blockedTitle}
        </h3>

        <p
          style={{
            fontSize: '14px',
            color: 'var(--color-text-secondary)',
            lineHeight: 1.5,
            marginBottom: '20px',
          }}
        >
          {t.blockedDesc}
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
