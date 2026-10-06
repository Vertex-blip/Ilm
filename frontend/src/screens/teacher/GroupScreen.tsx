import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useLanguage } from '../../context/useLanguage';
import { useAuth } from '../../context/useAuth';
import { Header } from '../../components/common/Header';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { LessonMarker } from '../../components/forms/LessonMarker';
import { JournalEntryModal } from '../../components/forms/JournalEntryModal';
import { WeeklyJournalTable } from '../../components/common/WeeklyJournalTable';
import { studentApi } from '../../api/students';
import { learningApi } from '../../api/learning';
import { isSessionOrAbortError } from '../../api/sessionManager';
import { formatJournalEntry } from '../../data/quranPages';
import type { StudentView, LessonStatus, ProgressView, ProgressType } from '../../types/api';
import { groupLabel } from '../../utils/groupLabels';
import { formatDate } from '../../utils/dates';
import {
  IconCalendar,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconEdit,
} from '../../components/common/Icons';

interface GroupScreenProps {
  groupCode: 'GROUP_1' | 'GROUP_2';
  onBack: () => void;
  onSelectStudent: (studentId: number) => void;
}

interface ModalState {
  student: StudentView;
  date: string;
  type: ProgressType;
  entry?: ProgressView | null;
}

function getLocalDateString(d = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Compute 6-day week range (Monday to Saturday) for a given date
function getWeekDates(centerDateStr: string): string[] {
  const [year, month, day] = centerDateStr.split('-').map(Number);
  const d = new Date(year, month - 1, day);
  const dayOfWeek = d.getDay(); // Sunday = 0, Monday = 1, ..., Saturday = 6
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(year, month - 1, day + diffToMonday);

  const dates: string[] = [];
  for (let i = 0; i < 6; i++) {
    const curr = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    dates.push(getLocalDateString(curr));
  }
  return dates;
}

export const GroupScreen: React.FC<GroupScreenProps> = ({
  groupCode,
  onBack,
  onSelectStudent,
}) => {
  const { t } = useLanguage();
  const { user } = useAuth();

  const todayStr = useMemo(() => getLocalDateString(), []);

  // View Mode: Daily ("Күнделік") or Weekly Table ("Апталық кесте")
  const [viewMode, setViewMode] = useState<'daily' | 'weekly'>('daily');

  // Selected date for daily view
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  // Week range for weekly table
  const [currentWeekMonday, setCurrentWeekMonday] = useState<string>(() => getWeekDates(todayStr)[0]);

  // Data states
  const [students, setStudents] = useState<StudentView[]>([]);
  const [lessonStatuses, setLessonStatuses] = useState<Record<number, LessonStatus>>({});
  // Day's progress entries for daily view
  const [dayEntries, setDayEntries] = useState<ProgressView[]>([]);
  // Week's progress entries for weekly view
  const [weekEntries, setWeekEntries] = useState<ProgressView[]>([]);

  // UI states
  const [isLoading, setIsLoading] = useState(true);
  const [loadedView, setLoadedView] = useState<string | null>(null);
  const loadId = useRef(0);
  const activeView = useRef<string | null>(null);
  const attendanceWrites = useRef(new Set<number>());
  const [savingAttendance, setSavingAttendance] = useState<number[]>([]);
  const quickWrites = useRef(new Set<string>());
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'submitted' | 'unsubmitted'>('all');

  // Modal state
  const [modalState, setModalState] = useState<ModalState | null>(null);

  // Compute 6 week dates for weekly table
  const weekDates = useMemo(() => getWeekDates(currentWeekMonday), [currentWeekMonday]);

  const viewKey = `${groupCode}:${viewMode}:${viewMode === 'daily' ? selectedDate : currentWeekMonday}`;

  // Fetch only the active view, with independent requests running together.
  const loadViewData = useCallback(async () => {
    activeView.current = viewKey;
    const requestId = ++loadId.current;
    setIsLoading(true);
    setError(null);
    try {
      if (viewMode === 'daily') {
        const [allStudents, todayLessons, progressList] = await Promise.all([
          studentApi.getStudentsList(),
          learningApi.getLessonsByDate(selectedDate),
          learningApi.getQuranJournal(selectedDate),
        ]);
        if (loadId.current !== requestId) return;
        setStudents(allStudents.filter((s) => s.groupCode === groupCode && s.status === 'ACTIVE'));
        const statusMap: Record<number, LessonStatus> = {};
        todayLessons.forEach((lesson) => { statusMap[lesson.studentId] = lesson.status; });
        setLessonStatuses(statusMap);
        setDayEntries(progressList);
      } else {
        const [allStudents, entries] = await Promise.all([
          studentApi.getStudentsList(),
          learningApi.getQuranJournalRange(weekDates[0], weekDates[5]),
        ]);
        if (loadId.current !== requestId) return;
        setStudents(allStudents.filter((s) => s.groupCode === groupCode && s.status === 'ACTIVE'));
        setWeekEntries(entries);
      }
      setLoadedView(viewKey);
    } catch (err: unknown) {
      if (loadId.current !== requestId || isSessionOrAbortError(err)) return;
      const msg = err instanceof Error ? err.message : t.groupLoadError;
      setError(msg);
    } finally {
      if (loadId.current === requestId) setIsLoading(false);
    }
  }, [groupCode, viewMode, selectedDate, weekDates, viewKey, t.groupLoadError]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => { if (active) return loadViewData(); });
    return () => { active = false; loadId.current += 1; activeView.current = null; };
  }, [loadViewData]);

  // 1-tap attendance change
  const handleStatusChange = async (studentId: number, status: LessonStatus) => {
    if (attendanceWrites.current.has(studentId)) return;
    const savedView = viewKey;
    attendanceWrites.current.add(studentId);
    setSavingAttendance(Array.from(attendanceWrites.current));
    const previous = lessonStatuses[studentId];
    setLessonStatuses((prev) => ({ ...prev, [studentId]: status }));

    try {
      const saved = await learningApi.saveLesson(studentId, selectedDate, { status });
      if (activeView.current === savedView) {
        setLessonStatuses((prev) => ({ ...prev, [studentId]: saved.status }));
      }
    } catch (err: unknown) {
      if (activeView.current !== savedView || isSessionOrAbortError(err)) return;
      setLessonStatuses((prev) => {
        const next = { ...prev };
        if (previous) next[studentId] = previous;
        else delete next[studentId];
        return next;
      });
      setError(err instanceof Error ? err.message : t.lessonSaveError);
    } finally {
      attendanceWrites.current.delete(studentId);
      setSavingAttendance(Array.from(attendanceWrites.current));
    }
  };

  // Quick 1-tap "Тапсырмады (-)" marking
  const handleQuickMarkUnsubmitted = async (student: StudentView, type: ProgressType) => {
    const savedView = viewKey;
    const writeKey = `${selectedDate}:${student.id}:${type}`;
    if (quickWrites.current.has(writeKey)) return;
    quickWrites.current.add(writeKey);
    try {
      const existing = dayEntries.find((e) => e.studentId === student.id && e.type === type);
      const payload = {
        date: selectedDate,
        type,
        surah: 1,
        ayahFrom: 1,
        ayahTo: 7,
        pageFrom: null,
        pageTo: null,
        juz: null,
        quality: 'NEEDS_WORK' as const,
        note: '-',
      };

      const saved = existing
        ? await learningApi.updateQuranProgress(student.id, existing.id, payload)
        : await learningApi.createQuranProgress(student.id, payload);
      if (activeView.current !== savedView) return;
      setDayEntries((entries) => [...entries.filter((e) => e.studentId !== student.id || e.type !== type), saved]);
    } catch (err: unknown) {
      if (activeView.current !== savedView || isSessionOrAbortError(err)) return;
      setError(err instanceof Error ? err.message : 'Тапсырма белгіленбеді');
    } finally {
      quickWrites.current.delete(writeKey);
    }
  };

  // Mark all attended
  const handleMarkAllCompleted = async () => {
    if (loadedView !== viewKey) return;
    await Promise.all(students
      .filter((student) => lessonStatuses[student.id] !== 'COMPLETED')
      .map((student) => handleStatusChange(student.id, 'COMPLETED')));
  };

  // Date jump helpers
  const handlePrevDay = () => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const prev = new Date(y, m - 1, d - 1);
    setSelectedDate(getLocalDateString(prev));
  };

  const handleNextDay = () => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const next = new Date(y, m - 1, d + 1);
    setSelectedDate(getLocalDateString(next));
  };

  const handlePrevWeek = () => {
    const [y, m, d] = currentWeekMonday.split('-').map(Number);
    const prev = new Date(y, m - 1, d - 7);
    setCurrentWeekMonday(getLocalDateString(prev));
  };

  const handleNextWeek = () => {
    const [y, m, d] = currentWeekMonday.split('-').map(Number);
    const next = new Date(y, m - 1, d + 7);
    setCurrentWeekMonday(getLocalDateString(next));
  };

  const handleCurrentWeek = () => {
    setCurrentWeekMonday(getWeekDates(todayStr)[0]);
  };

  // Format date display
  const formattedDate = formatDate(selectedDate);

  // Group stats calculation for the selected date
  const stats = useMemo(() => {
    let hifzCount = 0;
    let hifzPages = 0;
    let tikrarCount = 0;
    let tikrarPages = 0;
    let attendedCount = 0;

    students.forEach((s) => {
      if (lessonStatuses[s.id] === 'COMPLETED' || lessonStatuses[s.id] === 'PARTIAL') {
        attendedCount++;
      }
      const hifz = dayEntries.find((e) => e.studentId === s.id && e.type === 'NEW_MEMORIZATION');
      if (hifz) {
        const fmt = formatJournalEntry(hifz);
        if (fmt.variant === 'success') {
          hifzCount++;
          hifzPages += fmt.pageCount;
        }
      }
      const tikrar = dayEntries.find((e) => e.studentId === s.id && e.type === 'REVISION');
      if (tikrar) {
        const fmt = formatJournalEntry(tikrar);
        if (fmt.variant === 'success') {
          tikrarCount++;
          tikrarPages += fmt.pageCount;
        }
      }
    });

    return {
      hifzCount,
      hifzPages,
      tikrarCount,
      tikrarPages,
      attendedCount,
    };
  }, [students, dayEntries, lessonStatuses]);

  // Filter students by search and submission filter
  const visibleStudents = useMemo(() => {
    return students.filter((s) => {
      const matchSearch = s.fullName.toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchSearch) return false;

      if (filterMode === 'all') return true;

      const hasHifz = dayEntries.some((e) => e.studentId === s.id && e.type === 'NEW_MEMORIZATION');
      const hasTikrar = dayEntries.some((e) => e.studentId === s.id && e.type === 'REVISION');
      const hasSubmitted = hasHifz || hasTikrar;

      if (filterMode === 'submitted') return hasSubmitted;
      if (filterMode === 'unsubmitted') return !hasSubmitted;
      return true;
    });
  }, [students, searchQuery, filterMode, dayEntries]);

  return (
    <div style={{ paddingBottom: '40px' }}>
      <Header
        title={groupLabel(groupCode)}
        subtitle={`${students.length} ${t.studentCount} · Тапсырма журналы`}
        onBack={onBack}
      />

      <div className="screen-body">
        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

        {/* View Mode Toggle: [ 📋 Күндік жазба ] [ 📑 Апталық кесте ] */}
        <div
          className="no-print"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            backgroundColor: 'var(--color-surface-subtle)',
            borderRadius: 'var(--radius-md)',
            padding: '4px',
            marginBottom: '14px',
            border: '1px solid var(--color-border)',
          }}
        >
          <button
            onClick={() => setViewMode('daily')}
            style={{
              padding: '8px 12px',
              fontSize: '13.5px',
              fontWeight: 600,
              borderRadius: 'var(--radius-sm)',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              backgroundColor: viewMode === 'daily' ? 'var(--color-surface)' : 'transparent',
              color: viewMode === 'daily' ? 'var(--color-primary)' : 'var(--color-text-secondary)',
              boxShadow: viewMode === 'daily' ? 'var(--shadow-sm)' : 'none',
              transition: 'all 0.2s',
            }}
          >
            <span>📋 Күндік жазба</span>
          </button>
          <button
            onClick={() => setViewMode('weekly')}
            style={{
              padding: '8px 12px',
              fontSize: '13.5px',
              fontWeight: 600,
              borderRadius: 'var(--radius-sm)',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              backgroundColor: viewMode === 'weekly' ? 'var(--color-surface)' : 'transparent',
              color: viewMode === 'weekly' ? 'var(--color-primary)' : 'var(--color-text-secondary)',
              boxShadow: viewMode === 'weekly' ? 'var(--shadow-sm)' : 'none',
              transition: 'all 0.2s',
            }}
          >
            <span>📑 Апталық кесте (Журнал)</span>
          </button>
        </div>

        {/* -------------------- VIEW 1: DAILY VIEW -------------------- */}
        {viewMode === 'daily' && (
          <>
            {/* Date Selector Navigation Bar */}
            <div
              className="no-print"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 14px',
                backgroundColor: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-md)',
                marginBottom: '14px',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  onClick={handlePrevDay}
                  className="btn btn-secondary"
                  style={{ minHeight: '32px', padding: '4px 8px' }}
                  title="Алдыңғы күн"
                >
                  <IconChevronLeft size={16} />
                </button>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <IconCalendar size={18} color="var(--color-primary)" />
                  <span style={{ fontSize: '14px', fontWeight: 700, textTransform: 'capitalize' }}>
                    {formattedDate}
                  </span>
                </div>
                <button
                  onClick={handleNextDay}
                  className="btn btn-secondary"
                  style={{ minHeight: '32px', padding: '4px 8px' }}
                  title="Келесі күн"
                >
                  <IconChevronRight size={16} />
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                {selectedDate !== todayStr && (
                  <button
                    onClick={() => setSelectedDate(todayStr)}
                    className="btn btn-secondary"
                    style={{ minHeight: '30px', padding: '4px 8px', fontSize: '12px' }}
                  >
                    Бүгін
                  </button>
                )}
                <input
                  type="date"
                  value={selectedDate}
                  max={new Date().toISOString().split('T')[0]}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  style={{
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '4px 8px',
                    fontSize: '12.5px',
                    backgroundColor: 'var(--color-surface-subtle)',
                    color: 'var(--color-text-primary)',
                    cursor: 'pointer',
                  }}
                />
              </div>
            </div>

            {/* Daily Summary Statistics Chips */}
            {students.length > 0 && loadedView === viewKey && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '8px',
                  marginBottom: '14px',
                }}
              >
                {/* Hifz Summary */}
                <div
                  style={{
                    padding: '8px 10px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: '#f0fdf4',
                    border: '1px solid #bbf7d0',
                  }}
                >
                  <div style={{ fontSize: '11px', fontWeight: 600, color: '#15803d' }}>
                    ح Жаттау
                  </div>
                  <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#166534', marginTop: '2px' }}>
                    {stats.hifzCount} / {students.length}
                  </div>
                  <div style={{ fontSize: '11px', color: '#16a34a' }}>
                    {stats.hifzPages} бет тапсырылды
                  </div>
                </div>

                {/* Tikrar Summary */}
                <div
                  style={{
                    padding: '8px 10px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: '#f0f9ff',
                    border: '1px solid #bae6fd',
                  }}
                >
                  <div style={{ fontSize: '11px', fontWeight: 600, color: '#0284c7' }}>
                    ت Қайталау
                  </div>
                  <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0369a1', marginTop: '2px' }}>
                    {stats.tikrarCount} / {students.length}
                  </div>
                  <div style={{ fontSize: '11px', color: '#0284c7' }}>
                    {stats.tikrarPages} бет тапсырылды
                  </div>
                </div>

                {/* Attendance Summary */}
                <div
                  style={{
                    padding: '8px 10px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--color-surface-subtle)',
                    border: '1px solid var(--color-border)',
                  }}
                >
                  <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-text-secondary)' }}>
                    Қатысу
                  </div>
                  <div style={{ fontSize: '14.5px', fontWeight: 800, color: 'var(--color-text-primary)', marginTop: '2px' }}>
                    {stats.attendedCount} / {students.length}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                    қатысты
                  </div>
                </div>
              </div>
            )}

            {/* Search & Actions Bar */}
            <div
              className="no-print"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '8px',
                marginBottom: '12px',
              }}
            >
              <input
                type="text"
                placeholder={t.searchStudentShort}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  padding: '8px 12px',
                  fontSize: '13.5px',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-surface)',
                  flex: 1,
                  minWidth: '180px',
                }}
              />

              <button
                onClick={handleMarkAllCompleted}
                disabled={loadedView !== viewKey || savingAttendance.length > 0}
                className="btn btn-secondary"
                style={{
                  minHeight: '36px',
                  padding: '6px 12px',
                  fontSize: '12.5px',
                  borderRadius: 'var(--radius-md)',
                  gap: '5px',
                }}
                title={t.markAllCompleted}
              >
                <IconCheck size={14} color="var(--color-status-completed)" />
                <span>{t.allAttended}</span>
              </button>
            </div>

            {/* Quick Filter Tabs */}
            <div
              className="no-print"
              style={{
                display: 'flex',
                gap: '6px',
                marginBottom: '14px',
              }}
            >
              {[
                { id: 'all', label: `Барлығы (${students.length})` },
                { id: 'submitted', label: 'Тапсырғандар' },
                { id: 'unsubmitted', label: 'Тапсырмағандар' },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFilterMode(f.id as typeof filterMode)}
                  style={{
                    padding: '4px 10px',
                    fontSize: '12px',
                    fontWeight: 600,
                    borderRadius: '20px',
                    border: '1px solid',
                    cursor: 'pointer',
                    backgroundColor: filterMode === f.id ? 'var(--color-primary)' : 'var(--color-surface)',
                    borderColor: filterMode === f.id ? 'var(--color-primary)' : 'var(--color-border)',
                    color: filterMode === f.id ? '#fff' : 'var(--color-text-secondary)',
                    transition: 'all 0.15s',
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Loading or List */}
            {isLoading && loadedView !== viewKey ? (
              <LoadingSpinner message={t.groupStudentsLoadingMsg} />
            ) : loadedView !== viewKey ? null : visibleStudents.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '36px 16px',
                  color: 'var(--color-text-muted)',
                }}
              >
                {students.length === 0 ? t.groupNoActiveStudents : t.groupNoMatchingStudents}
              </div>
            ) : (
              <div className="group-students-grid">
                {visibleStudents.map((student, idx) => {
                  const initials = student.fullName
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase();

                  const currentAttendance = lessonStatuses[student.id];

                  // Find Жаттау and Қайталау entries
                  const hifzEntry = dayEntries.find(
                    (e) => e.studentId === student.id && e.type === 'NEW_MEMORIZATION'
                  );
                  const tikrarEntry = dayEntries.find(
                    (e) => e.studentId === student.id && e.type === 'REVISION'
                  );

                  const hifzFormatted = formatJournalEntry(hifzEntry);
                  const tikrarFormatted = formatJournalEntry(tikrarEntry);

                  return (
                    <div
                      key={student.id}
                      className="card"
                      style={{
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--color-border)',
                        backgroundColor: 'var(--color-surface)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                      }}
                    >
                      {/* Student Header: Initials, Name, and Attendance LessonMarker */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          borderBottom: '1px solid var(--color-border)',
                          paddingBottom: '8px',
                        }}
                      >
                        <div
                          onClick={() => onSelectStudent(student.id)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px',
                            cursor: 'pointer',
                            flex: 1,
                            minWidth: 0,
                          }}
                        >
                          <div
                            style={{
                              width: '32px',
                              height: '32px',
                              borderRadius: '50%',
                              backgroundColor: 'var(--color-surface-subtle)',
                              border: '1px solid var(--color-border)',
                              color: 'var(--color-text-secondary)',
                              fontSize: '12px',
                              fontWeight: 700,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            {initials}
                          </div>

                          <div style={{ overflow: 'hidden' }}>
                            <div
                              style={{
                                fontSize: '14.5px',
                                fontWeight: 700,
                                color: 'var(--color-text-primary)',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {idx + 1}. {student.fullName}
                            </div>
                          </div>
                        </div>

                        {/* Quick Attendance Marker */}
                        <div style={{ flexShrink: 0 }}>
                          <LessonMarker
                            disabled={savingAttendance.includes(student.id)}
                            currentStatus={currentAttendance}
                            onSelectStatus={(status) => handleStatusChange(student.id, status)}
                          />
                        </div>
                      </div>

                      {/* TWO SEPARATE SECTIONS: Жаттау (Хифз) & Қайталау (Тикрар) */}
                      <div className="student-tasks-container">
                        {/* 1. ЖАТТАУ (ХИФЗ) */}
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '8px 10px',
                            borderRadius: 'var(--radius-sm)',
                            backgroundColor:
                              hifzFormatted.variant === 'success'
                                ? '#f0fdf4'
                                : hifzFormatted.variant === 'warning'
                                ? '#fef3c7'
                                : hifzFormatted.variant === 'danger'
                                ? '#fee2e2'
                                : 'var(--color-surface-subtle)',
                            border: `1px solid ${
                              hifzFormatted.variant === 'success'
                                ? '#bbf7d0'
                                : hifzFormatted.variant === 'warning'
                                ? '#fde68a'
                                : hifzFormatted.variant === 'danger'
                                ? '#fca5a5'
                                : 'var(--color-border)'
                            }`,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                            <span
                              style={{
                                width: '22px',
                                height: '22px',
                                borderRadius: '4px',
                                backgroundColor: '#15803d',
                                color: '#fff',
                                fontSize: '13px',
                                fontWeight: 800,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                              }}
                            >
                              ح
                            </span>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: '11px', fontWeight: 600, color: '#166534' }}>
                                Жаттау (Хифз)
                              </div>
                              {hifzEntry ? (
                                <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                                  {hifzFormatted.pagesText}
                                  {hifzFormatted.countText && (
                                    <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)', marginLeft: '6px' }}>
                                      ({hifzFormatted.countText})
                                    </span>
                                  )}
                                  <span
                                    style={{
                                      fontSize: '11.5px',
                                      fontWeight: 600,
                                      marginLeft: '8px',
                                      color:
                                        hifzFormatted.variant === 'success'
                                          ? '#15803d'
                                          : hifzFormatted.variant === 'warning'
                                          ? '#b45309'
                                          : '#b91c1c',
                                    }}
                                  >
                                    · {hifzFormatted.statusText}
                                  </span>
                                </div>
                              ) : (
                                <div style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
                                  Тапсырылмады
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Action Buttons for Жаттау */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
                            {hifzEntry ? (
                              <button
                                onClick={() =>
                                  setModalState({
                                    student,
                                    date: selectedDate,
                                    type: 'NEW_MEMORIZATION',
                                    entry: hifzEntry,
                                  })
                                }
                                className="btn btn-secondary"
                                style={{ minHeight: '32px', padding: '4px 8px', fontSize: '12px', gap: '4px' }}
                              >
                                <IconEdit size={13} />
                                <span>Өзгерту</span>
                              </button>
                            ) : (
                              <>
                                <button
                                  onClick={() =>
                                    setModalState({
                                      student,
                                      date: selectedDate,
                                      type: 'NEW_MEMORIZATION',
                                      entry: null,
                                    })
                                  }
                                  className="btn btn-primary"
                                  style={{ minHeight: '32px', padding: '4px 10px', fontSize: '12px' }}
                                >
                                  + Жазу
                                </button>
                                <button
                                  onClick={() => handleQuickMarkUnsubmitted(student, 'NEW_MEMORIZATION')}
                                  className="btn btn-secondary"
                                  style={{ minHeight: '32px', padding: '4px 8px', fontSize: '12px', color: 'var(--color-text-muted)' }}
                                  title="Тапсырмады (-) ретінде белгілеу"
                                >
                                  —
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {/* 2. ҚАЙТАЛАУ (ТИКРАР) */}
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '8px 10px',
                            borderRadius: 'var(--radius-sm)',
                            backgroundColor:
                              tikrarFormatted.variant === 'success'
                                ? '#f0f9ff'
                                : tikrarFormatted.variant === 'warning'
                                ? '#fef3c7'
                                : tikrarFormatted.variant === 'danger'
                                ? '#fee2e2'
                                : 'var(--color-surface-subtle)',
                            border: `1px solid ${
                              tikrarFormatted.variant === 'success'
                                ? '#bae6fd'
                                : tikrarFormatted.variant === 'warning'
                                ? '#fde68a'
                                : tikrarFormatted.variant === 'danger'
                                ? '#fca5a5'
                                : 'var(--color-border)'
                            }`,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                            <span
                              style={{
                                width: '22px',
                                height: '22px',
                                borderRadius: '4px',
                                backgroundColor: '#0284c7',
                                color: '#fff',
                                fontSize: '13px',
                                fontWeight: 800,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                              }}
                            >
                              ت
                            </span>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: '11px', fontWeight: 600, color: '#0369a1' }}>
                                Қайталау (Тикрар)
                              </div>
                              {tikrarEntry ? (
                                <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                                  {tikrarFormatted.pagesText}
                                  {tikrarFormatted.countText && (
                                    <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)', marginLeft: '6px' }}>
                                      ({tikrarFormatted.countText})
                                    </span>
                                  )}
                                  <span
                                    style={{
                                      fontSize: '11.5px',
                                      fontWeight: 600,
                                      marginLeft: '8px',
                                      color:
                                        tikrarFormatted.variant === 'success'
                                          ? '#0284c7'
                                          : tikrarFormatted.variant === 'warning'
                                          ? '#b45309'
                                          : '#b91c1c',
                                    }}
                                  >
                                    · {tikrarFormatted.statusText}
                                  </span>
                                </div>
                              ) : (
                                <div style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
                                  Тапсырылмады
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Action Buttons for Қайталау */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
                            {tikrarEntry ? (
                              <button
                                onClick={() =>
                                  setModalState({
                                    student,
                                    date: selectedDate,
                                    type: 'REVISION',
                                    entry: tikrarEntry,
                                  })
                                }
                                className="btn btn-secondary"
                                style={{ minHeight: '32px', padding: '4px 8px', fontSize: '12px', gap: '4px' }}
                              >
                                <IconEdit size={13} />
                                <span>Өзгерту</span>
                              </button>
                            ) : (
                              <>
                                <button
                                  onClick={() =>
                                    setModalState({
                                      student,
                                      date: selectedDate,
                                      type: 'REVISION',
                                      entry: null,
                                    })
                                  }
                                  className="btn btn-primary"
                                  style={{
                                    minHeight: '32px',
                                    padding: '4px 10px',
                                    fontSize: '12px',
                                    backgroundColor: '#0284c7',
                                    borderColor: '#0284c7',
                                  }}
                                >
                                  + Жазу
                                </button>
                                <button
                                  onClick={() => handleQuickMarkUnsubmitted(student, 'REVISION')}
                                  className="btn btn-secondary"
                                  style={{ minHeight: '32px', padding: '4px 8px', fontSize: '12px', color: 'var(--color-text-muted)' }}
                                  title="Тапсырмады (-) ретінде белгілеу"
                                >
                                  —
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* -------------------- VIEW 2: WEEKLY TABLE VIEW -------------------- */}
        {viewMode === 'weekly' && (isLoading && loadedView !== viewKey ? (
          <LoadingSpinner message={t.journalLoadingMsg} />
        ) : loadedView !== viewKey ? null : (
          <WeeklyJournalTable
            students={students}
            weekDates={weekDates}
            entries={weekEntries}
            dutyTeacherName={user?.fullName}
            groupCode={groupCode}
            onSelectCell={(student, cellDate, type, entry) => {
              setModalState({
                student,
                date: cellDate,
                type,
                entry: entry || null,
              });
            }}
            onPrevWeek={handlePrevWeek}
            onNextWeek={handleNextWeek}
            onCurrentWeek={handleCurrentWeek}
            isCurrentWeek={currentWeekMonday === getWeekDates(todayStr)[0]}
          />
        ))}
      </div>

      {/* Journal Entry Modal */}
      {modalState && (
        <JournalEntryModal
          isOpen={true}
          onClose={() => setModalState(null)}
          student={modalState.student}
          date={modalState.date}
          initialType={modalState.type}
          entry={modalState.entry}
          onSuccess={loadViewData}
        />
      )}
    </div>
  );
};
