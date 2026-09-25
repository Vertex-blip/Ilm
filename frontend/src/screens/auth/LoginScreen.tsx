import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Logo } from '../../components/common/Logo';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import {
  IconUser,
  IconLock,
  IconEye,
  IconEyeOff,
  IconArrowRight,
  IconShieldCheck,
} from '../../components/common/Icons';

interface LoginScreenProps {
  onSwitchToRegister: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onSwitchToRegister }) => {
  const { login, error, clearError } = useAuth();
  const { t } = useLanguage();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [forgotPasswordMsg, setForgotPasswordMsg] = useState(false);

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
    <div className="login-page-root">
      {/* Mobile-only Top Banner Image */}
      <div className="login-mobile-banner" />

      {/* Login Card Wrapper */}
      <div className="login-card-container">
        <div className="login-card">
          {/* Brand Logo & Subtitle */}
          <Logo size="large" showSubtitle={true} />

          {/* Title & Prompt */}
          <div style={{ textAlign: 'center', marginTop: '20px', marginBottom: '20px' }}>
            <h2
              style={{
                fontSize: '22px',
                fontWeight: 700,
                color: 'var(--color-text-primary, #111827)',
                margin: 0,
                letterSpacing: '-0.01em',
              }}
            >
              {t.login || 'Жүйеге кіру'}
            </h2>
            <p
              style={{
                fontSize: '13px',
                color: 'var(--color-text-secondary, #6B7280)',
                marginTop: '6px',
                marginBottom: 0,
              }}
            >
              Есебіңізге кіру үшін логин мен құпиясөзді енгізіңіз
            </p>
          </div>

          {error && <ErrorBanner message={error} onDismiss={clearError} />}

          {/* Form */}
          <form onSubmit={handleSubmit} style={{ width: '100%' }}>
            {/* Login field */}
            <div style={{ marginBottom: '14px' }}>
              <label
                style={{
                  display: 'block',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: 'var(--color-text-primary, #374151)',
                  marginBottom: '6px',
                }}
              >
                Логин
              </label>
              <div style={{ position: 'relative' }}>
                <span
                  style={{
                    position: 'absolute',
                    left: '14px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--color-text-muted, #9CA3AF)',
                    display: 'flex',
                    alignItems: 'center',
                    pointerEvents: 'none',
                  }}
                >
                  <IconUser size={18} />
                </span>
                <input
                  type="text"
                  placeholder="Логиніңізді енгізіңіз"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="username"
                  style={{
                    width: '100%',
                    height: '46px',
                    padding: '10px 14px 10px 42px',
                    borderRadius: '10px',
                    border: '1px solid var(--color-border, #E5E7EB)',
                    backgroundColor: 'var(--color-surface, #FFFFFF)',
                    fontSize: '14px',
                    color: 'var(--color-text-primary, #111827)',
                    outline: 'none',
                    transition: 'border-color 0.2s',
                  }}
                />
              </div>
            </div>

            {/* Password field */}
            <div style={{ marginBottom: '14px' }}>
              <label
                style={{
                  display: 'block',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: 'var(--color-text-primary, #374151)',
                  marginBottom: '6px',
                }}
              >
                Құпиясөз
              </label>
              <div style={{ position: 'relative' }}>
                <span
                  style={{
                    position: 'absolute',
                    left: '14px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--color-text-muted, #9CA3AF)',
                    display: 'flex',
                    alignItems: 'center',
                    pointerEvents: 'none',
                  }}
                >
                  <IconLock size={18} />
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Құпиясөзіңізді енгізіңіз"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  style={{
                    width: '100%',
                    height: '46px',
                    padding: '10px 44px 10px 42px',
                    borderRadius: '10px',
                    border: '1px solid var(--color-border, #E5E7EB)',
                    backgroundColor: 'var(--color-surface, #FFFFFF)',
                    fontSize: '14px',
                    color: 'var(--color-text-primary, #111827)',
                    outline: 'none',
                    transition: 'border-color 0.2s',
                  }}
                />
                <button
                  type="button"
                  aria-label={showPassword ? t.hidePassword : t.showPassword}
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--color-text-muted, #9CA3AF)',
                    display: 'flex',
                    alignItems: 'center',
                    padding: '4px',
                  }}
                >
                  {showPassword ? <IconEyeOff size={18} /> : <IconEye size={18} />}
                </button>
              </div>
            </div>

            {/* Remember me Checkbox */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginBottom: '18px',
              }}
            >
              <input
                type="checkbox"
                id="rememberMe"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                style={{
                  width: '17px',
                  height: '17px',
                  accentColor: 'var(--color-primary, #134E3F)',
                  cursor: 'pointer',
                  borderRadius: '4px',
                }}
              />
              <label
                htmlFor="rememberMe"
                style={{
                  fontSize: '13.5px',
                  color: 'var(--color-text-secondary, #4B5563)',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                Мені есте сақтау
              </label>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting || !email.trim() || !password}
              className="btn"
              style={{
                width: '100%',
                height: '48px',
                backgroundColor: 'var(--color-primary, #134E3F)',
                color: '#FFFFFF',
                borderRadius: '10px',
                fontSize: '15px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                border: 'none',
                cursor: isSubmitting ? 'not-allowed' : 'pointer',
                transition: 'background-color 0.2s, opacity 0.2s',
                opacity: isSubmitting || !email.trim() || !password ? 0.8 : 1,
              }}
            >
              <span>{isSubmitting ? t.loading : 'Кіру'}</span>
              <IconArrowRight size={18} color="#FFFFFF" />
            </button>

            {/* Forgot password */}
            <div style={{ textAlign: 'center', marginTop: '14px' }}>
              <button
                type="button"
                onClick={() => setForgotPasswordMsg(!forgotPasswordMsg)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--color-text-secondary, #6B7280)',
                  fontSize: '13px',
                  cursor: 'pointer',
                  padding: '4px',
                }}
              >
                Құпиясөзді ұмыттыңыз ба?
              </button>
              {forgotPasswordMsg && (
                <div
                  style={{
                    fontSize: '12px',
                    color: 'var(--color-primary)',
                    marginTop: '6px',
                    lineHeight: 1.4,
                  }}
                >
                  Құпиясөзді қалпына келтіру үшін медресе әкімшісіне немесе ұстазыңызға хабарласыңыз.
                </div>
              )}
            </div>

            {/* Register switch link */}
            <div style={{ textAlign: 'center', marginTop: '8px' }}>
              <button
                type="button"
                onClick={onSwitchToRegister}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--color-primary)',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: '4px',
                }}
              >
                {t.register || 'Тіркелу'}
              </button>
            </div>
          </form>

          {/* Footer Security Badge */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              marginTop: '22px',
              fontSize: '12px',
              color: 'var(--color-text-muted, #9CA3AF)',
            }}
          >
            <IconShieldCheck size={16} color="var(--color-text-muted, #9CA3AF)" />
            <span>Қауіпсіз кіру • Деректер қорғалған</span>
          </div>
        </div>
      </div>
    </div>
  );
};
