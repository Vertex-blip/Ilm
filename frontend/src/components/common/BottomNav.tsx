import React from 'react';
import { useLanguage } from '../../context/useLanguage';
import { useAuth } from '../../context/useAuth';
import { IconHome, IconUsers, IconChart, IconUser, IconBook, IconMessage } from './Icons';

export type ActiveTab = 'home' | 'students' | 'stats' | 'ai' | 'profile' | 'lessons' | 'quran';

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
    ...(user?.role === 'TEACHER' ? [{ id: 'ai' as ActiveTab, label: t.ilmAi, icon: <IconMessage size={22} /> }] : []),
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
    <nav className="bottom-nav-bar" aria-label={t.appName}>
      {items.map((item) => {
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            onClick={() => onChangeTab(item.id)}
            className={`bottom-nav-item ${isActive ? 'active' : ''}`}
            aria-label={item.label}
            aria-current={isActive ? 'page' : undefined}
            type="button"
          >
            <div className="bottom-nav-icon">
              {item.icon}
            </div>
            <span className="bottom-nav-label">
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
};
