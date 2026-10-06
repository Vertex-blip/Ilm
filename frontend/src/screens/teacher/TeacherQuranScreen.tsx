import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Header } from '../../components/common/Header';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { JournalEntryModal } from '../../components/forms/JournalEntryModal';
import { studentApi } from '../../api/students';
import { learningApi } from '../../api/learning';
import { isSessionOrAbortError } from '../../api/sessionManager';
import { formatJournalEntry } from '../../data/quranPages';
import type { ProgressType, ProgressView, StudentView } from '../../types/api';
import { useLanguage } from '../../context/useLanguage';
import { groupLabel } from '../../utils/groupLabels';
import { formatDate } from '../../utils/dates';

interface JournalSelection { student: StudentView; type: ProgressType; entry?: ProgressView | null; }

export const TeacherQuranScreen: React.FC = () => {
  const { t } = useLanguage();
  const today = new Date().toISOString().split('T')[0];
  const [date, setDate] = useState(today);
  const [group, setGroup] = useState<'ALL' | 'GROUP_1' | 'GROUP_2'>('ALL');
  const [students, setStudents] = useState<StudentView[]>([]);
  const [entries, setEntries] = useState<ProgressView[]>([]);
  const [selection, setSelection] = useState<JournalSelection | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadedDate, setLoadedDate] = useState<string | null>(null);
  const loadId = useRef(0);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const requestId = ++loadId.current;
    setLoading(true); setError(null);
    try {
      const [list, journal] = await Promise.all([
        studentApi.getStudentsList(),
        learningApi.getQuranJournal(date),
      ]);
      if (loadId.current !== requestId) return;
      setStudents(list.filter((student) => student.status === 'ACTIVE'));
      setEntries(journal);
      setLoadedDate(date);
    } catch (err) {
      if (loadId.current !== requestId || isSessionOrAbortError(err)) return;
      setError(err instanceof Error ? err.message : t.journalLoadError);
    } finally { if (loadId.current === requestId) setLoading(false); }
  }, [date, t.journalLoadError]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => { if (active) return load(); });
    return () => { active = false; loadId.current += 1; };
  }, [load]);

  const visible = useMemo(() => students.filter((student) => group === 'ALL' || student.groupCode === group), [students, group]);
  const findEntry = (studentId: number, type: ProgressType) => entries.find((entry) => entry.studentId === studentId && entry.type === type);
  const formattedDate = formatDate(date);

  const journalCell = (student: StudentView, type: ProgressType) => {
    const entry = findEntry(student.id, type);
    const formatted = formatJournalEntry(entry);
    const isNew = type === 'NEW_MEMORIZATION';

    return (
      <button
        onClick={() => setSelection({ student, type, entry: entry || null })}
        className="btn"
        style={{
          width: '100%',
          minHeight: '52px',
          padding: '8px 10px',
          display: 'block',
          textAlign: 'left',
          backgroundColor:
            formatted.variant === 'success'
              ? isNew ? '#f0fdf4' : '#f0f9ff'
              : formatted.variant === 'warning'
              ? '#fef3c7'
              : formatted.variant === 'danger'
              ? '#fee2e2'
              : 'var(--color-surface)',
          border: `1px solid ${
            formatted.variant === 'success'
              ? isNew ? '#bbf7d0' : '#bae6fd'
              : formatted.variant === 'warning'
              ? '#fde68a'
              : formatted.variant === 'danger'
              ? '#fca5a5'
              : 'var(--color-border)'
          }`,
          borderRadius: 'var(--radius-sm)',
        }}
      >
        <span style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: isNew ? '#15803d' : '#0284c7', marginBottom: '2px' }}>
          {isNew ? 'ح ' + t.memorization : 'ت ' + t.revision}
        </span>
        {entry ? (
          <>
            <strong style={{ display: 'block', fontSize: '13px', color: 'var(--color-text-primary)' }}>
              {formatted.pagesText}
            </strong>
            <span style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>
              {formatted.countText} · {formatted.statusText}
            </span>
          </>
        ) : (
          <strong style={{ fontSize: '13px', color: 'var(--color-text-muted)' }}>{t.writeEntry}</strong>
        )}
      </button>
    );
  };

  return (
    <div style={{ paddingBottom: '40px' }}>
      <Header title={t.quranJournalTitle} subtitle={t.quranJournalSubtitle} />
      <div style={{ padding: '16px' }}>
        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
        <div className="card" style={{ padding: '14px', marginBottom: '14px' }}>
          <label className="form-label">{t.journalDateLabel}</label>
          <input className="form-input" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
          <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginTop: '7px', textTransform: 'capitalize' }}>{formattedDate}</div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '7px', marginBottom: '14px' }}>
          {(['ALL', 'GROUP_1', 'GROUP_2'] as const).map((value) => <button key={value} className={`btn ${group === value ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setGroup(value)}>{value === 'ALL' ? t.allGroupsFilter : groupLabel(value)}</button>)}
        </div>
        <div style={{ padding: '10px 12px', background: 'var(--color-primary-light)', borderRadius: 'var(--radius-md)', marginBottom: '12px', fontSize: '12.5px', color: 'var(--color-primary)' }}>
          {t.quranJournalHint}
        </div>
        {loading && loadedDate !== date ? <LoadingSpinner message={t.journalLoadingMsg} /> : loadedDate !== date ? null : visible.length === 0 ? <div className="card" style={{ padding: '30px', textAlign: 'center', color: 'var(--color-text-muted)' }}>{t.noActiveStudentsInGroup}</div> : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
            {visible.map((student, index) => <div key={student.id} className="card" style={{ padding: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginBottom: '9px' }}><strong style={{ fontSize: '14px' }}>{index + 1}. {student.fullName}</strong><span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>{groupLabel(student.groupCode)}</span></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>{journalCell(student, 'NEW_MEMORIZATION')}{journalCell(student, 'REVISION')}</div>
            </div>)}
          </div>
        )}
      </div>
      {selection && (
        <JournalEntryModal
          isOpen={true}
          onClose={() => setSelection(null)}
          student={selection.student}
          date={date}
          initialType={selection.type}
          entry={selection.entry}
          onSuccess={load}
        />
      )}
    </div>
  );
};
