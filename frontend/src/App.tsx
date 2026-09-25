import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { initTelegramApp, setTelegramBackButton } from './telegram/webapp';
import { LoadingSpinner } from './components/common/LoadingSpinner';
import { BottomNav } from './components/common/BottomNav';
import type { ActiveTab } from './components/common/BottomNav';
import { Sidebar } from './components/common/Sidebar';
import type { SidebarItemKey } from './components/common/Sidebar';

// Auth Screens
import { LoginScreen } from './screens/auth/LoginScreen';
import { RegisterScreen } from './screens/auth/RegisterScreen';
import { PendingScreen } from './screens/auth/PendingScreen';
import { BlockedScreen } from './screens/auth/BlockedScreen';
import { ChangePasswordScreen } from './screens/auth/ChangePasswordScreen';
import { TeachersScreen } from './screens/admin/TeachersScreen';
import { request } from './api/client';

// Teacher Screens
import { TeacherDashboard } from './screens/teacher/TeacherDashboard';
import { GroupScreen } from './screens/teacher/GroupScreen';
import { StudentsListScreen } from './screens/teacher/StudentsListScreen';
import { StudentProfileScreen } from './screens/teacher/StudentProfileScreen';
import { TeacherQuranScreen } from './screens/teacher/TeacherQuranScreen';
import { StatisticsScreen } from './screens/teacher/StatisticsScreen';

// Student Screens
import { StudentHomeScreen } from './screens/student/StudentHomeScreen';
import { StudentLessonsScreen } from './screens/student/StudentLessonsScreen';
import { StudentQuranScreen } from './screens/student/StudentQuranScreen';

// Shared
import { ProfileScreen } from './screens/shared/ProfileScreen';

type TeacherSubScreen =
  | { type: 'none' }
  | { type: 'group'; groupCode: 'GROUP_1' | 'GROUP_2' }
  | { type: 'studentProfile'; studentId: number }
  | { type: 'quran' };

