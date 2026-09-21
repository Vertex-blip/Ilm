import React, { useState, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { Header } from '../../components/common/Header';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { statsApi } from '../../api/stats';
import type { StaffSummary } from '../../types/api';
import { IconUsers, IconCheck } from '../../components/common/Icons';

export const StatisticsScreen: React.FC = () => {
  const { t } = useLanguage();

  const [stats, setStats] = useState<StaffSummary | null>(null);
  const [period, setPeriod] = useState<'week' | 'month'>('week');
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
          const msg = err instanceof Error ? err.message : 'Статистика деректері жүктелмеді';
          setError(msg);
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

  const totalStudents = stats?.totalStudents || 0;
  const periodCounts = period === 'week' ? stats?.week : stats?.month;

  const completed = periodCounts?.COMPLETED || 0;
  const partial = periodCounts?.PARTIAL || 0;
  const notCompleted = periodCounts?.NOT_COMPLETED || 0;
  const absent = periodCounts?.ABSENT || 0;
  const totalMarks = completed + partial + notCompleted + absent;

  const attendanceRate =
    totalMarks > 0
      ? Math.round(((completed + partial * 0.5) / totalMarks) * 100)
      : 0;

  // Chart data calculation
  const maxBarValue = Math.max(1, completed, partial, notCompleted, absent);

  return (
    <div style={{ paddingBottom: '40px' }}>
      <Header title={t.stats} />

      <div style={{ padding: '16px' }}>
        {/* Period Selector Tabs */}
        <div
          style={{
            display: 'flex',
            backgroundColor: 'var(--color-surface-subtle)',
            borderRadius: 'var(--radius-md)',
            padding: '4px',
            marginBottom: '18px',
          }}
        >
          <button
            onClick={() => setPeriod('week')}
            style={{
              flex: 1,
              padding: '8px 12px',
              border: 'none',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: period === 'week' ? 'var(--color-surface)' : 'transparent',
              color: period === 'week' ? 'var(--color-primary)' : 'var(--color-text-secondary)',
              fontWeight: period === 'week' ? 600 : 500,
              fontSize: '13.5px',
              cursor: 'pointer',
              boxShadow: period === 'week' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            Апта бойынша
          </button>
          <button
            onClick={() => setPeriod('month')}
            style={{
              flex: 1,
              padding: '8px 12px',
              border: 'none',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: period === 'month' ? 'var(--color-surface)' : 'transparent',
              color: period === 'month' ? 'var(--color-primary)' : 'var(--color-text-secondary)',
              fontWeight: period === 'month' ? 600 : 500,
              fontSize: '13.5px',
              cursor: 'pointer',
              boxShadow: period === 'month' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            Ай бойынша
          </button>
        </div>

        {error && <ErrorBanner message={error} />}

        {isLoading ? (
          <LoadingSpinner message="Статистика жүктелуде..." />
        ) : (
          <>
            {/* Top 6 Metrics Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: '10px',
                marginBottom: '20px',
              }}
            >
              {/* Total students */}
              <div className="card" style={{ padding: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <IconUsers size={18} color="var(--color-primary)" />
                  <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                    {t.totalStudents}
                  </span>
                </div>
                <div style={{ fontSize: '22px', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                  {totalStudents}
                </div>
              </div>

              {/* Attendance rate */}
              <div className="card" style={{ padding: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <IconCheck size={18} color="var(--color-status-completed)" />
                  <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                    {t.attendanceRate}
                  </span>
                </div>
                <div style={{ fontSize: '22px', fontWeight: 700, color: 'var(--color-primary)' }}>
                  {attendanceRate}%
                </div>
              </div>

              {/* Completed */}
              <div className="card" style={{ padding: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--color-status-completed)' }} />
                  <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                    {t.completed}
                  </span>
                </div>
                <div style={{ fontSize: '22px', fontWeight: 700, color: 'var(--color-status-completed)' }}>
                  {completed}
                </div>
              </div>

              {/* Partial */}
              <div className="card" style={{ padding: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--color-status-partial)' }} />
                  <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                    {t.partial}
                  </span>
                </div>
                <div style={{ fontSize: '22px', fontWeight: 700, color: 'var(--color-status-partial)' }}>
                  {partial}
                </div>
              </div>

              {/* Not completed */}
              <div className="card" style={{ padding: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--color-status-not-completed)' }} />
                  <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                    {t.notCompleted}
                  </span>
                </div>
                <div style={{ fontSize: '22px', fontWeight: 700, color: 'var(--color-status-not-completed)' }}>
                  {notCompleted}
                </div>
              </div>

              {/* Absent */}
              <div className="card" style={{ padding: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--color-status-absent)' }} />
                  <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                    {t.absent}
                  </span>
                </div>
                <div style={{ fontSize: '22px', fontWeight: 700, color: 'var(--color-status-absent)' }}>
                  {absent}
                </div>
              </div>
            </div>

            {/* Attendance Dynamics: Clean Institutional Bar Distribution */}
            <div className="card" style={{ padding: '18px', marginBottom: '18px' }}>
              <h3 style={{ fontSize: '15px', fontWeight: 600, marginBottom: '16px' }}>
                {t.attendanceDynamics} ({period === 'week' ? 'Апта бойынша' : 'Ай бойынша'})
              </h3>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {/* Completed bar */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginBottom: '4px' }}>
                    <span style={{ fontWeight: 500, color: 'var(--color-text-primary)' }}>Толық қатысты</span>
                    <span style={{ fontWeight: 600, color: 'var(--color-status-completed)' }}>{completed}</span>
                  </div>
                  <div style={{ width: '100%', height: '8px', backgroundColor: 'var(--color-surface-subtle)', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{ width: `${(completed / maxBarValue) * 100}%`, height: '100%', backgroundColor: 'var(--color-status-completed)', borderRadius: '4px' }} />
                  </div>
                </div>

                {/* Partial bar */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginBottom: '4px' }}>
                    <span style={{ fontWeight: 500, color: 'var(--color-text-primary)' }}>Жартылай қатысты</span>
                    <span style={{ fontWeight: 600, color: 'var(--color-status-partial)' }}>{partial}</span>
                  </div>
                  <div style={{ width: '100%', height: '8px', backgroundColor: 'var(--color-surface-subtle)', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{ width: `${(partial / maxBarValue) * 100}%`, height: '100%', backgroundColor: 'var(--color-status-partial)', borderRadius: '4px' }} />
                  </div>
                </div>

                {/* Not completed bar */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginBottom: '4px' }}>
                    <span style={{ fontWeight: 500, color: 'var(--color-text-primary)' }}>Орындамады</span>
                    <span style={{ fontWeight: 600, color: 'var(--color-status-not-completed)' }}>{notCompleted}</span>
                  </div>
                  <div style={{ width: '100%', height: '8px', backgroundColor: 'var(--color-surface-subtle)', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{ width: `${(notCompleted / maxBarValue) * 100}%`, height: '100%', backgroundColor: 'var(--color-status-not-completed)', borderRadius: '4px' }} />
                  </div>
                </div>

                {/* Absent bar */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginBottom: '4px' }}>
                    <span style={{ fontWeight: 500, color: 'var(--color-text-primary)' }}>Қатыспады</span>
                    <span style={{ fontWeight: 600, color: 'var(--color-status-absent)' }}>{absent}</span>
                  </div>
                  <div style={{ width: '100%', height: '8px', backgroundColor: 'var(--color-surface-subtle)', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{ width: `${(absent / maxBarValue) * 100}%`, height: '100%', backgroundColor: 'var(--color-status-absent)', borderRadius: '4px' }} />
                  </div>
                </div>
              </div>
            </div>

            {/* Inset Summary Highlight Card */}
            <div
              style={{
                backgroundColor: 'var(--color-primary-light)',
                border: '1px solid rgba(19, 78, 63, 0.15)',
                borderRadius: 'var(--radius-md)',
                padding: '14px 16px',
              }}
            >
              <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--color-primary)', marginBottom: '4px' }}>
                📋 {period === 'week' ? 'Апталық' : 'Айлық'} қорытынды
              </div>
              <p style={{ fontSize: '12.5px', color: 'var(--color-primary-dark)', margin: 0, lineHeight: 1.45 }}>
                Осы кезеңде тіркелген жалпы {totalMarks} сабақ нәтижесі бойынша студенттердің қатысу деңгейі{' '}
                <strong>{attendanceRate}%</strong> құрады.
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
