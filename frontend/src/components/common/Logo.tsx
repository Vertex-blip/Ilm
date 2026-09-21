import React from 'react';

interface LogoProps {
  size?: 'small' | 'medium' | 'large';
  showSubtitle?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ size = 'medium', showSubtitle = true }) => {
  const iconSizes = {
    small: { width: 36, height: 36 },
    medium: { width: 56, height: 56 },
    large: { width: 76, height: 76 },
  };

  const titleSizes = {
    small: { fontSize: '20px', letterSpacing: '0.1em' },
    medium: { fontSize: '28px', letterSpacing: '0.12em' },
    large: { fontSize: '38px', letterSpacing: '0.14em' },
  };

  const { width, height } = iconSizes[size];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
      {/* Arch Dome with Open Book Emblem */}
      <svg
        width={width}
        height={height}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ marginBottom: '6px' }}
      >
        {/* Dome / Mihrab arch */}
        <path
          d="M50 14 C40 22 28 36 28 54 L72 54 C72 36 60 22 50 14 Z"
          fill="none"
          stroke="#C29F53"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Inner finial / spike */}
        <path d="M50 18 L50 32" stroke="#C29F53" strokeWidth="3" strokeLinecap="round" />

        {/* Open Rihal / Quran Book */}
        <path
          d="M50 60 L24 68 L24 82 L50 74 L76 82 L76 68 Z"
          fill="#134E3F"
          stroke="#C29F53"
          strokeWidth="1.5"
        />
        <path
          d="M50 60 L50 74"
          stroke="#C29F53"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>

      {/* Brand Name: ILM */}
      <h1
        className="brand-title"
        style={{
          ...titleSizes[size],
          margin: 0,
          color: 'var(--color-primary)',
          fontWeight: 700,
        }}
      >
        ILM
      </h1>

      {showSubtitle && (
        <p
          style={{
            fontSize: size === 'large' ? '14px' : '12.5px',
            color: 'var(--color-text-secondary)',
            fontWeight: 500,
            marginTop: '4px',
            letterSpacing: '0.02em',
          }}
        >
          Медресе білім басқару жүйесі
        </p>
      )}
    </div>
  );
};
