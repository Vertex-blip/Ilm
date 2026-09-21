import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Logo } from '../../components/common/Logo';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { IconArrowLeft, IconUser } from '../../components/common/Icons';

interface RegisterScreenProps {
  onSwitchToLogin: () => void;
}

export const RegisterScreen: React.FC<RegisterScreenProps> = ({ onSwitchToLogin }) => {
  const { register, error, clearError } = useAuth();
  const { t } = useLanguage();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (fullName.trim().length < 2) {
      setValidationError('Толық аты-жөніңізді енгізіңіз (кемінде 2 әріп)');
      return;
    }

    if (!email.includes('@') || !email.includes('.')) {
      setValidationError('Жарамды электронды пошта енгізіңіз (мысалы: student@medrese.kz)');
      return;
    }

    if (password.length < 12) {
      setValidationError('Құпия сөз ұзындығы кемінде 12 таңба болуы шарт');
      return;
    }

    if (password !== confirmPassword) {
      setValidationError('Енгізілген құпия сөздер сәйкес келмейді');
      return;
    }

    setIsSubmitting(true);
    try {
      await register({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
      });
      // AuthProvider user will be set to PENDING status, triggering the PendingScreen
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
        padding: '20px 24px 28px',
        backgroundColor: 'var(--color-bg)',
      }}
    >
      {/* Back button to login */}
      <div style={{ marginBottom: '16px' }}>
        <button
          type="button"
          onClick={onSwitchToLogin}
          className="btn btn-secondary"
          style={{
            minHeight: '36px',
            padding: '6px 12px',
            fontSize: '13.5px',
            gap: '6px',
            borderRadius: 'var(--radius-sm)',
          }}
        >
          <IconArrowLeft size={16} />
          <span>{t.back}</span>
        </button>
      </div>

      <div style={{ margin: 'auto 0', width: '100%' }}>
        <Logo size="medium" showSubtitle={false} />

        <div style={{ textAlign: 'center', marginTop: '10px', marginBottom: '20px' }}>
          <h2 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--color-text-primary)' }}>
            Студентті тіркеу
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
            Медресе оқу процесіне қосылу
          </p>
        </div>

        {(validationError || error) && (
          <ErrorBanner
            message={validationError || error || ''}
            onDismiss={() => {
              setValidationError(null);
              clearError();
            }}
          />
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">{t.fullName}</label>
            <input
              type="text"
              className="form-input"
              placeholder="Мысалы: Нұрсұлтан Нұралыұлы"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">{t.emailOrUsername}</label>
            <input
              type="email"
              className="form-input"
              placeholder="student@medrese.kz"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="username"
            />
            <span className="form-hint">
              Кіру үшін қолданылатын пошта адресіңіз
            </span>
          </div>

          <div className="form-group">
            <label className="form-label">{t.password}</label>
            <input
              type="password"
              className="form-input"
              placeholder="Кемінде 12 таңба"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="new-password"
            />
            <span className="form-hint">
              Қауіпсіздік талабы: кемінде 12 әріп, сан немесе таңба
            </span>
          </div>

          <div className="form-group">
            <label className="form-label">{t.confirmPassword}</label>
            <input
              type="password"
              className="form-input"
              placeholder="Құпия сөзді қайталаңыз"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              autoComplete="new-password"
            />
          </div>

          <div style={{ marginTop: '20px' }}>
            <button
              type="submit"
              disabled={isSubmitting || !fullName.trim() || !email.trim() || !password}
              className="btn btn-primary"
              style={{ width: '100%', fontSize: '15px' }}
            >
              <span>{isSubmitting ? t.loading : t.registerButton}</span>
            </button>
          </div>
        </form>

        {/* Notice */}
        <div
          style={{
            marginTop: '20px',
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
    </div>
  );
};
