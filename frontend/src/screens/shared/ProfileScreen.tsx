import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Header } from '../../components/common/Header';
import { IconGlobe, IconLogout } from '../../components/common/Icons';

export const ProfileScreen: React.FC = () => {
  const { user, logout } = useAuth();
  const { language, setLanguage, t } = useLanguage();

  if (!user) return null;

  const initials = user.fullName
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const roleNames: Record<string, string> = {
    TEACHER: t.roleTeacher,
    STUDENT: t.roleStudent,
    ADMIN: t.roleAdmin,
  };

  return (
    <div style={{ paddingBottom: '40px' }}>
      <Header title={t.profile} />

      <div className="screen-body">
        {/* User Card */}
        <div
          className="card"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
            padding: '20px',
            marginBottom: '20px',
          }}
        >
          <div
            style={{
              width: '60px',
              height: '60px',
              borderRadius: '50%',
              backgroundColor: 'var(--color-primary-light)',
              color: 'var(--color-primary)',
              fontSize: '22px',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '2px solid rgba(19, 78, 63, 0.2)',
            }}
          >
            {initials}
          </div>

          <div>
            <h2 style={{ fontSize: '18px', fontWeight: 700, margin: 0 }}>
              {user.fullName}
            </h2>
            <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
              {user.email}
            </div>
            <div
              style={{
                display: 'inline-block',
                marginTop: '6px',
                padding: '2px 8px',
                backgroundColor: 'var(--color-primary-light)',
                color: 'var(--color-primary)',
                fontSize: '11.5px',
                fontWeight: 600,
                borderRadius: 'var(--radius-sm)',
              }}
            >
              {roleNames[user.role] || user.role}
            </div>
          </div>
        </div>

        {/* Settings / Language */}
        <div className="card" style={{ padding: '16px', marginBottom: '20px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingBottom: '12px',
              borderBottom: '1px solid var(--color-border)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <IconGlobe size={18} color="var(--color-primary)" />
              <span style={{ fontSize: '14.5px', fontWeight: 500 }}>{t.languageLabel}</span>
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                onClick={() => setLanguage('kk')}
                style={{
                  padding: '4px 10px',
                  borderRadius: 'var(--radius-sm)',
                  border: `1px solid ${
                    language === 'kk' ? 'var(--color-primary)' : 'var(--color-border)'
                  }`,
                  backgroundColor:
                    language === 'kk' ? 'var(--color-primary-light)' : 'transparent',
                  color: language === 'kk' ? 'var(--color-primary)' : 'var(--color-text-secondary)',
                  fontWeight: language === 'kk' ? 600 : 400,
                  fontSize: '13px',
                  cursor: 'pointer',
                }}
              >
                Қазақша
              </button>
              <button
                onClick={() => setLanguage('ru')}
                style={{
                  padding: '4px 10px',
                  borderRadius: 'var(--radius-sm)',
                  border: `1px solid ${
                    language === 'ru' ? 'var(--color-primary)' : 'var(--color-border)'
                  }`,
                  backgroundColor:
                    language === 'ru' ? 'var(--color-primary-light)' : 'transparent',
                  color: language === 'ru' ? 'var(--color-primary)' : 'var(--color-text-secondary)',
                  fontWeight: language === 'ru' ? 600 : 400,
                  fontSize: '13px',
                  cursor: 'pointer',
                }}
              >
                Русский
              </button>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingTop: '12px',
            }}
          >
            <span style={{ fontSize: '14px', color: 'var(--color-text-secondary)' }}>
              {t.systemVersion}
            </span>
            <span style={{ fontSize: '13px', color: 'var(--color-text-muted)', fontWeight: 600 }}>
              ILM v1.0 MVP
            </span>
          </div>
        </div>

        {/* Logout Button */}
        <button
          onClick={() => { void logout().catch(() => {}); }}
          className="btn btn-danger"
          style={{ width: '100%', fontSize: '15px' }}
        >
          <IconLogout size={18} />
          <span>{t.logoutButton}</span>
        </button>

        {/* Official Brand Footer */}
        <div
          style={{
            textAlign: 'center',
            marginTop: '32px',
            marginBottom: '12px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <img
            src="/ilm-emblem.png"
            alt="ILM"
            width={38}
            height={38}
            style={{
              width: '38px',
              height: '38px',
              objectFit: 'contain',
              opacity: 0.85,
              marginBottom: '6px',
            }}
          />
          <div
            className="brand-title"
            style={{
              fontSize: '15px',
              color: 'var(--color-primary)',
              letterSpacing: '0.1em',
              fontWeight: 700,
            }}
          >
            ILM • Ілім
          </div>
          <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '3px', marginBottom: 0 }}>
            {t.systemName}
          </p>
          <p style={{ fontSize: '11.5px', color: 'var(--color-text-muted)', marginTop: '6px', fontStyle: 'italic' }}>
            {t.motto}
          </p>
        </div>
      </div>
    </div>
  );
};
