import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { Header } from '../../components/common/Header';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { AddProgressModal } from '../../components/forms/AddProgressModal';
import { studentApi } from '../../api/students';
import { learningApi } from '../../api/learning';
import type { StudentView, ProgressView } from '../../types/api';
import { formatSurahName } from '../../data/surahs';
import { IconBook, IconPlus } from '../../components/common/Icons';

interface ProgressEntryWithStudent extends ProgressView {
  studentName: string;
}

export const TeacherQuranScreen: React.FC = () => {
  const { t, language } = useLanguage();

  const [entries, setEntries] = useState<ProgressEntryWithStudent[]>([]);
  const [students, setStudents] = useState<StudentView[]>([]);
  const [activeFilter, setActiveFilter] = useState<'recent' | 'all'>('recent');
  const [selectedStudentForNew, setSelectedStudentForNew] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const studentList = await studentApi.getStudentsList();
      const active = studentList.filter((s) => s.status === 'ACTIVE');
      setStudents(active);

      // Collect progress entries across active students
      const allEntries: ProgressEntryWithStudent[] = [];
      await Promise.all(
        active.map(async (st) => {
          try {
            const list = await learningApi.getStudentQuranProgress(st.id);
            for (const p of list) {
              allEntries.push({ ...p, studentName: st.fullName });
            }
          } catch {
            // Ignore individual fetch errors
          }
        })
      );

      // Sort desc by date, then id
      allEntries.sort((a, b) => {
        const dateCmp = b.date.localeCompare(a.date);
        return dateCmp !== 0 ? dateCmp : b.id - a.id;
      });

      setEntries(allEntries);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Құран прогресі деректері жүктелмеді';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Filter entries
  const displayedEntries = activeFilter === 'recent' ? entries.slice(0, 15) : entries;

  // Calculate distinct surahs memorized across all entries
  const distinctSurahs = new Set(entries.map((e) => e.surah)).size;
  const progressPercent = Math.min(100, Math.round((distinctSurahs / 114) * 100));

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
    <div style={{ paddingBottom: '40px' }}>
      <Header
        title={t.progressTitle}
        rightAction={
          students.length > 0 ? (
            <button
              onClick={() => setSelectedStudentForNew(students[0].id)}
              className="btn btn-primary"
              style={{
                minHeight: '34px',
                padding: '4px 10px',
                fontSize: '13px',
                borderRadius: 'var(--radius-sm)',
                gap: '4px',
              }}
            >
              <IconPlus size={14} />
              <span>{t.addProgress}</span>
            </button>
          ) : undefined
        }
      />

      <div style={{ padding: '16px' }}>
        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

        {/* Overall Progress Card matching Screen #5 */}
        <div
          className="card"
          style={{
            padding: '18px',
            backgroundColor: 'var(--color-surface)',
            border: '1px solid var(--color-gold-border)',
            marginBottom: '20px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '12px',
              color: 'var(--color-gold-dark)',
              fontWeight: 600,
              fontSize: '14px',
            }}
          >
            <IconBook size={18} color="var(--color-gold-dark)" />
            <span>{t.overallProgress}</span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              marginBottom: '10px',
            }}
          >
            <span
              style={{
                fontSize: '32px',
                fontWeight: 700,
                color: 'var(--color-primary)',
                lineHeight: 1,
              }}
            >
              {progressPercent}%
            </span>
            <span style={{ fontSize: '13px', color: 'var(--color-text-muted)', fontWeight: 600 }}>
              {distinctSurahs} / 114 сүре
            </span>
          </div>

          {/* Progress bar */}
          <div
            style={{
              width: '100%',
              height: '8px',
              borderRadius: 'var(--radius-full)',
              backgroundColor: 'var(--color-surface-subtle)',
              overflow: 'hidden',
              marginBottom: '10px',
            }}
          >
            <div
              style={{
                width: `${progressPercent}%`,
                height: '100%',
                backgroundColor: 'var(--color-primary)',
                borderRadius: 'var(--radius-full)',
                transition: 'width 0.4s ease',
              }}
            />
          </div>

          <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
            Медресе шәкірттерінің жалпы Құран жаттау және қайталау нәтижесі
          </div>
        </div>

        {/* Filter Tabs */}
        <div
          style={{
            display: 'flex',
            borderBottom: '1px solid var(--color-border)',
            marginBottom: '16px',
          }}
        >
          <button
            onClick={() => setActiveFilter('recent')}
            style={{
              flex: 1,
              padding: '10px',
              background: 'transparent',
              border: 'none',
              borderBottom: `2.5px solid ${
                activeFilter === 'recent' ? 'var(--color-primary)' : 'transparent'
              }`,
              color: activeFilter === 'recent' ? 'var(--color-primary)' : 'var(--color-text-muted)',
              fontWeight: activeFilter === 'recent' ? 600 : 500,
              fontSize: '14px',
              cursor: 'pointer',
            }}
          >
            {t.recentEntries}
          </button>
          <button
            onClick={() => setActiveFilter('all')}
            style={{
              flex: 1,
              padding: '10px',
              background: 'transparent',
              border: 'none',
              borderBottom: `2.5px solid ${
                activeFilter === 'all' ? 'var(--color-primary)' : 'transparent'
              }`,
              color: activeFilter === 'all' ? 'var(--color-primary)' : 'var(--color-text-muted)',
              fontWeight: activeFilter === 'all' ? 600 : 500,
              fontSize: '14px',
              cursor: 'pointer',
            }}
          >
            {t.allEntries} ({entries.length})
          </button>
        </div>

        {/* List Content */}
        {isLoading ? (
          <LoadingSpinner message="Құран прогресі жазбалары жүктелуде..." />
        ) : displayedEntries.length === 0 ? (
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
            Құран жазбалары әзірге енгізілмеген
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {displayedEntries.map((entry) => {
              const qualityMap: Record<string, { label: string; bg: string; color: string }> = {
                EXCELLENT: {
                  label: 'Толық',
                  bg: 'var(--color-status-completed-bg)',
                  color: 'var(--color-status-completed)',
                },
                GOOD: {
                  label: 'Жартылай',
                  bg: 'var(--color-status-partial-bg)',
                  color: 'var(--color-status-partial)',
                },
                NEEDS_WORK: {
                  label: 'Қайталау',
                  bg: 'var(--color-status-absent-bg)',
                  color: 'var(--color-status-absent)',
                },
              };
              const q = qualityMap[entry.quality] || qualityMap.GOOD;

              return (
                <div key={entry.id} className="card" style={{ padding: '14px 16px' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: '6px',
                    }}
                  >
                    <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                      {formatDate(entry.date)}
                    </span>
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        padding: '2px 8px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: q.bg,
                        color: q.color,
                      }}
                    >
                      {q.label}
                    </span>
                  </div>

                  {/* Surah & Ayah */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      fontSize: '15px',
                      fontWeight: 600,
                      color: 'var(--color-text-primary)',
                      marginBottom: '4px',
                    }}
                  >
                    <span
                      style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        backgroundColor:
                          entry.quality === 'EXCELLENT'
                            ? 'var(--color-status-completed)'
                            : 'var(--color-status-partial)',
                        display: 'inline-block',
                      }}
                    />
                    <span>
                      {formatSurahName(entry.surah)} ({entry.ayahFrom}–{entry.ayahTo} аят)
                    </span>
                  </div>

                  {/* Student Name & Type */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '12.5px',
                      color: 'var(--color-text-secondary)',
                      marginTop: '4px',
                    }}
                  >
                    <span style={{ fontWeight: 500 }}>👤 {entry.studentName}</span>
                    <span>
                      {entry.type === 'NEW_MEMORIZATION' ? 'Жаңа жаттау' : 'Қайталау'}
                    </span>
                  </div>

                  {entry.note && (
                    <p
                      style={{
                        fontSize: '12px',
                        color: 'var(--color-text-muted)',
                        marginTop: '6px',
                        fontStyle: 'italic',
                      }}
                    >
                      «{entry.note}»
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Progress Modal */}
      {selectedStudentForNew && (
        <AddProgressModal
          isOpen={Boolean(selectedStudentForNew)}
          onClose={() => setSelectedStudentForNew(null)}
          studentId={selectedStudentForNew}
          onSuccess={loadData}
        />
      )}
    </div>
  );
};
