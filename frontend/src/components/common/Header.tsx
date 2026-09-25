import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { IconArrowLeft, IconLogout } from './Icons';

interface HeaderProps {
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  rightAction?: React.ReactNode;
  showGreeting?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  onBack,
  rightAction,
  showGreeting = false,
}) => {
  const { t } = useLanguage();
  const { user, logout } = useAuth();

  // Extract first letters for avatar circle
  const initials = user?.fullName
    ? user.fullName
        .split(' ')
        .map((p) => p[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'IL';

  return (
    <header
      className="safe-header"
      style={{
        backgroundColor: 'var(--color-surface)',
        borderBottom: '1px solid var(--color-border)',
        paddingTop: 'max(12px, var(--tg-safe-top))',
        paddingBottom: '12px',
        paddingLeft: 'max(16px, var(--tg-safe-left))',
        paddingRight: 'max(16px, var(--tg-safe-right))',
        position: 'sticky',
        top: 0,
        zIndex: 40,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          minHeight: '40px',
          maxWidth: '1440px',
          margin: '0 auto',
          width: '100%',
        }}
      >
        {/* Left Side */}
        {onBack ? (
          <button
            onClick={onBack}
            className="btn btn-secondary"
            style={{
              minHeight: '36px',
              padding: '6px 12px',
              fontSize: '14px',
              gap: '6px',
              borderRadius: 'var(--radius-sm)',
            }}
            aria-label={t.back}
          >
            <IconArrowLeft size={16} />
            <span>{t.back}</span>
          </button>
        ) : showGreeting && user ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '50%',
                backgroundColor: 'var(--color-primary-light)',
                color: 'var(--color-primary)',
                fontWeight: 700,
                fontSize: '14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid rgba(19, 78, 63, 0.2)',
              }}
            >
              {initials}
            </div>
            <div>
              <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                {t.greeting}
              </div>
              <div
                style={{
                  fontSize: '15px',
                  fontWeight: 600,
                  color: 'var(--color-text-primary)',
                }}
              >
                {user.role === 'TEACHER' || user.role === 'ADMIN' ? `${t.teacherTitle} ` : ''}
                {user.fullName.split(' ')[0]}
              </div>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <img
              src="/ilm-emblem.png"
              alt="ILM"
              width={26}
              height={26}
              style={{
                width: '26px',
                height: '26px',
                objectFit: 'contain',
                display: 'block',
              }}
            />
            <span
              className="brand-title"
              style={{ fontSize: '19px', color: 'var(--color-primary)', fontWeight: 700 }}
            >
              {title || 'ILM'}
            </span>
          </div>
        )}

        {/* Center Title if Back Button is present */}
        {onBack && title && (
          <div style={{ textAlign: 'center', flex: 1, margin: '0 8px' }}>
            <h2
              style={{
                fontSize: '16px',
                fontWeight: 600,
                margin: 0,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {title}
            </h2>
            {subtitle && (
              <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', margin: 0 }}>
                {subtitle}
              </p>
            )}
          </div>
        )}

        {/* Right Side */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {rightAction ? (
            rightAction
          ) : user ? (
            <button
              onClick={() => { void logout().catch(() => {}); }}
              title={t.logoutButton}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--color-text-muted)',
                cursor: 'pointer',
                padding: '6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 'var(--radius-sm)',
              }}
              aria-label={t.logoutButton}
            >
              <IconLogout size={18} />
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
};
