import React, { Suspense } from 'react';
import { useLanguage } from '../../context/useLanguage';
import { LoadingSpinner } from './LoadingSpinner';

class ScreenErrorBoundary extends React.Component<{
  children: React.ReactNode;
  fallback: React.ReactNode;
}, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export const ScreenBoundary: React.FC<{
  children: React.ReactNode;
  resetKey: string;
  fullScreen?: boolean;
}> = ({ children, resetKey, fullScreen }) => {
  const { t, language } = useLanguage();
  return <ScreenErrorBoundary key={resetKey} fallback={
    <div className="screen-body" role="alert">
      <p style={{ marginBottom: '12px' }}>{t.errorGeneric}</p>
      <button className="btn btn-secondary" onClick={() => window.location.reload()}>
        {language === 'ru' ? 'Перезагрузить' : 'Қайта жүктеу'}
      </button>
    </div>
  }>
    <Suspense fallback={<LoadingSpinner fullScreen={fullScreen} />}>{children}</Suspense>
  </ScreenErrorBoundary>;
};
