import React, { useState, useEffect } from 'react';
import { useLanguage } from '../../context/useLanguage';
import { Header } from '../../components/common/Header';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { StatusBadge } from '../../components/common/StatusBadge';
import { statsApi } from '../../api/stats';
import { learningApi } from '../../api/learning';
import { studentApi } from '../../api/students';
import type { OwnSummary, LessonView, StudentView, StudentTaskView } from '../../types/api';
import { IconBook, IconChart, IconArrowRight, IconCalendar } from '../../components/common/Icons';
import { groupLabel } from '../../utils/groupLabels';

interface StudentHomeScreenProps {
  onNavigateTab: (tab: 'lessons' | 'quran' | 'profile') => void;
}

export const StudentHomeScreen: React.FC<StudentHomeScreenProps> = ({ onNavigateTab }) => {
  const { t, language } = useLanguage();

  const [studentProfile, setStudentProfile] = useState<StudentView | null>(null);
  const [stats, setStats] = useState<OwnSummary | null>(null);
  const [recentLessons, setRecentLessons] = useState<LessonView[]>([]);
  const [tasks, setTasks] = useState<StudentTaskView[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const loadStudentData = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const [profile, ownStats, lessons, ownTasks] = await Promise.all([
          studentApi.getOwnProfile(),
          statsApi.getOwnSummary(),
          learningApi.getOwnLessons(),
          learningApi.getOwnTasks(),
        ]);
        if (mounted) {
          setStudentProfile(profile);
          setStats(ownStats);
          setRecentLessons(lessons);
          setTasks(ownTasks);
        }
      } catch (err: unknown) {
        if (mounted) {
          const msg = err instanceof Error ? err.message : t.dataLoadError;
          setError(msg);
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    };
    void Promise.resolve().then(loadStudentData);
    return () => {
      mounted = false;
    };
  }, [t.dataLoadError]);

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return new Intl.DateTimeFormat(language === 'kk' ? 'kk-KZ' : 'ru-RU', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(d);
    } catch {
      return dateStr;
    }
  };

  const weekCompleted = stats?.week?.COMPLETED || 0;
  const monthCompleted = stats?.month?.COMPLETED || 0;
  const progressCount = stats?.progressEntries || 0;

  return (
    <div style={{ paddingBottom: '32px' }}>
      <Header showGreeting={true} />

      <div className="screen-body">
        {error && <ErrorBanner message={error} />}

        {/* Group Badge */}
        {studentProfile && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '10px 14px',
              backgroundColor: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              marginBottom: '16px',
            }}
          >
            <span style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
              {t.yourGroup}
            </span>
            <span
              style={{
                fontSize: '13px',
                fontWeight: 700,
                color: 'var(--color-primary)',
                backgroundColor: 'var(--color-primary-light)',
                padding: '3px 10px',
                borderRadius: 'var(--radius-sm)',
              }}
            >
              {studentProfile.groupCode ? groupLabel(studentProfile.groupCode) : t.noGroup}
            </span>
          </div>
        )}

        {tasks.length > 0 && (
          <div style={{ marginBottom: '18px' }}>
            <h3 style={{ fontSize: '16px', margin: '0 0 10px' }}>{t.teacherTasks}</h3>
            {tasks.slice(0, 3).map((task) => (
              <div key={task.id} className="card" style={{ padding: '12px 14px', marginBottom: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                  <strong style={{ fontSize: '13px' }}>{task.type === 'NEW_MEMORIZATION' ? t.newMemorization : t.revision}</strong>
                  <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>{formatDate(task.dueDate)}</span>
                </div>
                <div style={{ fontSize: '13px', marginTop: '4px' }}>{task.pageFrom}–{task.pageTo} {t.page} · {task.pageTo - task.pageFrom + 1} {t.page}</div>
                {task.note && <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '4px' }}>{task.note}</div>}
              </div>
            ))}
          </div>
        )}

        {/* 3 Metric Cards for Student */}
        {isLoading ? (
          <LoadingSpinner message={t.studentDataLoadingMsg} />
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '8px',
              marginBottom: '20px',
            }}
          >
            <div className="card" style={{ textAlign: 'center', padding: '12px 6px' }}>
              <div
                style={{
                  fontSize: '20px',
                  fontWeight: 700,
                  color: 'var(--color-status-completed)',
                }}
              >
                {weekCompleted}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>
                {t.thisWeek}
              </div>
            </div>

            <div className="card" style={{ textAlign: 'center', padding: '12px 6px' }}>
              <div
                style={{
                  fontSize: '20px',
                  fontWeight: 700,
                  color: 'var(--color-primary)',
                }}
              >
                {monthCompleted}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>
                {t.thisMonth}
              </div>
            </div>

            <div className="card" style={{ textAlign: 'center', padding: '12px 6px' }}>
              <div
                style={{
                  fontSize: '20px',
                  fontWeight: 700,
                  color: 'var(--color-gold-dark)',
                }}
              >
                {progressCount}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>
                {t.quranEntries}
              </div>
            </div>
          </div>
        )}

        {/* Action Shortcuts */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '24px' }}>
          <button
            onClick={() => onNavigateTab('lessons')}
            className="btn btn-primary"
            style={{
              width: '100%',
              justifyContent: 'space-between',
              padding: '14px 18px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <IconBook size={20} />
              <span style={{ fontSize: '15px' }}>{t.myLessonsBtn}</span>
            </div>
            <IconArrowRight size={18} />
          </button>

          <button
            onClick={() => onNavigateTab('quran')}
            className="btn btn-secondary"
            style={{
              width: '100%',
              justifyContent: 'space-between',
              padding: '14px 18px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <IconChart size={20} color="var(--color-primary)" />
              <span style={{ fontSize: '15px' }}>{t.myQuranProgressBtn}</span>
            </div>
            <IconArrowRight size={18} />
          </button>
        </div>

        {/* Recent Lessons List */}
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '12px',
            }}
          >
            <h3 style={{ fontSize: '16px', fontWeight: 600, margin: 0 }}>
              {t.recentLessons}
            </h3>
            <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
              {recentLessons.length} {t.lessonCount}
            </span>
          </div>

          {recentLessons.length === 0 ? (
            <div
              style={{
                padding: '28px 16px',
                textAlign: 'center',
                color: 'var(--color-text-muted)',
                backgroundColor: 'var(--color-surface)',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border)',
              }}
            >
              {t.lessonRecordsEmpty}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {recentLessons.slice(0, 6).map((lesson) => (
                <div
                  key={lesson.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 14px',
                    backgroundColor: 'var(--color-surface)',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--color-border)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <IconCalendar size={16} color="var(--color-text-muted)" />
                    <span style={{ fontSize: '14px', fontWeight: 500 }}>
                      {formatDate(lesson.date)}
                    </span>
                  </div>
                  <StatusBadge status={lesson.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
