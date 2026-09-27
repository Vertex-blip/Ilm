import React, { useEffect, useState } from 'react';
import { useLanguage } from '../../context/useLanguage';
import { Header } from '../../components/common/Header';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { statsApi, type StaffStatistics } from '../../api/stats';
import type { LessonStatus } from '../../types/api';
import '../../styles/statistics.css';

export const StatisticsScreen: React.FC = () => {
  const { t, language } = useLanguage();
  const kk = language === 'kk';
  const [stats, setStats] = useState<StaffStatistics | null>(null);
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    statsApi.getStaffSummary().then(data => { if (active) setStats(data); })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : t.statsLoadError); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [t.statsLoadError]);

  const metrics = period === 'week' ? stats?.weekMetrics : stats?.monthMetrics;
  const counts = stats?.[period];
  const statuses: Array<{ key: LessonStatus; label: string; color: string }> = [
    { key: 'COMPLETED', label: t.completed, color: 'var(--color-status-completed)' },
    { key: 'PARTIAL', label: t.partial, color: 'var(--color-status-partial)' },
    { key: 'NOT_COMPLETED', label: t.notCompleted, color: 'var(--color-status-not-completed)' },
    { key: 'ABSENT', label: t.absent, color: 'var(--color-status-absent)' },
  ];
  const dateLabel = (date: string) => new Intl.DateTimeFormat(kk ? 'kk-KZ' : 'ru-RU', { day: 'numeric', month: 'short' }).format(new Date(`${date}T12:00:00`));
  const maximum = Math.max(1, ...(metrics?.daily.map(day => day.total) ?? []));

  return <div>
    <Header title={t.stats} />
    <div className="screen-body">
      <div className="stats-period" aria-label={kk ? 'Есеп кезеңі' : 'Период отчёта'}>
        <button className={`btn ${period === 'week' ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={period === 'week'} onClick={() => setPeriod('week')}>{t.byWeek}</button>
        <button className={`btn ${period === 'month' ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={period === 'month'} onClick={() => setPeriod('month')}>{t.byMonth}</button>
      </div>
      {error && <ErrorBanner message={error} />}
      {loading ? <LoadingSpinner message={t.statsLoadingMsg} /> : stats && metrics ? <>
        <p className="stats-explanation">{dateLabel(metrics.fromDate)} — {dateLabel(metrics.toDate)}. {kk
          ? 'Нәтижелер сабақ жазбалары бойынша есептеледі: бір шәкірт әр күнде бөлек есепке алынады.'
          : 'Результаты считаются по записям занятий: один ученик учитывается отдельно за каждый день.'}</p>

        <div className="stats-overview">
          <div className="card stats-metric"><span>{t.totalStudents}</span><strong>{stats.totalStudents}</strong><small>{kk ? 'Тағайындалған топтарда' : 'В назначенных группах'}</small></div>
          <div className="card stats-metric"><span>{kk ? 'Сабақ жазбалары' : 'Записи занятий'}</span><strong>{metrics.lessonRecords}</strong><small>{kk ? 'Таңдалған кезеңде' : 'За выбранный период'}</small></div>
          <div className="card stats-metric"><span>{t.attendanceRate}</span><strong>{metrics.lessonRecords ? `${metrics.attendanceRate}%` : '—'}</strong><small>{metrics.attendedRecords} / {metrics.lessonRecords} {kk ? 'жазба' : 'записей'}</small></div>
        </div>

        <section className="card stats-section">
          <h3>{kk ? 'Сабақ нәтижелері' : 'Результаты занятий'}</h3>
          <div className="stats-results">
            {statuses.map(status => <div key={status.key}><span className="stats-dot" style={{ background: status.color }} /><span>{status.label}</span><strong>{counts?.[status.key] ?? 0}</strong></div>)}
          </div>
        </section>

        <section className="card stats-section">
          <h3>{kk ? 'Күндер бойынша динамика' : 'Динамика по дням'}</h3>
          {metrics.lessonRecords === 0 ? <p className="stats-explanation">{kk ? 'Бұл кезеңде сабақ жазбалары жоқ.' : 'За этот период нет записей занятий.'}</p> : <>
            <div className="stats-trend" role="img" aria-label={kk ? 'Күнделікті сабақ нәтижелері. Толық мәндер төмендегі кестеде.' : 'Ежедневные результаты занятий. Значения приведены в таблице ниже.'}>
              {metrics.daily.map(day => <div className="stats-trend-day" key={day.date} title={`${dateLabel(day.date)}: ${day.total}`}>
                <div className="stats-trend-bar" style={{ height: `${day.total / maximum * 100}%` }}>
                  {day.absent > 0 && <span style={{ flex: day.absent, background: statuses[3].color }} />}
                  {day.notCompleted > 0 && <span style={{ flex: day.notCompleted, background: statuses[2].color }} />}
                  {day.partial > 0 && <span style={{ flex: day.partial, background: statuses[1].color }} />}
                  {day.completed > 0 && <span style={{ flex: day.completed, background: statuses[0].color }} />}
                </div><small>{Number(day.date.slice(-2))}</small>
              </div>)}
            </div>
            <details className="stats-table-details"><summary>{kk ? 'Күнделікті деректер' : 'Данные по дням'}</summary>
              <div className="stats-table-scroll"><table><thead><tr><th>{kk ? 'Күн' : 'Дата'}</th>{statuses.map(status => <th key={status.key}>{status.label}</th>)}</tr></thead><tbody>
                {metrics.daily.map(day => <tr key={day.date}><th>{dateLabel(day.date)}</th><td>{day.completed}</td><td>{day.partial}</td><td>{day.notCompleted}</td><td>{day.absent}</td></tr>)}
              </tbody></table></div>
            </details>
          </>}
        </section>

        <p className="stats-summary">{metrics.lessonRecords === 0
          ? (kk ? 'Сабақ нәтижелерін енгізгеннен кейін қорытынды пайда болады.' : 'Итоги появятся после внесения результатов занятий.')
          : kk ? `${metrics.lessonRecords} жазбаның ${metrics.attendedRecords}-інде шәкірт қатысты. Толық орындалғаны — ${metrics.completionRate}%.`
            : `Из ${metrics.lessonRecords} записей в ${metrics.attendedRecords} ученик присутствовал. Полностью выполнено — ${metrics.completionRate}%.`}</p>
      </> : null}
    </div>
  </div>;
};
