import React from 'react';
import type { LessonStatus } from '../../types/api';
import { useLanguage } from '../../context/LanguageContext';
import { IconCheck, IconDash, IconCross } from './Icons';

interface StatusBadgeProps {
  status: LessonStatus;
  size?: 'small' | 'medium';
  showText?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  size = 'medium',
  showText = true,
}) => {
  const { t } = useLanguage();

  const configs: Record<
    LessonStatus,
    {
      label: string;
      bg: string;
      color: string;
      border: string;
      icon: React.ReactNode;
    }
  > = {
    COMPLETED: {
      label: t.completed,
      bg: 'var(--color-status-completed-bg)',
      color: 'var(--color-status-completed)',
      border: 'var(--color-status-completed-border)',
      icon: <IconCheck size={size === 'small' ? 12 : 14} color="var(--color-status-completed)" />,
    },
    PARTIAL: {
      label: t.partial,
      bg: 'var(--color-status-partial-bg)',
      color: 'var(--color-status-partial)',
      border: 'var(--color-status-partial-border)',
      icon: <IconDash size={size === 'small' ? 12 : 14} color="var(--color-status-partial)" />,
    },
    NOT_COMPLETED: {
      label: t.notCompleted,
      bg: 'var(--color-status-not-completed-bg)',
      color: 'var(--color-status-not-completed)',
      border: 'var(--color-status-not-completed-border)',
      icon: <IconDash size={size === 'small' ? 12 : 14} color="var(--color-status-not-completed)" />,
    },
    ABSENT: {
      label: t.absent,
      bg: 'var(--color-status-absent-bg)',
      color: 'var(--color-status-absent)',
      border: 'var(--color-status-absent-border)',
      icon: <IconCross size={size === 'small' ? 12 : 14} color="var(--color-status-absent)" />,
    },
  };

  const config = configs[status] || configs.NOT_COMPLETED;

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        padding: size === 'small' ? '2px 6px' : '4px 8px',
        backgroundColor: config.bg,
        color: config.color,
        border: `1px solid ${config.border}`,
        borderRadius: 'var(--radius-sm)',
        fontSize: size === 'small' ? '11px' : '12.5px',
        fontWeight: 600,
        whiteSpace: 'nowrap',
      }}
      title={config.label}
    >
      {config.icon}
      {showText && <span>{config.label}</span>}
    </span>
  );
};
