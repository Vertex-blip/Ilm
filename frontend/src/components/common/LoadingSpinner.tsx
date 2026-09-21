import React from 'react';

interface LoadingSpinnerProps {
  message?: string;
  fullScreen?: boolean;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  message = 'Жүктелуде...',
  fullScreen = false,
}) => {
  if (fullScreen) {
    return (
      <div
        style={{
          minHeight: '70vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          textAlign: 'center',
        }}
      >
        <img
          src="/ilm-logo.png"
          alt="ILM — Медресе білім басқару жүйесі"
          width={170}
          height={170}
          style={{
            maxWidth: '75vw',
            height: 'auto',
            width: '170px',
            objectFit: 'contain',
            userSelect: 'none',
            marginBottom: '20px',
          }}
          loading="eager"
        />

        <div
          style={{
            width: '32px',
            height: '32px',
            borderRadius: '50%',
            border: '2.5px solid var(--color-border)',
            borderTopColor: 'var(--color-primary)',
            animation: 'ilm-spin 0.8s linear infinite',
            marginBottom: '14px',
          }}
        />

        {message && (
          <p
            style={{
              fontSize: '13.5px',
              color: 'var(--color-text-secondary)',
              margin: 0,
              fontWeight: 500,
              letterSpacing: '0.01em',
            }}
          >
            {message}
          </p>
        )}

        <style>{`
          @keyframes ilm-spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '28px 16px',
        gap: '10px',
      }}
    >
      <div
        style={{
          width: '30px',
          height: '30px',
          borderRadius: '50%',
          border: '2.5px solid var(--color-border)',
          borderTopColor: 'var(--color-primary)',
          animation: 'ilm-spin 0.8s linear infinite',
        }}
      />
      {message && (
        <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', margin: 0 }}>
          {message}
        </p>
      )}
      <style>{`
        @keyframes ilm-spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};
