import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Logo } from '../../components/common/Logo';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { IconPaperPlane, IconUser } from '../../components/common/Icons';

interface LoginScreenProps {
  onSwitchToRegister: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onSwitchToRegister }) => {
  const { login, error, clearError } = useAuth();
  const { t } = useLanguage();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;

    setIsSubmitting(true);
    try {
      await login({ email: email.trim(), password });
    } catch {
      // Handled in context
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
        padding: '28px 24px',
        backgroundColor: 'var(--color-bg)',
        justifyContent: 'space-between',
      }}
    >
      {/* Main Content Area */}
      <div style={{ margin: 'auto 0', width: '100%' }}>
        {/* Brand Logo & Title */}
        <Logo size="large" showSubtitle={true} />

        {/* Motto */}
        <div style={{ textAlign: 'center', marginTop: '14px', marginBottom: '24px' }}>
          <p
            style={{
              fontSize: '13.5px',
              fontStyle: 'italic',
              color: 'var(--color-text-secondary)',
            }}
          >
            {t.motto}
          </p>
        </div>

        {error && <ErrorBanner message={error} onDismiss={clearError} />}

        {/* Form */}
        <form onSubmit={handleSubmit} style={{ marginTop: '16px' }}>
          <div className="form-group">
            <label className="form-label">{t.emailOrUsername}</label>
            <input
              type="text"
              className="form-input"
              placeholder="Email немесе username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="username"
            />
          </div>

          <div className="form-group">
            <label className="form-label">{t.password}</label>
            <div style={{ position: 'relative' }}><input
              type={showPassword ? 'text' : 'password'}
              className="form-input"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              style={{ paddingRight: '48px' }}
            /><button type="button" aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
              aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}
              style={{ position: 'absolute', right: 8, top: 0, bottom: 0, border: 0, background: 'transparent', cursor: 'pointer' }}>👁</button></div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '20px' }}>
            <button
              type="submit"
              disabled={isSubmitting || !email.trim() || !password}
              className="btn btn-primary"
              style={{ width: '100%', fontSize: '15px' }}
            >
              <IconPaperPlane size={16} />
              <span>{isSubmitting ? t.loading : t.login}</span>
            </button>

            <button
              type="button"
              onClick={onSwitchToRegister}
              className="btn btn-secondary"
              style={{ width: '100%', fontSize: '15px' }}
            >
              <span>{t.register}</span>
            </button>
          </div>
        </form>

        {/* Institutional notice card matching design */}
        <div
          style={{
            marginTop: '24px',
            padding: '12px 14px',
            backgroundColor: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '12px',
          }}
        >
          <div
            style={{
              padding: '6px',
              borderRadius: '50%',
              backgroundColor: 'var(--color-surface-subtle)',
              color: 'var(--color-text-secondary)',
              display: 'flex',
            }}
          >
            <IconUser size={16} />
          </div>
          <p
            style={{
              fontSize: '12.5px',
              color: 'var(--color-text-secondary)',
              lineHeight: 1.45,
              margin: 0,
            }}
          >
            {t.studentNotice}
          </p>
        </div>
      </div>

      {/* Footer text */}
      <div style={{ textAlign: 'center', marginTop: '20px' }}>
        <p
          style={{
            fontSize: '11.5px',
            color: 'var(--color-text-muted)',
            fontStyle: 'italic',
            letterSpacing: '0.02em',
          }}
        >
          {t.footerText}
        </p>
      </div>
    </div>
  );
};
