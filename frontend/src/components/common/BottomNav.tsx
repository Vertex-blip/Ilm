import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { IconHome, IconUsers, IconChart, IconUser, IconBook } from './Icons';

export type ActiveTab = 'home' | 'students' | 'stats' | 'profile' | 'lessons' | 'quran';

interface BottomNavProps {
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onChangeTab }) => {
  const { t } = useLanguage();
  const { user } = useAuth();

  const isTeacher = user?.role === 'TEACHER' || user?.role === 'ADMIN';

  const teacherItems: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: t.home, icon: <IconHome size={22} /> },
    { id: 'students', label: t.students, icon: <IconUsers size={22} /> },
    { id: 'stats', label: t.stats, icon: <IconChart size={22} /> },
    { id: 'profile', label: t.profile, icon: <IconUser size={22} /> },
  ];

  const studentItems: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: t.home, icon: <IconHome size={22} /> },
    { id: 'lessons', label: t.lessons, icon: <IconBook size={22} /> },
    { id: 'quran', label: t.quran, icon: <IconChart size={22} /> },
    { id: 'profile', label: t.profile, icon: <IconUser size={22} /> },
  ];

  const items = isTeacher ? teacherItems : studentItems;

  return (
    <nav
      className="safe-bottom"
      style={{
        position: 'sticky',
        bottom: 0,
        backgroundColor: 'var(--color-surface)',
        borderTop: '1px solid var(--color-border)',
        display: 'flex',
        justifyContent: 'space-around',
        alignItems: 'center',
        paddingTop: '8px',
        paddingBottom: 'max(10px, var(--tg-safe-bottom))',
        paddingLeft: 'var(--tg-safe-left)',
        paddingRight: 'var(--tg-safe-right)',
        zIndex: 40,
        boxShadow: '0 -2px 8px rgba(0, 0, 0, 0.03)',
      }}
    >
      {items.map((item) => {
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            onClick={() => onChangeTab(item.id)}
            style={{
              background: 'transparent',
              border: 'none',
              outline: 'none',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '4px',
              padding: '6px 12px',
              minWidth: '64px',
              color: isActive ? 'var(--color-primary)' : 'var(--color-text-muted)',
              transition: 'color var(--transition-fast)',
            }}
            aria-label={item.label}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transform: isActive ? 'scale(1.06)' : 'scale(1)',
                transition: 'transform var(--transition-fast)',
              }}
            >
              {item.icon}
            </div>
            <span
              style={{
                fontSize: '11.5px',
                fontWeight: isActive ? 600 : 500,
                letterSpacing: '-0.01em',
              }}
            >
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
};
