import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../../context/useLanguage';
import { Header } from '../../components/common/Header';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { StatusBadge } from '../../components/common/StatusBadge';
import { statsApi } from '../../api/stats';
import { studentApi } from '../../api/students';
import { getCachedData } from '../../api/readCache';
import { startHomeSectionRequest } from './homeSections';
import type { HomeSectionState } from './homeSections';
import type { OwnSummary, LessonView, StudentView, StudentTaskView } from '../../types/api';
import { IconBook, IconChart, IconArrowRight, IconCalendar } from '../../components/common/Icons';
import { groupLabel } from '../../utils/groupLabels';
import { formatDate } from '../../utils/dates';

interface StudentHomeScreenProps {
  onNavigateTab: (tab: 'lessons' | 'quran' | 'profile') => void;
}

function useHomeSection<T>(load: () => Promise<T>, fallbackMessage: string) {
  const [state, setState] = useState<HomeSectionState<T>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => startHomeSectionRequest(load, setState, fallbackMessage), [load, fallbackMessage, attempt]);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  return { state, retry };
}

const loadRecentLessons = () => getCachedData<LessonView[]>('/api/students/me/lessons?limit=6');
const loadRecentTasks = () => getCachedData<StudentTaskView[]>('/api/students/me/tasks?limit=3');

export const StudentHomeScreen: React.FC<StudentHomeScreenProps> = ({ onNavigateTab }) => {
  const { t } = useLanguage();
  const profileSection = useHomeSection<StudentView>(studentApi.getOwnProfile, t.dataLoadError);
  const statsSection = useHomeSection<OwnSummary>(statsApi.getOwnSummary, t.statsLoadError);
  const lessonsSection = useHomeSection(loadRecentLessons, t.dataLoadError);
  const tasksSection = useHomeSection(loadRecentTasks, t.dataLoadError);
  const studentProfile = profileSection.state.status === 'loaded' ? profileSection.state.data : null;
  const stats = statsSection.state.status === 'loaded' ? statsSection.state.data : null;
  const tasks = tasksSection.state.status === 'loaded' ? tasksSection.state.data : null;
  const recentLessons = lessonsSection.state.status === 'loaded' ? lessonsSection.state.data : null;

  return (
    <div style={{ paddingBottom: '32px' }}>
      <Header showGreeting={true} />

      <div className="screen-body">
        {/* Group Badge */}
        {profileSection.state.status === 'loading' && <div role="status" aria-label={t.yourGroup}><LoadingSpinner message={t.loading} /></div>}
        {profileSection.state.status === 'error' && <ErrorBanner title={t.yourGroup} message={profileSection.state.message} onRetry={profileSection.retry} />}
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

        {(tasks === null || tasks.length > 0) && (
          <div style={{ marginBottom: '18px' }}>
            <h3 style={{ fontSize: '16px', margin: '0 0 10px' }}>{t.teacherTasks}</h3>
            {tasksSection.state.status === 'loading' && <div role="status"><LoadingSpinner message={t.loading} /></div>}
            {tasksSection.state.status === 'error' && <ErrorBanner message={tasksSection.state.message} onRetry={tasksSection.retry} />}
            {tasks?.slice(0, 3).map((task) => (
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
        {statsSection.state.status === 'loading' && <div role="status"><LoadingSpinner message={t.statsLoadingMsg} /></div>}
        {statsSection.state.status === 'error' && <ErrorBanner title={t.stats} message={statsSection.state.message} onRetry={statsSection.retry} />}
        {stats && (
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
                {stats.week.COMPLETED ?? 0}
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
                {stats.month.COMPLETED ?? 0}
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
                {stats.progressEntries}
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
          </div>

          {lessonsSection.state.status === 'loading' && <div role="status"><LoadingSpinner message={t.loading} /></div>}
          {lessonsSection.state.status === 'error' && <ErrorBanner message={lessonsSection.state.message} onRetry={lessonsSection.retry} />}
          {recentLessons && (recentLessons.length === 0 ? (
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
          ))}
        </div>
      </div>
    </div>
  );
};