const MainContent: React.FC = () => {
  const { user, isLoading } = useAuth();
  const { t } = useLanguage();

  // Auth flow state
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  // Teacher navigation state
  const [teacherTab, setTeacherTab] = useState<ActiveTab>('home');
  const [adminTeachers, setAdminTeachers] = useState(false);
  const [assignedGroups, setAssignedGroups] = useState<Array<'GROUP_1' | 'GROUP_2'>>([]);
  const [teacherSubScreen, setTeacherSubScreen] = useState<TeacherSubScreen>({ type: 'none' });
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  // Student navigation state
  const [studentTab, setStudentTab] = useState<ActiveTab>('home');

  useEffect(() => {
    if (user?.role === 'TEACHER' && !user.mustChangePassword) {
      request<string[]>('/api/teacher/groups')
        .then((codes) =>
          setAssignedGroups(
            codes.filter((c): c is 'GROUP_1' | 'GROUP_2' => c === 'GROUP_1' || c === 'GROUP_2')
          )
        )
        .catch(() => setAssignedGroups([]));
    }
  }, [user?.id, user?.role, user?.mustChangePassword]);

  // Telegram back button integration
  useEffect(() => {
    if (teacherSubScreen.type !== 'none') {
      setTelegramBackButton(() => {
        setTeacherSubScreen({ type: 'none' });
      });
    } else {
      setTelegramBackButton(null);
    }
  }, [teacherSubScreen]);

  if (isLoading) {
    return (
      <div className="app-container" style={{ justifyContent: 'center', alignItems: 'center' }}>
        <LoadingSpinner message={t.loading} fullScreen={true} />
      </div>
    );
  }

  // 1. Unauthenticated -> Login / Register
  if (!user) {
    if (authMode === 'login') {
      return <LoginScreen onSwitchToRegister={() => setAuthMode('register')} />;
    }
    return (
      <div className="app-container" style={{ maxWidth: '480px' }}>
        <RegisterScreen onSwitchToLogin={() => setAuthMode('login')} />
      </div>
    );
  }

  // 2. Pending account status
  if (user.status === 'PENDING') {
    return (
      <div className="app-container" style={{ maxWidth: '520px' }}>
        <PendingScreen />
      </div>
    );
  }

  // 3. Blocked account status
  if (user.status === 'BLOCKED') {
    return (
      <div className="app-container" style={{ maxWidth: '520px' }}>
        <BlockedScreen />
      </div>
    );
  }
  if (user.mustChangePassword) {
    return (
      <div className="app-container" style={{ maxWidth: '520px' }}>
        <ChangePasswordScreen />
      </div>
    );
  }

  // 4. Role: STUDENT
  if (user.role === 'STUDENT') {
    return (
      <div className="app-container">
        <div className="main-content-scroll" style={{ flex: 1, overflowY: 'auto' }}>
          {studentTab === 'home' && (
            <StudentHomeScreen
              onNavigateTab={(tab) => setStudentTab(tab)}
            />
          )}
          {studentTab === 'lessons' && <StudentLessonsScreen />}
          {studentTab === 'quran' && <StudentQuranScreen />}
          {studentTab === 'profile' && <ProfileScreen />}
        </div>
        <BottomNav activeTab={studentTab} onChangeTab={setStudentTab} />
      </div>
    );
  }

  // 5. Role: TEACHER or ADMIN
  const currentSidebarKey: SidebarItemKey = (() => {
    if (teacherSubScreen.type === 'quran') return 'quran';
    if (teacherSubScreen.type === 'group') return 'tasks';
    if (teacherTab === 'home') return 'home';
    if (teacherTab === 'students') return 'students';
    if (teacherTab === 'lessons') return 'tasks';
    if (teacherTab === 'stats') return 'stats';
    if (teacherTab === 'profile') return 'profile';
    return 'home';
  })();

  const handleSidebarNavigate = (key: SidebarItemKey) => {
    setIsMobileDrawerOpen(false);
    if (key === 'home') {
      setTeacherSubScreen({ type: 'none' });
      setTeacherTab('home');
    } else if (key === 'students') {
      setTeacherSubScreen({ type: 'none' });
      setTeacherTab('students');
    } else if (key === 'tasks') {
      setTeacherSubScreen({ type: 'group', groupCode: assignedGroups[0] || 'GROUP_1' });
    } else if (key === 'quran' || key === 'revision') {
      setTeacherSubScreen({ type: 'quran' });
    } else if (key === 'notes') {
      setTeacherSubScreen({ type: 'none' });
      setTeacherTab('students');
    } else if (key === 'stats') {
      setTeacherSubScreen({ type: 'none' });
      setTeacherTab('stats');
    } else if (key === 'profile' || key === 'settings') {
      setTeacherSubScreen({ type: 'none' });
      setTeacherTab('profile');
    }
  };

  return (
    <div className="app-desktop-shell">
      {/* Sidebar: sticky on desktop, drawer on mobile */}
      <Sidebar
        activeKey={currentSidebarKey}
        onNavigate={handleSidebarNavigate}
        isOpenOnMobile={isMobileDrawerOpen}
        onCloseMobile={() => setIsMobileDrawerOpen(false)}
      />

      <div className="app-main-content-area">
        {user.role === 'ADMIN' && (
          <div style={{ maxWidth: '1440px', margin: '8px auto', padding: '0 16px', width: '100%' }}>
            <button className="btn btn-secondary" onClick={() => setAdminTeachers(!adminTeachers)}>
              {adminTeachers ? t.home : t.teachersTitle}
            </button>
          </div>
        )}

        <div className="main-content-scroll" style={{ flex: 1, overflowY: 'auto' }}>
          {adminTeachers && user.role === 'ADMIN' ? (
            <TeachersScreen />
          ) : (
            <>
              {/* Subscreens take precedence */}
              {teacherSubScreen.type === 'group' && (
                <GroupScreen
                  groupCode={teacherSubScreen.groupCode}
                  onBack={() => setTeacherSubScreen({ type: 'none' })}
                  onSelectStudent={(studentId) =>
                    setTeacherSubScreen({ type: 'studentProfile', studentId })
                  }
                />
              )}

              {teacherSubScreen.type === 'studentProfile' && (
                <StudentProfileScreen
                  studentId={teacherSubScreen.studentId}
                  onBack={() => setTeacherSubScreen({ type: 'none' })}
                />
              )}

              {teacherSubScreen.type === 'quran' && <TeacherQuranScreen />}

              {/* Root Tabs */}
              {teacherSubScreen.type === 'none' && (
                <>
                  {teacherTab === 'home' && (
                    <TeacherDashboard
                      assignedGroups={user.role === 'ADMIN' ? ['GROUP_1', 'GROUP_2'] : assignedGroups}
                      onOpenGroup={(code) =>
                        setTeacherSubScreen({ type: 'group', groupCode: code })
                      }
                      onOpenTodayLesson={() =>
                        setTeacherSubScreen({ type: 'group', groupCode: assignedGroups[0] || 'GROUP_1' })
                      }
                      onOpenStudentsList={() => setTeacherTab('students')}
                      onSelectStudent={(studentId) =>
                        setTeacherSubScreen({ type: 'studentProfile', studentId })
                      }
                      onOpenMenu={() => setIsMobileDrawerOpen(true)}
                    />
                  )}

                  {teacherTab === 'students' && (
                    <StudentsListScreen
                      assignedGroups={user.role === 'ADMIN' ? ['GROUP_1', 'GROUP_2'] : assignedGroups}
                      onSelectStudent={(studentId) =>
                        setTeacherSubScreen({ type: 'studentProfile', studentId })
                      }
                      onOpenGroup={(code) =>
                        setTeacherSubScreen({ type: 'group', groupCode: code })
                      }
                    />
                  )}

                  {teacherTab === 'lessons' && (
                    <GroupScreen
                      groupCode={assignedGroups[0] || 'GROUP_1'}
                      onBack={() => setTeacherTab('home')}
                      onSelectStudent={(studentId) =>
                        setTeacherSubScreen({ type: 'studentProfile', studentId })
                      }
                    />
                  )}

                  {teacherTab === 'stats' && <StatisticsScreen />}

                  {teacherTab === 'profile' && <ProfileScreen />}
                </>
              )}
            </>
          )}
        </div>

        {/* Show BottomNav when on root screens on mobile */}
        {teacherSubScreen.type === 'none' && !adminTeachers && (
          <BottomNav
            activeTab={teacherTab}
            onChangeTab={(tab) => {
              setTeacherSubScreen({ type: 'none' });
              setTeacherTab(tab);
            }}
          />
        )}
      </div>
    </div>
  );
};

export default function App() {
  useEffect(() => {
    initTelegramApp();
  }, []);

  return (
    <LanguageProvider>
      <AuthProvider>
        <MainContent />
      </AuthProvider>
    </LanguageProvider>
  );
}
