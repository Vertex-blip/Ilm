import React, { useState, useEffect } from 'react';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';
import { LanguageProvider } from './context/LanguageContext';
import { useLanguage } from './context/useLanguage';
import { initTelegramApp, setTelegramBackButton } from './telegram/webapp';
import { LoadingSpinner } from './components/common/LoadingSpinner';
import { BottomNav } from './components/common/BottomNav';
import type { ActiveTab } from './components/common/BottomNav';
import { ErrorBanner } from './components/common/ErrorBanner';

// Auth Screens
import { LoginScreen } from './screens/auth/LoginScreen';
import { RegisterScreen } from './screens/auth/RegisterScreen';
import { PendingScreen } from './screens/auth/PendingScreen';
import { BlockedScreen } from './screens/auth/BlockedScreen';
import { ChangePasswordScreen } from './screens/auth/ChangePasswordScreen';
import { RecoveryScreen } from './screens/auth/RecoveryScreen';
import { TeachersScreen } from './screens/admin/TeachersScreen';
import { request } from './api/client';

// Teacher Screens
import { TeacherDashboard } from './screens/teacher/TeacherDashboard';
import { GroupScreen } from './screens/teacher/GroupScreen';
import { StudentsListScreen } from './screens/teacher/StudentsListScreen';
import { StudentProfileScreen } from './screens/teacher/StudentProfileScreen';
import { TeacherQuranScreen } from './screens/teacher/TeacherQuranScreen';
import { StatisticsScreen } from './screens/teacher/StatisticsScreen';
import { IlmAiScreen } from './screens/teacher/IlmAiScreen';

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
  const { user, isLoading, error, clearError } = useAuth();
  const { t } = useLanguage();

  // Auth flow state
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'recovery'>(() =>
    /^#reset=[A-Za-z0-9_-]{43}$/.test(window.location.hash) ? 'recovery' : 'login');

  // Teacher navigation state
  const [teacherTab, setTeacherTab] = useState<ActiveTab>('home');
  const [adminTeachers, setAdminTeachers] = useState(false);
  const [assignedGroups, setAssignedGroups] = useState<Array<'GROUP_1' | 'GROUP_2'>>([]);
  const [teacherSubScreen, setTeacherSubScreen] = useState<TeacherSubScreen>({ type: 'none' });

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
  }, [user]);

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

  if (authMode === 'recovery') {
    return <div className="app-container" style={{ maxWidth: '460px' }}>
      <RecoveryScreen onBack={() => window.location.assign('/')} />
    </div>;
  }

  if (isLoading) {
    return (
      <div className="app-container" style={{ justifyContent: 'center', alignItems: 'center' }}>
        <LoadingSpinner message={t.loading} fullScreen={true} />
      </div>
    );
  }

  // 1. Unauthenticated -> Login / Register
  if (!user) {
    return (
      <div className="app-container" style={{ maxWidth: '460px' }}>
        {authMode === 'login' ? (
          <LoginScreen onSwitchToRegister={() => setAuthMode('register')}
            onForgotPassword={() => setAuthMode('recovery')} />
        ) : (
          <RegisterScreen onSwitchToLogin={() => setAuthMode('login')} />
        )}
      </div>
    );
  }

  // Common error alert wrapper for authenticated screens
  const globalErrorBanner = error ? (
    <div style={{ maxWidth: '1440px', margin: '0 auto 8px', padding: '0 16px', width: '100%' }}>
      <ErrorBanner message={error} onDismiss={clearError} />
    </div>
  ) : null;

  // 2. Pending account status
  if (user.status === 'PENDING') {
    return (
      <div className="app-container" key={user.id} style={{ maxWidth: '520px' }}>
        {globalErrorBanner}
        <PendingScreen />
      </div>
    );
  }

  // 3. Blocked account status
  if (user.status === 'BLOCKED') {
    return (
      <div className="app-container" key={user.id} style={{ maxWidth: '520px' }}>
        {globalErrorBanner}
        <BlockedScreen />
      </div>
    );
  }
  if (user.mustChangePassword) {
    return (
      <div className="app-container" key={user.id} style={{ maxWidth: '520px' }}>
        {globalErrorBanner}
        <ChangePasswordScreen />
      </div>
    );
  }

  // 4. Role: STUDENT
  if (user.role === 'STUDENT') {
    return (
      <div className="app-container" key={user.id}>
        {globalErrorBanner}
        <div className="main-content-scroll" role="main">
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
  return (
    <div className="app-container" key={user.id}>
      {globalErrorBanner}
      {user.role === 'ADMIN' && (
        <div style={{ maxWidth: '1440px', margin: '8px auto', padding: '0 16px', width: '100%' }}>
          <button className="btn btn-secondary" onClick={() => setAdminTeachers(!adminTeachers)}>
            {adminTeachers ? t.home : t.teachersTitle}
          </button>
        </div>
      )}
      <div className="main-content-scroll" role="main">
        {adminTeachers && user.role === 'ADMIN' ? <TeachersScreen /> : <>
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

            {teacherTab === 'stats' && <StatisticsScreen />}

            {teacherTab === 'ai' && <IlmAiScreen assignedGroups={user.role === 'ADMIN' ? ['GROUP_1', 'GROUP_2'] : assignedGroups} />}

            {teacherTab === 'profile' && <ProfileScreen onOpenGroup={(groupCode) => setTeacherSubScreen({ type: 'group', groupCode })} />}
          </>
        )}
        </>}
      </div>

      {/* Navigation stays accessible on profiles and long screens. */}
        <BottomNav
          activeTab={teacherSubScreen.type === 'studentProfile' || teacherSubScreen.type === 'group' ? 'students' : teacherTab}
          onChangeTab={(tab) => {
            setAdminTeachers(false);
            window.scrollTo({ top: 0 });
            setTeacherSubScreen({ type: 'none' });
            setTeacherTab(tab);
          }}
        />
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
        <SessionContent />
      </AuthProvider>
    </LanguageProvider>
  );
}

const SessionContent: React.FC = () => {
  const { user } = useAuth();
  return <MainContent key={`${user?.id ?? 'anonymous'}:${user?.role ?? ''}`} />;
};
