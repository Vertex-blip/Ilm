import React, { useEffect, useState } from 'react';
import { authApi } from '../../api/auth';
import { ApiError } from '../../api/client';
import { useLanguage } from '../../context/useLanguage';
import { Logo } from '../../components/common/Logo';

type Phase = 'start' | 'email-sent' | 'sms-code' | 'email-reset' | 'done';
const resetTokenFromHash = () => window.location.hash.match(/^#reset=([A-Za-z0-9_-]{43})$/)?.[1] ?? '';

export const RecoveryScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { language } = useLanguage();
  const ru = language === 'ru';
  const [phase, setPhase] = useState<Phase>(() => resetTokenFromHash() ? 'email-reset' : 'start');
  const [channel, setChannel] = useState<'EMAIL' | 'SMS'>('EMAIL');
  const [identifier, setIdentifier] = useState('');
  const [token, setToken] = useState(resetTokenFromHash);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (token) window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }, [token]);

  const message = (err: unknown) => {
    if (err instanceof ApiError && err.status === 503) {
      return ru ? 'Восстановление пока недоступно. Обратитесь к администратору.'
        : 'Қалпына келтіру әзірге қолжетімсіз. Әкімшіге хабарласыңыз.';
    }
    if (err instanceof ApiError && err.status === 429) {
      return ru ? 'Слишком много попыток. Повторите позже.' : 'Тым көп әрекет. Кейінірек қайталаңыз.';
    }
    if (err instanceof ApiError && err.code === 'RECOVERY_INVALID') {
      return ru ? 'Код или ссылка недействительны. Запросите новые.' : 'Код немесе сілтеме жарамсыз. Жаңасын сұраңыз.';
    }
    return ru ? 'Не удалось выполнить запрос. Попробуйте ещё раз.' : 'Сұрау орындалмады. Қайта көріңіз.';
  };

  const start = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      await authApi.startRecovery(identifier.trim(), channel);
      setPhase(channel === 'EMAIL' ? 'email-sent' : 'sms-code');
    } catch (err) { setError(message(err)); }
    finally { setBusy(false); }
  };

  const complete = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password !== confirm) {
      setError(ru ? 'Пароли не совпадают.' : 'Құпия сөздер сәйкес емес.');
      return;
    }
    setBusy(true); setError('');
    try {
      if (phase === 'email-reset') await authApi.completeEmailRecovery(token, password);
      else await authApi.completeSmsRecovery(identifier.trim(), code.trim(), password);
      setToken(''); setCode(''); setPassword(''); setConfirm('');
      setPhase('done');
    } catch (err) { setError(message(err)); }
    finally { setBusy(false); }
  };

  return <div style={{ minHeight: '100vh', padding: '28px 24px', background: 'var(--color-bg)' }}>
    <div style={{ margin: '48px auto 0', maxWidth: 420 }}>
      <Logo size="large" showSubtitle={false} />
      <h1 style={{ fontSize: 24, marginTop: 28 }}>
        {ru ? 'Восстановление пароля' : 'Құпия сөзді қалпына келтіру'}
      </h1>
      {error && <p role="alert" style={{ color: 'var(--color-danger)', marginTop: 12 }}>{error}</p>}
      {phase === 'start' && <form onSubmit={start}>
        <p>{ru ? 'Выберите способ получения кода или ссылки.' : 'Кодты немесе сілтемені алу әдісін таңдаңыз.'}</p>
        <div style={{ display: 'flex', gap: 8, margin: '18px 0' }}>
          <button type="button" className={channel === 'EMAIL' ? 'btn btn-primary' : 'btn btn-secondary'}
            onClick={() => setChannel('EMAIL')}>E-mail</button>
          <button type="button" className={channel === 'SMS' ? 'btn btn-primary' : 'btn btn-secondary'}
            onClick={() => setChannel('SMS')}>SMS</button>
        </div>
        <label className="form-label" htmlFor="recovery-identifier">
          {ru ? 'Логин, e-mail или номер телефона' : 'Логин, e-mail немесе телефон нөмірі'}
        </label>
        <input id="recovery-identifier" className="form-input" value={identifier}
          onChange={event => setIdentifier(event.target.value)} autoComplete="username" required maxLength={255} />
        <button className="btn btn-primary" type="submit" disabled={busy} style={{ marginTop: 18, width: '100%' }}>
          {busy ? (ru ? 'Отправка...' : 'Жіберілуде...') : (ru ? 'Продолжить' : 'Жалғастыру')}
        </button>
      </form>}
      {phase === 'email-sent' && <p role="status" style={{ marginTop: 20 }}>
        {ru ? 'Если для аккаунта указан e-mail, мы отправили ссылку. Проверьте почту и папку «Спам».'
          : 'Аккаунтқа e-mail тіркелсе, сілтеме жіберілді. Пошта мен «Спам» қалтасын тексеріңіз.'}
      </p>}
      {(phase === 'sms-code' || phase === 'email-reset') && <form onSubmit={complete} style={{ marginTop: 20 }}>
        {phase === 'sms-code' && <>
          <p>{ru ? 'Если номер привязан к аккаунту, введите полученный SMS-код.'
            : 'Нөмір аккаунтқа тіркелсе, SMS кодты енгізіңіз.'}</p>
          <label className="form-label" htmlFor="recovery-code">SMS код</label>
          <input id="recovery-code" className="form-input" inputMode="numeric" autoComplete="one-time-code"
            value={code} onChange={event => setCode(event.target.value)} required pattern="[0-9]{4,10}" />
        </>}
        <label className="form-label" htmlFor="recovery-password">
          {ru ? 'Новый пароль (от 12 символов)' : 'Жаңа құпия сөз (кемінде 12 таңба)'}
        </label>
        <input id="recovery-password" className="form-input" type="password" autoComplete="new-password"
          value={password} onChange={event => setPassword(event.target.value)} required minLength={12} maxLength={128} />
        <label className="form-label" htmlFor="recovery-confirm">
          {ru ? 'Повторите новый пароль' : 'Жаңа құпия сөзді қайталаңыз'}
        </label>
        <input id="recovery-confirm" className="form-input" type="password" autoComplete="new-password"
          value={confirm} onChange={event => setConfirm(event.target.value)} required minLength={12} maxLength={128} />
        <button className="btn btn-primary" type="submit" disabled={busy} style={{ marginTop: 18, width: '100%' }}>
          {busy ? (ru ? 'Сохранение...' : 'Сақталуда...') : (ru ? 'Сменить пароль' : 'Құпия сөзді өзгерту')}
        </button>
      </form>}
      {phase === 'done' && <p role="status" style={{ marginTop: 20 }}>
        {ru ? 'Пароль изменён. Все прежние сеансы завершены. Войдите с новым паролем.'
          : 'Құпия сөз өзгерді. Бұрынғы сессиялар аяқталды. Жаңа құпия сөзбен кіріңіз.'}
      </p>}
      <button type="button" className="btn btn-secondary" onClick={onBack}
        style={{ marginTop: 20, width: '100%' }}>{ru ? 'Назад ко входу' : 'Кіруге қайту'}</button>
    </div>
  </div>;
};
