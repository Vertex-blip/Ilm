import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { Logo } from './Logo';
import {
  IconHome,
  IconUsers,
  IconNote,
  IconBook,
  IconRefresh,
  IconChart,
  IconUser,
  IconSettings,
  IconLogout,
} from './Icons';

export type SidebarItemKey =
  | 'home'
  | 'students'
  | 'tasks'
  | 'quran'
  | 'revision'
  | 'notes'
  | 'stats'
  | 'profile'
  | 'settings';

interface SidebarProps {
  activeKey: SidebarItemKey;
  onNavigate: (key: SidebarItemKey) => void;
  isOpenOnMobile?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeKey,
  onNavigate,
  isOpenOnMobile = false,
  onCloseMobile,
}) => {
  const { logout } = useAuth();

  const handleSelect = (key: SidebarItemKey) => {
    onNavigate(key);
    if (onCloseMobile) onCloseMobile();
  };

  const navItems: Array<{ key: SidebarItemKey; label: string; icon: React.ReactNode }> = [
    { key: 'home', label: 'Басты бет', icon: <IconHome size={19} /> },
    { key: 'students', label: 'Шәкірттер', icon: <IconUsers size={19} /> },
    { key: 'tasks', label: 'Тапсырмалар', icon: <IconNote size={19} /> },
    { key: 'quran', label: 'Құран жаттау', icon: <IconBook size={19} /> },
    { key: 'revision', label: 'Қайталау', icon: <IconRefresh size={19} /> },
    { key: 'notes', label: 'Жазбалар', icon: <IconNote size={19} /> },
    { key: 'stats', label: 'Статистика', icon: <IconChart size={19} /> },
  ];

  const bottomItems: Array<{ key: SidebarItemKey; label: string; icon: React.ReactNode }> = [
    { key: 'profile', label: 'Профиль', icon: <IconUser size={19} /> },
    { key: 'settings', label: 'Параметрлер', icon: <IconSettings size={19} /> },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenOnMobile && (
        <div
          onClick={onCloseMobile}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            backdropFilter: 'blur(3px)',
            zIndex: 90,
          }}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`app-desktop-sidebar ${isOpenOnMobile ? 'mobile-open' : ''}`}
        style={{
          width: '240px',
          minWidth: '240px',
          backgroundColor: '#0F3E33',
          color: '#FFFFFF',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '24px 14px',
          height: '100vh',
          position: 'sticky',
          top: 0,
          zIndex: 95,
          userSelect: 'none',
          boxSizing: 'border-box',
        }}
      >
        {/* Top: Logo */}
        <div>
          <div style={{ padding: '0 8px 24px 8px', borderBottom: '1px solid rgba(255, 255, 255, 0.1)' }}>
            <Logo size="sidebar" showSubtitle={false} inverted={true} />
          </div>

          {/* Main Navigation Menu */}
          <nav style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {navItems.map((item) => {
              const isActive = activeKey === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleSelect(item.key)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: isActive ? 'rgba(255, 255, 255, 0.15)' : 'transparent',
                    color: isActive ? '#FFFFFF' : 'rgba(255, 255, 255, 0.75)',
                    fontSize: '14px',
                    fontWeight: isActive ? 600 : 400,
                    textAlign: 'left',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive) e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.08)';
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', opacity: isActive ? 1 : 0.85 }}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Menu: Profile, Settings, Logout */}
        <div style={{ borderTop: '1px solid rgba(255, 255, 255, 0.1)', paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {bottomItems.map((item) => {
            const isActive = activeKey === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSelect(item.key)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  width: '100%',
                  padding: '9px 14px',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: isActive ? 'rgba(255, 255, 255, 0.15)' : 'transparent',
                  color: isActive ? '#FFFFFF' : 'rgba(255, 255, 255, 0.75)',
                  fontSize: '13.5px',
                  fontWeight: isActive ? 600 : 400,
                  textAlign: 'left',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  if (!isActive) e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.08)';
                }}
                onMouseLeave={(e) => {
                  if (!isActive) e.currentTarget.style.backgroundColor = 'transparent';
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', opacity: isActive ? 1 : 0.85 }}>
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}

          {/* Logout */}
          <button
            type="button"
            onClick={logout}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              width: '100%',
              padding: '9px 14px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: 'transparent',
              color: 'rgba(255, 255, 255, 0.75)',
              fontSize: '13.5px',
              textAlign: 'left',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'rgba(220, 38, 38, 0.15)';
              e.currentTarget.style.color = '#FCA5A5';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
              e.currentTarget.style.color = 'rgba(255, 255, 255, 0.75)';
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center' }}>
              <IconLogout size={19} />
            </span>
            <span>Шығу</span>
          </button>
        </div>
      </aside>
    </>
  );
};
