import React, { useState, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { Header } from '../../components/common/Header';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { statsApi } from '../../api/stats';
import type { StaffSummary } from '../../types/api';
import {
  IconUsers,
  IconCheck,
  IconDash,
  IconCross,
  IconArrowRight,
  IconChevronRight,
  IconBook,
} from '../../components/common/Icons';

interface TeacherDashboardProps {
  assignedGroups: Array<'GROUP_1' | 'GROUP_2'>;
  onOpenGroup: (groupCode: 'GROUP_1' | 'GROUP_2') => void;
  onOpenTodayLesson: () => void;
  onOpenStudentsList: () => void;
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({
  assignedGroups,
  onOpenGroup,
  onOpenTodayLesson,
  onOpenStudentsList,
}) => {
  const { t, language } = useLanguage();

  const [stats, setStats] = useState<StaffSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const fetchStats = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await statsApi.getStaffSummary();
        if (mounted) setStats(data);
      } catch (err: unknown) {
        if (mounted) {
          const message = err instanceof Error ? err.message : 'Статистика жүктелмеді';
          setError(message);
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    };
    fetchStats();
    return () => {
      mounted = false;
    };
  }, []);

  // Format today's date (e.g. 20 қыркүйек, 2026)
  const todayDateString = new Intl.DateTimeFormat(language === 'kk' ? 'kk-KZ' : 'ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const totalStudents = stats?.totalStudents || 0;
  const completedToday = stats?.today?.COMPLETED || 0;
  const partialToday = stats?.today?.PARTIAL || 0;
  const notCompletedToday = (stats?.today?.NOT_COMPLETED || 0) + (stats?.today?.ABSENT || 0);

  const group1Count = stats?.studentsPerGroup?.GROUP_1 || 0;
  const group2Count = stats?.studentsPerGroup?.GROUP_2 || 0;

  return (
    <div style={{ paddingBottom: '24px' }}>
      <Header showGreeting={true} />

      <div style={{ padding: '16px' }}>
        {/* Inset Hadith Quote Card */}
        <div className="quote-card">
          <div className="quote-text">{t.hadithText}</div>
          <div className="quote-source">{t.hadithSource}</div>
        </div>

        {error && <ErrorBanner message={error} />}

        {/* Today's Results Section */}
        <div style={{ marginBottom: '20px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              marginBottom: '12px',
            }}
          >
            <h3 style={{ fontSize: '17px', fontWeight: 700, margin: 0 }}>
              {t.todayResults}
            </h3>
            <span style={{ fontSize: '13px', color: 'var(--color-text-muted)' }}>
              {todayDateString}
            </span>
          </div>

          {isLoading ? (
            <LoadingSpinner message="Деректер жүктелуде..." />
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: '10px',
              }}
            >
              {/* Total students */}
              <div
                className="card"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '14px',
                }}
              >
                <div
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--color-primary-light)',
                    color: 'var(--color-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <IconUsers size={20} />
                </div>
                <div>
                  <div style={{ fontSize: '20px', fontWeight: 700, lineHeight: 1.2 }}>
                    {totalStudents}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                    {t.totalStudents}
                  </div>
                </div>
              </div>

              {/* Completed */}
              <div
                className="card"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '14px',
                }}
              >
                <div
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--color-status-completed-bg)',
                    color: 'var(--color-status-completed)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <IconCheck size={20} />
                </div>
                <div>
                  <div
                    style={{
                      fontSize: '20px',
                      fontWeight: 700,
                      lineHeight: 1.2,
                      color: 'var(--color-status-completed)',
                    }}
                  >
                    {completedToday}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                    {t.completed}
                  </div>
                </div>
              </div>

              {/* Partial */}
              <div
                className="card"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '14px',
                }}
              >
                <div
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--color-status-partial-bg)',
                    color: 'var(--color-status-partial)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <IconDash size={20} />
                </div>
                <div>
                  <div
                    style={{
                      fontSize: '20px',
                      fontWeight: 700,
                      lineHeight: 1.2,
                      color: 'var(--color-status-partial)',
                    }}
                  >
                    {partialToday}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                    {t.partial}
                  </div>
                </div>
              </div>

              {/* Not completed / Absent */}
              <div
                className="card"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '14px',
                }}
              >
                <div
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--color-status-absent-bg)',
                    color: 'var(--color-status-absent)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <IconCross size={20} />
                </div>
                <div>
                  <div
                    style={{
                      fontSize: '20px',
                      fontWeight: 700,
                      lineHeight: 1.2,
                      color: 'var(--color-status-absent)',
                    }}
                  >
                    {notCompletedToday}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                    {t.notCompleted}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Primary Action: Бүгінгі сабақ → */}
        {assignedGroups.length > 0 && <div style={{ marginBottom: '24px' }}>
          <button
            onClick={onOpenTodayLesson}
            className="btn btn-primary"
            style={{
              width: '100%',
              fontSize: '16px',
              padding: '14px 20px',
              justifyContent: 'space-between',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <IconBook size={20} />
              <span>{t.todayLesson}</span>
            </div>
            <IconArrowRight size={18} />
          </button>
        </div>}

        {/* Groups Section: Exactly GROUP_1 and GROUP_2 */}
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '12px',
            }}
          >
            <h3 style={{ fontSize: '17px', fontWeight: 700, margin: 0 }}>
              {t.myGroups}
            </h3>
            <button
              onClick={onOpenStudentsList}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--color-primary)',
                fontSize: '13px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '2px',
                cursor: 'pointer',
              }}
            >
              <span>{t.allGroups}</span>
              <IconChevronRight size={14} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {/* GROUP_1 Card */}
            {assignedGroups.includes('GROUP_1') &&
            <div
              onClick={() => onOpenGroup('GROUP_1')}
              className="card"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px',
                cursor: 'pointer',
                transition: 'border-color var(--transition-fast)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div
                  style={{
                    width: '42px',
                    height: '42px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--color-primary-light)',
                    color: 'var(--color-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <IconUsers size={22} />
                </div>
                <div>
                  <div style={{ fontSize: '16px', fontWeight: 600 }}>GROUP_1</div>
                  <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                    {group1Count} студент
                  </div>
                </div>
              </div>
              <IconChevronRight size={18} color="var(--color-text-muted)" />
            </div>}

            {/* GROUP_2 Card */}
            {assignedGroups.includes('GROUP_2') &&
            <div
              onClick={() => onOpenGroup('GROUP_2')}
              className="card"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px',
                cursor: 'pointer',
                transition: 'border-color var(--transition-fast)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div
                  style={{
                    width: '42px',
                    height: '42px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--color-primary-light)',
                    color: 'var(--color-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <IconUsers size={22} />
                </div>
                <div>
                  <div style={{ fontSize: '16px', fontWeight: 600 }}>GROUP_2</div>
                  <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                    {group2Count} студент
                  </div>
                </div>
              </div>
              <IconChevronRight size={18} color="var(--color-text-muted)" />
            </div>}
          </div>
        </div>
      </div>
    </div>
  );
};
