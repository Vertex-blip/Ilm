import React, { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { IconArrowLeft, IconGlobe, IconLogout } from './Icons';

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
  const { language, setLanguage, t } = useLanguage();
  const { user, logout } = useAuth();
  const [langMenuOpen, setLangMenuOpen] = useState(false);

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
                Ассаляму алейкум,
              </div>
              <div
                style={{
                  fontSize: '15px',
                  fontWeight: 600,
                  color: 'var(--color-text-primary)',
                }}
              >
                {user.role === 'TEACHER' || user.role === 'ADMIN' ? 'Ұстаз ' : ''}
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
          ) : (
            <>
              {/* Language Selector */}
              <div style={{ position: 'relative' }}>
                <button
                  onClick={() => setLangMenuOpen(!langMenuOpen)}
                  style={{
                    background: 'transparent',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '4px 8px',
                    fontSize: '13px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    color: 'var(--color-text-secondary)',
                    cursor: 'pointer',
                  }}
                  aria-label="Language selection"
                >
                  <IconGlobe size={14} />
                  <span>{language === 'kk' ? 'Қазақша' : 'Русский'}</span>
                </button>

                {langMenuOpen && (
                  <div
                    style={{
                      position: 'absolute',
                      right: 0,
                      top: '100%',
                      marginTop: '4px',
                      backgroundColor: 'var(--color-surface)',
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-sm)',
                      boxShadow: 'var(--shadow-md)',
                      overflow: 'hidden',
                      zIndex: 50,
                      minWidth: '110px',
                    }}
                  >
                    <button
                      onClick={() => {
                        setLanguage('kk');
                        setLangMenuOpen(false);
                      }}
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        border: 'none',
                        background: language === 'kk' ? 'var(--color-primary-light)' : 'transparent',
                        color: language === 'kk' ? 'var(--color-primary)' : 'var(--color-text-primary)',
                        fontWeight: language === 'kk' ? 600 : 400,
                        fontSize: '13px',
                        textAlign: 'left',
                        cursor: 'pointer',
                      }}
                    >
                      Қазақша
                    </button>
                    <button
                      onClick={() => {
                        setLanguage('ru');
                        setLangMenuOpen(false);
                      }}
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        border: 'none',
                        background: language === 'ru' ? 'var(--color-primary-light)' : 'transparent',
                        color: language === 'ru' ? 'var(--color-primary)' : 'var(--color-text-primary)',
                        fontWeight: language === 'ru' ? 600 : 400,
                        fontSize: '13px',
                        textAlign: 'left',
                        cursor: 'pointer',
                      }}
                    >
                      Русский
                    </button>
                  </div>
                )}
              </div>

              {/* Logout button */}
              {user && (
                <button
                  onClick={logout}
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
              )}
            </>
          )}
        </div>
      </div>
    </header>
  );
};
