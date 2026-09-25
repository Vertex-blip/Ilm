import React, { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { Logo } from './Logo';
import {
  IconArrowLeft,
  IconBell,
  IconCalendar,
  IconMenu,
} from './Icons';

interface HeaderProps {
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  rightAction?: React.ReactNode;
  showGreeting?: boolean;
  onOpenMenu?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  onBack,
  rightAction,
  showGreeting = false,
  onOpenMenu,
}) => {
  const { language } = useLanguage();
  const { user, logout } = useAuth();
  const [showUserMenu, setShowUserMenu] = useState(false);

  // Extract first letters for avatar circle
  const initials = user?.fullName
    ? user.fullName
        .split(' ')
        .map((p) => p[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'ҰА';

  // Format today's date (e.g. 25 қыркүйек 2026)
  const todayDateString = (() => {
    const now = new Date();
    if (language === 'kk') {
      const months = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];
      return `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
    }
    return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(now);
  })();

  const teacherName = user?.fullName
    ? user.fullName.split(' ')[0]
    : 'Асан';

  return (
    <header className="app-main-header">
      {/* ================= DESKTOP HEADER VIEW ================= */}
      <div className="header-desktop-view">
        {onBack ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <button
              onClick={onBack}
              className="btn btn-secondary"
              style={{
                minHeight: '38px',
                padding: '6px 14px',
                fontSize: '14px',
                gap: '6px',
                borderRadius: '8px',
              }}
            >
              <IconArrowLeft size={16} />
              <span>Артқа</span>
            </button>
            <div>
              <h1 style={{ fontSize: '20px', fontWeight: 700, margin: 0, color: 'var(--color-text-primary, #111827)' }}>
                {title}
              </h1>
              {subtitle && (
                <div style={{ fontSize: '13px', color: 'var(--color-text-muted, #6B7280)' }}>
                  {subtitle}
                </div>
              )}
            </div>
          </div>
        ) : showGreeting ? (
          <div>
            <h1
              style={{
                fontSize: '24px',
                fontWeight: 700,
                color: 'var(--color-text-primary, #111827)',
                margin: 0,
                lineHeight: 1.2,
                letterSpacing: '-0.01em',
              }}
            >
              Ассалаумағалейкум, Ұстаз!
            </h1>
            <p
              style={{
                fontSize: '13.5px',
                color: 'var(--color-text-secondary, #6B7280)',
                marginTop: '4px',
                marginBottom: 0,
              }}
            >
              Бүгінгі жұмыстарға сәттілік тілейміз.
            </p>
          </div>
        ) : (
          <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--color-text-primary, #111827)' }}>
            {title || 'ILM'}
          </div>
        )}

        {/* Right side items */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          {rightAction}

          {/* Date Widget */}
          <div
            style={{
              backgroundColor: '#FFFFFF',
              border: '1px solid var(--color-border, #E5E7EB)',
              borderRadius: '10px',
              padding: '6px 14px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
            }}
          >
            <div>
              <div style={{ fontSize: '10.5px', fontWeight: 600, color: 'var(--color-text-muted, #6B7280)', textTransform: 'uppercase' }}>
                Бүгін
              </div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-text-primary, #111827)' }}>
                {todayDateString}
              </div>
            </div>
            <span style={{ color: 'var(--color-text-muted, #6B7280)', display: 'flex', alignItems: 'center' }}>
              <IconCalendar size={18} />
            </span>
          </div>

          {/* Notification Bell */}
          <button
            type="button"
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '50%',
              backgroundColor: '#FFFFFF',
              border: '1px solid var(--color-border, #E5E7EB)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: 'var(--color-text-secondary, #4B5563)',
              position: 'relative',
              boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
            }}
            aria-label="Хабарламалар"
          >
            <IconBell size={18} />
            <span
              style={{
                position: 'absolute',
                top: '9px',
                right: '9px',
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                backgroundColor: 'var(--color-primary, #134E3F)',
              }}
            />
          </button>

          {/* User Profile Pill */}
          <div style={{ position: 'relative' }}>
            <div
              onClick={() => setShowUserMenu(!showUserMenu)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '9px',
                cursor: 'pointer',
                padding: '4px 8px 4px 4px',
                borderRadius: '24px',
                backgroundColor: '#FFFFFF',
                border: '1px solid var(--color-border, #E5E7EB)',
                boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                userSelect: 'none',
              }}
            >
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  backgroundColor: '#4B5563',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {initials}
              </div>
              <span style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--color-text-primary, #111827)' }}>
                Ұстаз {teacherName}
              </span>
              <span style={{ fontSize: '11px', color: '#9CA3AF', marginLeft: '2px' }}>
                ▾
              </span>
            </div>

            {/* Dropdown Menu */}
            {showUserMenu && (
              <div
                style={{
                  position: 'absolute',
                  right: 0,
                  top: '110%',
                  backgroundColor: '#FFFFFF',
                  borderRadius: '10px',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                  border: '1px solid var(--color-border, #E5E7EB)',
                  padding: '6px',
                  minWidth: '160px',
                  zIndex: 100,
                }}
              >
                <div style={{ padding: '8px 12px', borderBottom: '1px solid #F3F4F6' }}>
                  <div style={{ fontSize: '13px', fontWeight: 600 }}>{user?.fullName}</div>
                  <div style={{ fontSize: '11.5px', color: '#6B7280' }}>{user?.email}</div>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    textAlign: 'left',
                    background: 'none',
                    border: 'none',
                    color: '#DC2626',
                    fontSize: '13px',
                    fontWeight: 500,
                    cursor: 'pointer',
                    borderRadius: '6px',
                    marginTop: '4px',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#FEF2F2')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  Шығу
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ================= MOBILE HEADER VIEW ================= */}
      <div className="header-mobile-view">
        {/* Left: Back button OR Hamburger menu */}
        {onBack ? (
          <button
            onClick={onBack}
            className="btn btn-secondary"
            style={{
              width: '38px',
              height: '38px',
              padding: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '8px',
            }}
            aria-label="Артқа"
          >
            <IconArrowLeft size={18} />
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenMenu}
            style={{
              width: '40px',
              height: '40px',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--color-text-primary, #111827)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 0,
            }}
            aria-label="Мәзір"
          >
            <IconMenu size={22} />
          </button>
        )}

        {/* Center: Brand Logo */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {onBack && title ? (
            <span style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-text-primary, #111827)' }}>
              {title}
            </span>
          ) : (
            <Logo size="small" showSubtitle={false} />
          )}
        </div>

        {/* Right: Notifications & Avatar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {rightAction ? (
            rightAction
          ) : (
            <>
              <button
                type="button"
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  backgroundColor: 'transparent',
                  border: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--color-text-secondary, #4B5563)',
                  cursor: 'pointer',
                }}
                aria-label="Хабарламалар"
              >
                <IconBell size={18} />
              </button>

              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  backgroundColor: '#4B5563',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {initials}
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
