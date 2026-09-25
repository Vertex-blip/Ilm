import React from 'react';
import { useLanguage } from '../../context/LanguageContext';

interface LogoProps {
  size?: 'small' | 'medium' | 'large';
  showSubtitle?: boolean;
  variant?: 'auto' | 'full' | 'emblem';
  style?: React.CSSProperties;
}

export const Logo: React.FC<LogoProps> = ({
  size = 'medium',
  showSubtitle = true,
  variant = 'auto',
  style,
}) => {
  const { t } = useLanguage();

  // If variant is explicitly full, or if showSubtitle is true and variant is auto:
  // Use the official high-resolution ILM brand logo
  const useFullLogo = variant === 'full' || (variant === 'auto' && showSubtitle);

  if (useFullLogo) {
    const widths = {
      small: 120,
      medium: 165,
      large: 210,
    };
    const targetWidth = widths[size];

    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          ...style,
        }}
      >
        <img
          src="/ilm-logo.png"
          alt={`ILM — ${t.appSubtitle}`}
          width={targetWidth}
          height={targetWidth}
          style={{
            maxWidth: '85vw',
            height: 'auto',
            width: `${targetWidth}px`,
            display: 'block',
            objectFit: 'contain',
            userSelect: 'none',
          }}
          loading="eager"
        />
      </div>
    );
  }

  // Emblem + Serif Title (used when showSubtitle is false or variant is emblem)
  const emblemSizes = {
    small: 34,
    medium: 52,
    large: 72,
  };

  const titleSizes = {
    small: '18px',
    medium: '24px',
    large: '30px',
  };

  const emblemSize = emblemSizes[size];

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        ...style,
      }}
    >
      <img
        src="/ilm-emblem.png"
        alt="ILM"
        width={emblemSize}
        height={emblemSize}
        style={{
          width: `${emblemSize}px`,
          height: `${emblemSize}px`,
          display: 'block',
          objectFit: 'contain',
          marginBottom: '6px',
          userSelect: 'none',
        }}
        loading="eager"
      />
      <h1
        className="brand-title"
        style={{
          fontSize: titleSizes[size],
          margin: 0,
          color: 'var(--color-primary)',
          letterSpacing: '0.12em',
          fontWeight: 700,
        }}
      >
        ILM
      </h1>
      {showSubtitle && (
        <p
          style={{
            fontSize: size === 'large' ? '13.5px' : '12px',
            color: 'var(--color-text-secondary)',
            fontWeight: 500,
            marginTop: '4px',
            letterSpacing: '0.02em',
          }}
        >
          {t.appSubtitle}
        </p>
      )}
    </div>
  );
};
