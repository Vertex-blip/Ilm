import React, { useState, useEffect } from 'react';
import { useLanguage } from '../../context/useLanguage';
import { Header } from '../../components/common/Header';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { StatusBadge } from '../../components/common/StatusBadge';
import { learningApi } from '../../api/learning';
import type { LessonView } from '../../types/api';
import { IconCalendar } from '../../components/common/Icons';

export const StudentLessonsScreen: React.FC = () => {
  const { t, language } = useLanguage();

  const [lessons, setLessons] = useState<LessonView[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const fetchLessons = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await learningApi.getOwnLessons();
        if (mounted) setLessons(data);
      } catch (err: unknown) {
        if (mounted) {
          const msg = err instanceof Error ? err.message : t.lessonsLoadError;
          setError(msg);
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    };
    void Promise.resolve().then(fetchLessons);
    return () => {
      mounted = false;
    };
  }, [t.lessonsLoadError]);

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return new Intl.DateTimeFormat(language === 'kk' ? 'kk-KZ' : 'ru-RU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(d);
    } catch {
      return dateStr;
    }
  };

  return (
    <div style={{ paddingBottom: '32px' }}>
      <Header title={t.lessons} />

      <div className="screen-body">
        {error && <ErrorBanner message={error} />}

        {isLoading ? (
          <LoadingSpinner message={t.lessonsLoadingMsg} />
        ) : lessons.length === 0 ? (
          <div
            style={{
              padding: '36px 16px',
              textAlign: 'center',
              color: 'var(--color-text-muted)',
              backgroundColor: 'var(--color-surface)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border)',
            }}
          >
            {t.lessonsHistoryEmpty}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {lessons.map((lesson) => (
              <div
                key={lesson.id}
                className="card"
                style={{ padding: '14px 16px' }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: lesson.teacherNote ? '8px' : 0,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <IconCalendar size={16} color="var(--color-primary)" />
                    <span style={{ fontSize: '14.5px', fontWeight: 600 }}>
                      {formatDate(lesson.date)}
                    </span>
                  </div>
                  <StatusBadge status={lesson.status} />
                </div>

                {lesson.teacherNote && (
                  <p
                    style={{
                      fontSize: '12.5px',
                      color: 'var(--color-text-secondary)',
                      margin: 0,
                      fontStyle: 'italic',
                      backgroundColor: 'var(--color-surface-subtle)',
                      padding: '6px 10px',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    «{lesson.teacherNote}»
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
