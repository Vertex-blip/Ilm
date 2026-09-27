import React, { useState, useEffect } from 'react';
import { useLanguage } from '../../context/useLanguage';
import { Header } from '../../components/common/Header';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { learningApi } from '../../api/learning';
import type { ProgressView } from '../../types/api';
import { formatSurahName } from '../../data/surahs';
import { formatJournalEntry } from '../../data/quranPages';
import { IconBook } from '../../components/common/Icons';

export const StudentQuranScreen: React.FC = () => {
  const { t, language } = useLanguage();

  const [entries, setEntries] = useState<ProgressView[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const fetchProgress = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await learningApi.getOwnQuranProgress();
        if (mounted) setEntries(data);
      } catch (err: unknown) {
        if (mounted) {
          const msg = err instanceof Error ? err.message : t.quranLoadError;
          setError(msg);
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    };
    void Promise.resolve().then(fetchProgress);
    return () => {
      mounted = false;
    };
  }, [t.quranLoadError]);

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

  const distinctSurahs = new Set(entries.map((e) => e.surah)).size;
  const progressPercent = Math.min(100, Math.round((distinctSurahs / 114) * 100));

  return (
    <div style={{ paddingBottom: '32px' }}>
      <Header title={t.progressTitle} />

      <div className="screen-body">
        {error && <ErrorBanner message={error} />}

        {/* Overall Progress Card */}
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
              marginBottom: '10px',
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
              marginBottom: '8px',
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
              {distinctSurahs} / 114 {t.surahCount}
            </span>
          </div>

          <div
            style={{
              width: '100%',
              height: '8px',
              borderRadius: 'var(--radius-full)',
              backgroundColor: 'var(--color-surface-subtle)',
              overflow: 'hidden',
              marginBottom: '8px',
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
        </div>

        {/* List of Entries */}
        <div style={{ marginBottom: '12px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 600, margin: 0 }}>
            {t.recentEntries} ({entries.length})
          </h3>
        </div>

        {isLoading ? (
          <LoadingSpinner message={t.quranLoadingMsg} />
        ) : entries.length === 0 ? (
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
            {t.quranRecordsEmpty}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {entries.map((entry) => {
              const qualityMap: Record<string, { label: string; bg: string; color: string }> = {
                EXCELLENT: {
                  label: t.qualityExcellent,
                  bg: 'var(--color-status-completed-bg)',
                  color: 'var(--color-status-completed)',
                },
                GOOD: {
                  label: t.qualityGood,
                  bg: 'var(--color-primary-light)',
                  color: 'var(--color-primary)',
                },
                NEEDS_WORK: {
                  label: t.qualityRevision,
                  bg: 'var(--color-status-partial-bg)',
                  color: 'var(--color-status-partial)',
                },
              };
              const q = qualityMap[entry.quality] || qualityMap.GOOD;
              const formatted = formatJournalEntry(entry);
              const isHifz = entry.type === 'NEW_MEMORIZATION';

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

                  <div
                    style={{
                      fontSize: '15px',
                      fontWeight: 700,
                      color: 'var(--color-text-primary)',
                      marginBottom: '4px',
                    }}
                  >
                    {isHifz ? '📖 ' : '🔄 '}
                    {entry.pageFrom
                      ? `${formatted.pagesText}${formatted.countText ? ` (${formatted.countText})` : ''}`
                      : `${formatSurahName(entry.surah)} (${entry.ayahFrom}–${entry.ayahTo} ${t.ayahUnit})`}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      fontSize: '12px',
                      color: 'var(--color-text-secondary)',
                    }}
                  >
                    <span
                      style={{
                        padding: '1px 6px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--color-surface-subtle)',
                        border: '1px solid var(--color-border)',
                      }}
                    >
                      {entry.type === 'NEW_MEMORIZATION' ? t.newMemorization : t.revision}
                    </span>
                    {entry.juz && <span>{entry.juz}-{t.juz}</span>}
                  </div>

                  {entry.note && (
                    <p
                      style={{
                        fontSize: '12.5px',
                        color: 'var(--color-text-secondary)',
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
    </div>
  );
};
