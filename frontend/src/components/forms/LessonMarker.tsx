import React from 'react';
import type { LessonStatus } from '../../types/api';
import { IconCheck, IconDash, IconCross } from '../common/Icons';
import { triggerHaptic } from '../../telegram/webapp';

interface LessonMarkerProps {
  currentStatus?: LessonStatus | null;
  onSelectStatus: (status: LessonStatus) => void;
  disabled?: boolean;
}

export const LessonMarker: React.FC<LessonMarkerProps> = ({
  currentStatus,
  onSelectStatus,
  disabled = false,
}) => {
  const options: {
    status: LessonStatus;
    label: string;
    icon: React.ReactNode;
    activeBg: string;
    activeBorder: string;
    activeColor: string;
    inactiveBg: string;
    inactiveColor: string;
  }[] = [
    {
      status: 'COMPLETED',
      label: 'Толық орындады / Қатысты',
      icon: <IconCheck size={16} />,
      activeBg: 'var(--color-status-completed)',
      activeBorder: 'var(--color-status-completed)',
      activeColor: '#FFFFFF',
      inactiveBg: 'var(--color-status-completed-bg)',
      inactiveColor: 'var(--color-status-completed)',
    },
    {
      status: 'PARTIAL',
      label: 'Жартылай орындады',
      icon: <IconDash size={16} />,
      activeBg: 'var(--color-status-partial)',
      activeBorder: 'var(--color-status-partial)',
      activeColor: '#FFFFFF',
      inactiveBg: 'var(--color-status-partial-bg)',
      inactiveColor: 'var(--color-status-partial)',
    },
    {
      status: 'NOT_COMPLETED',
      label: 'Орындамады',
      icon: <IconDash size={16} />,
      activeBg: 'var(--color-status-not-completed)',
      activeBorder: 'var(--color-status-not-completed)',
      activeColor: '#FFFFFF',
      inactiveBg: 'var(--color-status-not-completed-bg)',
      inactiveColor: 'var(--color-status-not-completed)',
    },
    {
      status: 'ABSENT',
      label: 'Себепсіз/Себеппен келмеді',
      icon: <IconCross size={16} />,
      activeBg: 'var(--color-status-absent)',
      activeBorder: 'var(--color-status-absent)',
      activeColor: '#FFFFFF',
      inactiveBg: 'var(--color-status-absent-bg)',
      inactiveColor: 'var(--color-status-absent)',
    },
  ];

  const handleClick = (status: LessonStatus) => {
    if (disabled) return;
    triggerHaptic('impact', 'medium');
    onSelectStatus(status);
  };

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
      }}
      role="radiogroup"
      aria-label="Бүгінгі сабақ нәтижесі"
    >
      {options.map((opt) => {
        const isSelected = currentStatus === opt.status;
        return (
          <button
            key={opt.status}
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-label={opt.label}
            title={opt.label}
            disabled={disabled}
            onClick={(e) => {
              e.stopPropagation();
              handleClick(opt.status);
            }}
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: disabled ? 'not-allowed' : 'pointer',
              border: `1.5px solid ${isSelected ? opt.activeBorder : 'var(--color-border)'}`,
              backgroundColor: isSelected ? opt.activeBg : opt.inactiveBg,
              color: isSelected ? opt.activeColor : opt.inactiveColor,
              transform: isSelected ? 'scale(1.08)' : 'scale(1)',
              transition: 'all var(--transition-fast)',
              padding: 0,
              outline: 'none',
              boxShadow: isSelected ? '0 2px 4px rgba(0,0,0,0.12)' : 'none',
            }}
          >
            {opt.icon}
          </button>
        );
      })}
    </div>
  );
};
