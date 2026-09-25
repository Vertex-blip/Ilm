import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Header } from '../../components/common/Header';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { AddProgressModal } from '../../components/forms/AddProgressModal';
import { studentApi } from '../../api/students';
import { learningApi } from '../../api/learning';
import type { ProgressType, ProgressView, StudentView } from '../../types/api';

interface JournalSelection { student: StudentView; type: ProgressType; entry?: ProgressView; }
const qualityLabel = { EXCELLENT: 'Өте жақсы', GOOD: 'Орташа', NEEDS_WORK: 'Нашар' } as const;

export const TeacherQuranScreen: React.FC = () => {
  const today = new Date().toISOString().split('T')[0];
  const [date, setDate] = useState(today);
  const [group, setGroup] = useState<'ALL' | 'GROUP_1' | 'GROUP_2'>('ALL');
  const [students, setStudents] = useState<StudentView[]>([]);
  const [entries, setEntries] = useState<ProgressView[]>([]);
  const [selection, setSelection] = useState<JournalSelection | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const list = (await studentApi.getStudentsList()).filter((student) => student.status === 'ACTIVE');
      setStudents(list);
      const progressLists = await Promise.all(list.map((student) => learningApi.getStudentQuranProgress(student.id)));
      setEntries(progressLists.flat());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Күндік журнал жүктелмеді');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const visible = useMemo(() => students.filter((student) => group === 'ALL' || student.groupCode === group), [students, group]);
  const daily = useMemo(() => entries.filter((entry) => entry.date === date), [entries, date]);
  const findEntry = (studentId: number, type: ProgressType) => daily.find((entry) => entry.studentId === studentId && entry.type === type);
  const formattedDate = new Intl.DateTimeFormat('kk-KZ', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));

  const journalCell = (student: StudentView, type: ProgressType) => {
    const entry = findEntry(student.id, type);
    return (
      <button onClick={() => setSelection({ student, type, entry })}
        className={entry ? 'btn btn-secondary' : 'btn btn-primary'}
        style={{ width: '100%', minHeight: '52px', padding: '7px 9px', display: 'block', textAlign: 'left' }}>
        <span style={{ display: 'block', fontSize: '11px', opacity: 0.75, marginBottom: '2px' }}>{type === 'NEW_MEMORIZATION' ? 'Жаттау' : 'Қайталау'}</span>
        {entry?.pageFrom && entry.pageTo ? <>
          <strong style={{ display: 'block', fontSize: '13px' }}>{entry.pageFrom}–{entry.pageTo} бет</strong>
          <span style={{ fontSize: '11px' }}>{entry.pageTo - entry.pageFrom + 1} бет · {qualityLabel[entry.quality]}</span>
        </> : <strong style={{ fontSize: '13px' }}>+ Жазу</strong>}
      </button>
    );
  };

  return (
    <div style={{ paddingBottom: '40px' }}>
      <Header title="Күндік Құран журналы" subtitle="Жаттау және қайталау" />
      <div style={{ padding: '16px' }}>
        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
        <div className="card" style={{ padding: '14px', marginBottom: '14px' }}>
          <label className="form-label">Журнал күні</label>
          <input className="form-input" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
          <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginTop: '7px', textTransform: 'capitalize' }}>{formattedDate}</div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '7px', marginBottom: '14px' }}>
          {(['ALL', 'GROUP_1', 'GROUP_2'] as const).map((value) => <button key={value} className={`btn ${group === value ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setGroup(value)}>{value === 'ALL' ? 'Барлығы' : value}</button>)}
        </div>
        <div style={{ padding: '10px 12px', background: 'var(--color-primary-light)', borderRadius: 'var(--radius-md)', marginBottom: '12px', fontSize: '12.5px', color: 'var(--color-primary)' }}>
          Әр шәкіртке «Жаттау» және «Қайталау» бөлек жазылады. Басқа күнді таңдасаңыз, сол күннің сақталған тарихы ашылады.
        </div>
        {loading ? <LoadingSpinner message="Журнал жүктелуде..." /> : visible.length === 0 ? <div className="card" style={{ padding: '30px', textAlign: 'center', color: 'var(--color-text-muted)' }}>Бұл топта белсенді шәкірт жоқ</div> : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
            {visible.map((student, index) => <div key={student.id} className="card" style={{ padding: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginBottom: '9px' }}><strong style={{ fontSize: '14px' }}>{index + 1}. {student.fullName}</strong><span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>{student.groupCode}</span></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>{journalCell(student, 'NEW_MEMORIZATION')}{journalCell(student, 'REVISION')}</div>
            </div>)}
          </div>
        )}
      </div>
      {selection && <AddProgressModal isOpen={true} onClose={() => setSelection(null)} studentId={selection.student.id} initialType={selection.type} initialDate={date} entry={selection.entry} onSuccess={load} />}
    </div>
  );
};
