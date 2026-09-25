import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { IconIlmDome } from './Icons';

interface LogoProps {
  size?: 'small' | 'medium' | 'large' | 'sidebar';
  showSubtitle?: boolean;
  inverted?: boolean;
  color?: string;
  style?: React.CSSProperties;
}

export const Logo: React.FC<LogoProps> = ({
  size = 'medium',
  showSubtitle = true,
  inverted = false,
  color,
  style,
}) => {
  const { t } = useLanguage();

  const primaryColor = color || (inverted ? '#FFFFFF' : 'var(--color-primary, #134E3F)');
  const subtitleColor = inverted ? 'rgba(255, 255, 255, 0.75)' : 'var(--color-text-secondary, #6B7280)';

  const domeSizes = {
    small: 26,
    medium: 38,
    large: 54,
    sidebar: 42,
  };

  const titleSizes = {
    small: '17px',
    medium: '22px',
    large: '28px',
    sidebar: '22px',
  };

  const domeSize = domeSizes[size];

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
      <IconIlmDome size={domeSize} color={primaryColor} />
      <h1
        className="brand-title"
        style={{
          fontFamily: 'var(--font-serif)',
          fontSize: titleSizes[size],
          margin: `${size === 'small' ? '2px' : '4px'} 0 0 0`,
          color: primaryColor,
          letterSpacing: '0.14em',
          fontWeight: 700,
          lineHeight: 1.15,
        }}
      >
        ILM
      </h1>
      {showSubtitle && (
        <p
          style={{
            fontSize: size === 'large' ? '13px' : '11.5px',
            color: subtitleColor,
            fontWeight: 500,
            marginTop: '4px',
            marginBottom: 0,
            letterSpacing: '0.02em',
          }}
        >
          {t.appSubtitle || 'Медресе білім басқару жүйесі'}
        </p>
      )}
    </div>
  );
};
