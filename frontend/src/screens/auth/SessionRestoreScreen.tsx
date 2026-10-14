import { Logo } from '../../components/common/Logo';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { useLanguage } from '../../context/useLanguage';

interface SessionRestoreScreenProps {
  message: string;
  isPending: boolean;
  onRetry: () => void;
  onLogin: () => void;
}

export function SessionRestoreScreen({ message, isPending, onRetry, onLogin }: SessionRestoreScreenProps) {
  const { language } = useLanguage();
  const kk = language === 'kk';

  return (
    <div style={{ minHeight: '100vh', padding: '28px 24px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      <Logo size="large" showSubtitle />
      <h1 style={{ fontSize: '20px', textAlign: 'center', margin: '24px 0 8px' }}>
        {kk ? 'Қосылуды тексеру' : 'Проверка подключения'}
      </h1>
      {isPending ? (
        <p role="status" style={{ color: 'var(--color-text-secondary)', textAlign: 'center', lineHeight: 1.5 }}>
          {kk
            ? 'Серверге қосылу ұзаққа созылды. Жауап келгенде автоматты түрде ашылады.'
            : 'Подключение к серверу занимает больше времени. Приложение откроется автоматически, когда придёт ответ.'}
        </p>
      ) : <ErrorBanner message={message} />}
      <button type="button" className="btn btn-primary" onClick={onRetry} style={{ marginTop: '12px' }}>
        {kk ? 'Қайта тексеру' : 'Проверить снова'}
      </button>
      <button type="button" className="btn btn-secondary" onClick={onLogin} style={{ marginTop: '10px' }}>
        {kk ? 'Кіру бетіне өту' : 'Перейти ко входу'}
      </button>
    </div>
  );
}
