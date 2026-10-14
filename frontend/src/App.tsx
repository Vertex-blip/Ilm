import React, { lazy, useState, useEffect } from 'react';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';
import { LanguageProvider } from './context/LanguageContext';
import { useLanguage } from './context/useLanguage';
import { initTelegramApp, setTelegramBackButton } from './telegram/webapp';
import { LoadingSpinner } from './components/common/LoadingSpinner';
import { BottomNav } from './components/common/BottomNav';
import type { ActiveTab } from './components/common/BottomNav';
import { ErrorBanner } from './components/common/ErrorBanner';
import { ScreenBoundary } from './components/common/ScreenBoundary';

// Auth Screens
import { LoginScreen } from './screens/auth/LoginScreen';
import { PendingScreen } from './screens/auth/PendingScreen';
import { BlockedScreen } from './screens/auth/BlockedScreen';
import { SessionRestoreScreen } from './screens/auth/SessionRestoreScreen';
import { request } from './api/client';

// Teacher Screens
import { TeacherDashboard } from './screens/teacher/TeacherDashboard';

// Student Screens
import { StudentHomeScreen } from './screens/student/StudentHomeScreen';

// Keep login and both home screens ready; download other screens when opened.
const RegisterScreen = lazy(() => import('./screens/auth/RegisterScreen').then((m) => ({ default: m.RegisterScreen })));
const ChangePasswordScreen = lazy(() => import('./screens/auth/ChangePasswordScreen').then((m) => ({ default: m.ChangePasswordScreen })));
const RecoveryScreen = lazy(() => import('./screens/auth/RecoveryScreen').then((m) => ({ default: m.RecoveryScreen })));
const TeachersScreen = lazy(() => import('./screens/admin/TeachersScreen').then((m) => ({ default: m.TeachersScreen })));
const GroupScreen = lazy(() => import('./screens/teacher/GroupScreen').then((m) => ({ default: m.GroupScreen })));
const StudentsListScreen = lazy(() => import('./screens/teacher/StudentsListScreen').then((m) => ({ default: m.StudentsListScreen })));
const StudentProfileScreen = lazy(() => import('./screens/teacher/StudentProfileScreen').then((m) => ({ default: m.StudentProfileScreen })));
const TeacherQuranScreen = lazy(() => import('./screens/teacher/TeacherQuranScreen').then((m) => ({ default: m.TeacherQuranScreen })));
const StatisticsScreen = lazy(() => import('./screens/teacher/StatisticsScreen').then((m) => ({ default: m.StatisticsScreen })));
const IlmAiScreen = lazy(() => import('./screens/teacher/IlmAiScreen').then((m) => ({ default: m.IlmAiScreen })));
const StudentLessonsScreen = lazy(() => import('./screens/student/StudentLessonsScreen').then((m) => ({ default: m.StudentLessonsScreen })));
const StudentQuranScreen = lazy(() => import('./screens/student/StudentQuranScreen').then((m) => ({ default: m.StudentQuranScreen })));
const ProfileScreen = lazy(() => import('./screens/shared/ProfileScreen').then((m) => ({ default: m.ProfileScreen })));

type TeacherSubScreen =
  | { type: 'none' }
  | { type: 'group'; groupCode: 'GROUP_1' | 'GROUP_2' }
  | { type: 'studentProfile'; studentId: number }
  | { type: 'quran' };

const MainContent: React.FC = () => {
  const { user, isLoading, error, restoreError, refreshUser, clearError } = useAuth();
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

  if (!user && restoreError) {
    return (
      <div className="app-container" style={{ maxWidth: '460px' }}>
        <SessionRestoreScreen message={restoreError} isPending={!error} onRetry={() => void refreshUser()} onLogin={clearError} />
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
          <ScreenBoundary resetKey={studentTab}>
          {studentTab === 'home' && (
            <StudentHomeScreen
              onNavigateTab={(tab) => setStudentTab(tab)}
            />
          )}
          {studentTab === 'lessons' && <StudentLessonsScreen />}
          {studentTab === 'quran' && <StudentQuranScreen />}
          {studentTab === 'profile' && <ProfileScreen />}
          </ScreenBoundary>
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
        <ScreenBoundary resetKey={`${adminTeachers}:${teacherTab}:${teacherSubScreen.type}`}>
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
        </ScreenBoundary>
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
  return <ScreenBoundary resetKey={`${user?.id ?? 'anonymous'}:${user?.role ?? ''}`} fullScreen>
    <MainContent key={`${user?.id ?? 'anonymous'}:${user?.role ?? ''}`} />
  </ScreenBoundary>;
};
