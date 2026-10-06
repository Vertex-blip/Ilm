import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../../context/useAuth';
import { useLanguage } from '../../context/useLanguage';
import { Header } from '../../components/common/Header';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { StatusBadge } from '../../components/common/StatusBadge';
import { JournalEntryModal } from '../../components/forms/JournalEntryModal';
import { AddNoteModal } from '../../components/forms/AddNoteModal';
import { ChangeGroupModal } from '../../components/forms/ChangeGroupModal';
import { EditStudentModal } from '../../components/forms/EditStudentModal';
import { StudentPhotoModal } from '../../components/forms/StudentPhotoModal';
import { AssignTaskModal } from '../../components/forms/AssignTaskModal';
import { studentApi } from '../../api/students';
import { learningApi } from '../../api/learning';
import { isSessionOrAbortError } from '../../api/sessionManager';
import { formatJournalEntry } from '../../data/quranPages';
import { groupLabel } from '../../utils/groupLabels';
import { formatDate } from '../../utils/dates';
import type {
  StudentView,
  LessonView,
  ProgressView,
  NoteView,
  StudentTaskView,
} from '../../types/api';
import {
  IconEdit,
  IconPlus,
  IconNote,
  IconCalendar,
} from '../../components/common/Icons';

interface StudentProfileScreenProps {
  studentId: number;
  onBack: () => void;
}

export const StudentProfileScreen: React.FC<StudentProfileScreenProps> = ({
  studentId,
  onBack,
}) => {
  const { user } = useAuth();
  const { t } = useLanguage();

  const isStaff = user?.role === 'TEACHER' || user?.role === 'ADMIN';

  const [student, setStudent] = useState<StudentView | null>(null);
  const [lessons, setLessons] = useState<LessonView[]>([]);
  const [quranProgress, setQuranProgress] = useState<ProgressView[]>([]);
  const [notes, setNotes] = useState<NoteView[]>([]);
  const [tasks, setTasks] = useState<StudentTaskView[]>([]);
  const [activeTab, setActiveTab] = useState<'general' | 'quran' | 'notes'>('general');

  const [isLoading, setIsLoading] = useState(true);
  const loadId = useRef(0);
  const [error, setError] = useState<string | null>(null);

  // Modals
  const [isAddProgressOpen, setIsAddProgressOpen] = useState(false);
  const [selectedProgressEntry, setSelectedProgressEntry] = useState<ProgressView | null>(null);
  const [isAddNoteOpen, setIsAddNoteOpen] = useState(false);
  const [isChangeGroupOpen, setIsChangeGroupOpen] = useState(false);
  const [isEditStudentOpen, setIsEditStudentOpen] = useState(false);
  const [isAssignTaskOpen, setIsAssignTaskOpen] = useState(false);
  const [isPhotoOpen, setIsPhotoOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadData = useCallback(async () => {
    const requestId = ++loadId.current;
    setIsLoading(true);
    setError(null);
    try {
      const [studentData, lessonsData, progressData, tasksData, notesData] = await Promise.all([
        studentApi.getStudent(studentId),
        learningApi.getStudentLessons(studentId),
        learningApi.getStudentQuranProgress(studentId),
        learningApi.getStudentTasks(studentId),
        isStaff ? learningApi.getStudentNotes(studentId) : Promise.resolve([]),
      ]);
      if (loadId.current !== requestId) return;
      setStudent(studentData);
      setLessons(lessonsData);
      setQuranProgress(progressData);
      setTasks(tasksData);

      setNotes(notesData);
    } catch (err: unknown) {
      if (loadId.current !== requestId || isSessionOrAbortError(err)) return;
      const msg = err instanceof Error ? err.message : t.studentLoadError;
      setError(msg);
    } finally {
      if (loadId.current === requestId) setIsLoading(false);
    }
  }, [studentId, isStaff, t.studentLoadError]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => { if (active) return loadData(); });
    return () => { active = false; loadId.current += 1; };
  }, [loadData]);

  const refreshData = async <T,>(fetchData: () => Promise<T>, applyData: (data: T) => void) => {
    const requestId = loadId.current;
    setError(null);
    try {
      const data = await fetchData();
      if (loadId.current === requestId) applyData(data);
    } catch (err) {
      if (loadId.current !== requestId || isSessionOrAbortError(err)) return;
      setError(err instanceof Error ? err.message : t.studentLoadError);
    }
  };

  const refreshStudent = () => refreshData(() => studentApi.getStudent(studentId), setStudent);
  const refreshLearning = () => refreshData(
    () => Promise.all([learningApi.getStudentLessons(studentId), learningApi.getStudentQuranProgress(studentId)]),
    ([newLessons, newProgress]) => { setLessons(newLessons); setQuranProgress(newProgress); },
  );
  const refreshNotes = () => refreshData(() => learningApi.getStudentNotes(studentId), setNotes);
  const refreshTasks = () => refreshData(() => learningApi.getStudentTasks(studentId), setTasks);

  if (isLoading && student?.id !== studentId) {
    return (
      <div>
        <Header onBack={onBack} title={t.studentProfileTitle} />
        <LoadingSpinner message={t.studentLoadingMsg} fullScreen={true} />
      </div>
    );
  }

  if (!student || student.id !== studentId) {
    return (
      <div>
        <Header onBack={onBack} title={t.studentProfileTitle} />
        {error && <ErrorBanner message={error} />}
        <div style={{ padding: '24px', textAlign: 'center' }}>
          <p style={{ color: 'var(--color-text-muted)' }}>{t.studentNotFound}</p>
        </div>
      </div>
    );
  }

  // Calculate statistics
  const totalLessons = lessons.length;
  const completedLessons = lessons.filter((l) => l.status === 'COMPLETED').length;
  const partialLessons = lessons.filter((l) => l.status === 'PARTIAL').length;
  const attendanceRate =
    totalLessons > 0
      ? Math.round(((completedLessons + partialLessons * 0.5) / totalLessons) * 100)
      : 0;

  const initials = student.fullName
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div style={{ paddingBottom: '40px' }}>
      <Header
        onBack={onBack}
        title={t.studentProfileTitle}
        rightAction={
          isStaff ? (
            <button
              onClick={() => setIsChangeGroupOpen(true)}
              className="btn btn-secondary"
              style={{
                minHeight: '34px',
                padding: '4px 10px',
                fontSize: '13px',
                borderRadius: 'var(--radius-sm)',
                gap: '4px',
              }}
            >
              <IconEdit size={14} />
              <span>{t.edit}</span>
            </button>
          ) : undefined
        }
      />

      <div className="screen-body">
        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

        {/* Student Profile Card */}
        <div
          className="card"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
            marginBottom: '16px',
            padding: '18px',
          }}
        >
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              backgroundColor: 'var(--color-primary-light)',
              color: 'var(--color-primary)',
              fontSize: '20px',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '2px solid rgba(19, 78, 63, 0.2)',
              flexShrink: 0,
            }}
          >
            {student.hasPhoto ? <img src={studentApi.photoUrl(student.id)} alt={student.fullName} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} /> : initials}
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <h2
              style={{
                fontSize: '17px',
                fontWeight: 700,
                color: 'var(--color-text-primary)',
                marginBottom: '4px',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {student.fullName}
            </h2>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
              <span
                style={{
                  fontSize: '12px',
                  fontWeight: 600,
                  padding: '2px 8px',
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderRadius: 'var(--radius-sm)',
                  color: 'var(--color-text-secondary)',
                  border: '1px solid var(--color-border)',
                }}
              >
                {student.groupCode ? groupLabel(student.groupCode) : t.noGroupAssigned}
              </span>

              <span
                style={{
                  fontSize: '12px',
                  fontWeight: 600,
                  padding: '2px 8px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor:
                    student.status === 'ACTIVE'
                      ? 'var(--color-status-completed-bg)'
                      : 'var(--color-gold-light)',
                  color:
                    student.status === 'ACTIVE'
                      ? 'var(--color-status-completed)'
                      : 'var(--color-gold-dark)',
                  border: `1px solid ${
                    student.status === 'ACTIVE'
                      ? 'var(--color-status-completed-border)'
                      : 'var(--color-gold-border)'
                  }`,
                }}
              >
                {student.status === 'ACTIVE' ? t.activeStudentStatus : t.pendingStudentStatus}
              </span>
            </div>
          </div>
        </div>

        {isStaff && (
          <div style={{ marginBottom: '16px' }}>
            <div className="card" style={{ padding: '14px', marginBottom: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <strong style={{ fontSize: '14px' }}>{t.quranMemorizationProgress}</strong>
                <span style={{ fontSize: '13px', color: 'var(--color-primary)', fontWeight: 700 }}>
                  {student.memorizedJuz}/30 {t.paraUnit}
                </span>
              </div>
              <div style={{ height: '8px', background: 'var(--color-surface-subtle)', borderRadius: '8px', overflow: 'hidden' }}>
                <div style={{ width: `${(student.memorizedJuz / 30) * 100}%`, height: '100%', background: 'var(--color-primary)' }} />
              </div>
              <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '6px' }}>
                {t.paraRemaining} {30 - student.memorizedJuz} {t.paraUnit}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginTop: '14px' }}>
                <div><div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>Пысық</div><strong>{student.reinforcedJuz} пара</strong></div>
                <div><div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>Пысық емес</div><strong>{student.needsRevisionJuz} пара</strong></div>
                <div><div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>Мақсат</div><strong>{student.targetYears ?? '—'} жыл</strong></div>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
              <button className="btn btn-secondary" onClick={() => setIsPhotoOpen(true)}>Фото қосу</button>
              <button className="btn btn-secondary" onClick={() => setIsEditStudentOpen(true)}>{t.editNameProgress}</button>
              <button className="btn btn-secondary" onClick={() => setIsChangeGroupOpen(true)}>{t.changeGroup}</button>
              <button className="btn btn-primary" onClick={() => setIsAssignTaskOpen(true)}>{t.assignTask}</button>
              <button
                className="btn btn-danger"
                disabled={isDeleting}
                onClick={async () => {
                  setIsDeleting(true);
                  try {
                    await studentApi.deleteStudent(student.id);
                    onBack();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : t.deleteStudentError);
                    setIsDeleting(false);
                  }
                }}
              >
                {isDeleting ? t.loading : t.deleteStudentButton}
              </button>
            </div>
          </div>
        )}

        {/* Tab Navigation */}
        <div
          style={{
            display: 'flex',
            borderBottom: '1px solid var(--color-border)',
            marginBottom: '16px',
          }}
        >
          <button
            onClick={() => setActiveTab('general')}
            style={{
              flex: 1,
              padding: '10px 8px',
              background: 'transparent',
              border: 'none',
              borderBottom: `2.5px solid ${
                activeTab === 'general' ? 'var(--color-primary)' : 'transparent'
              }`,
              color: activeTab === 'general' ? 'var(--color-primary)' : 'var(--color-text-muted)',
              fontWeight: activeTab === 'general' ? 600 : 500,
              fontSize: '14px',
              cursor: 'pointer',
            }}
          >
            {t.generalTab}
          </button>

          <button
            onClick={() => setActiveTab('quran')}
            style={{
              flex: 1,
              padding: '10px 8px',
              background: 'transparent',
              border: 'none',
              borderBottom: `2.5px solid ${
                activeTab === 'quran' ? 'var(--color-primary)' : 'transparent'
              }`,
              color: activeTab === 'quran' ? 'var(--color-primary)' : 'var(--color-text-muted)',
              fontWeight: activeTab === 'quran' ? 600 : 500,
              fontSize: '14px',
              cursor: 'pointer',
            }}
          >
            {t.quranTab}
          </button>

          {isStaff && (
            <button
              onClick={() => setActiveTab('notes')}
              style={{
                flex: 1,
                padding: '10px 8px',
                background: 'transparent',
                border: 'none',
                borderBottom: `2.5px solid ${
                  activeTab === 'notes' ? 'var(--color-primary)' : 'transparent'
                }`,
                color: activeTab === 'notes' ? 'var(--color-primary)' : 'var(--color-text-muted)',
                fontWeight: activeTab === 'notes' ? 600 : 500,
                fontSize: '14px',
                cursor: 'pointer',
              }}
            >
              {t.notesTab} ({notes.length})
            </button>
          )}
        </div>

        {/* TAB 1: General (Жалпы) */}
        {activeTab === 'general' && (
          <div>
            {/* 3 Metric Cards */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '8px',
                marginBottom: '20px',
              }}
            >
              <div
                className="card"
                style={{ textAlign: 'center', padding: '12px 6px' }}
              >
                <div
                  style={{
                    fontSize: '20px',
                    fontWeight: 700,
                    color: 'var(--color-primary)',
                  }}
                >
                  {attendanceRate}%
                </div>
                <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>
                  {t.attendance}
                </div>
              </div>

              <div
                className="card"
                style={{ textAlign: 'center', padding: '12px 6px' }}
              >
                <div
                  style={{
                    fontSize: '20px',
                    fontWeight: 700,
                    color: 'var(--color-text-primary)',
                  }}
                >
                  {totalLessons}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>
                  {t.totalLessons}
                </div>
              </div>

              <div
                className="card"
                style={{ textAlign: 'center', padding: '12px 6px' }}
              >
                <div
                  style={{
                    fontSize: '20px',
                    fontWeight: 700,
                    color: 'var(--color-status-completed)',
                  }}
                >
                  {completedLessons}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>
                  {t.fullyCompleted}
                </div>
              </div>
            </div>

            {/* Teacher Note preview box (Teacher/Admin only) */}
            {isStaff && (
              <div
                style={{
                  backgroundColor: 'var(--color-gold-light)',
                  border: '1px solid var(--color-gold-border)',
                  borderRadius: 'var(--radius-md)',
                  padding: '14px 16px',
                  marginBottom: '20px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '6px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '13.5px',
                      fontWeight: 600,
                      color: 'var(--color-gold-dark)',
                    }}
                  >
                    <IconNote size={15} />
                    <span>{t.teacherNote}</span>
                  </div>
                  <button
                    onClick={() => setIsAddNoteOpen(true)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--color-primary)',
                      cursor: 'pointer',
                      padding: '2px',
                    }}
                    title={t.addNoteTitle}
                  >
                    <IconEdit size={16} />
                  </button>
                </div>

                {notes.length > 0 ? (
                  <p
                    style={{
                      fontSize: '13px',
                      color: '#4A3E1E',
                      lineHeight: 1.45,
                      margin: 0,
                    }}
                  >
                    {notes[0].text}
                  </p>
                ) : (
                  <p
                    style={{
                      fontSize: '12.5px',
                      color: 'var(--color-text-muted)',
                      fontStyle: 'italic',
                      margin: 0,
                    }}
                  >
                    {t.noNotesYet}
                  </p>
                )}
              </div>
            )}

            {isStaff && (
              <div style={{ marginBottom: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                  <h3 style={{ fontSize: '16px', margin: 0 }}>{t.personalTasks}</h3>
                  <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>{tasks.length} {t.taskCount}</span>
                </div>
                {tasks.length === 0 ? (
                  <div className="card" style={{ padding: '18px', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '13px' }}>{t.noTasksAssigned}</div>
                ) : tasks.map((task) => (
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
                <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                  {lessons.length} {t.lessonCount}
                </span>
              </div>

              {lessons.length === 0 ? (
                <div
                  style={{
                    padding: '24px',
                    textAlign: 'center',
                    color: 'var(--color-text-muted)',
                    backgroundColor: 'var(--color-surface)',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--color-border)',
                  }}
                >
                  {t.noLessonRecords}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {lessons.slice(0, 10).map((lesson) => (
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
                        <span style={{ fontSize: '13.5px', fontWeight: 500 }}>
                          {formatDate(lesson.date)}
                        </span>
                      </div>
                      <StatusBadge status={lesson.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: Quran Progress (Құран прогресі) */}
        {activeTab === 'quran' && (
          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '16px',
              }}
            >
              <h3 style={{ fontSize: '16px', fontWeight: 600, margin: 0 }}>
                {t.progressTitle}
              </h3>

              {isStaff && (
                <button
                  onClick={() => setIsAddProgressOpen(true)}
                  className="btn btn-primary"
                  style={{
                    minHeight: '36px',
                    padding: '6px 12px',
                    fontSize: '13px',
                    borderRadius: 'var(--radius-sm)',
                    gap: '4px',
                  }}
                >
                  <IconPlus size={14} />
                  <span>{t.addProgress}</span>
                </button>
              )}
            </div>

            {quranProgress.length === 0 ? (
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
                {t.noQuranRecords}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {quranProgress.map((entry) => {
                  const formatted = formatJournalEntry(entry);
                  const isHifz = entry.type === 'NEW_MEMORIZATION';

                  return (
                    <div
                      key={entry.id}
                      className="card"
                      onClick={() => {
                        setSelectedProgressEntry(entry);
                        setIsAddProgressOpen(true);
                      }}
                      style={{ padding: '14px 16px', cursor: 'pointer', transition: 'border-color 0.2s' }}
                      title="Өзгерту немесе өшіру үшін басыңыз"
                    >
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
                            backgroundColor:
                              formatted.variant === 'success'
                                ? 'var(--color-status-completed-bg)'
                                : formatted.variant === 'warning'
                                ? 'var(--color-status-partial-bg)'
                                : 'var(--color-status-absent-bg)',
                            color:
                              formatted.variant === 'success'
                                ? 'var(--color-status-completed)'
                                : formatted.variant === 'warning'
                                ? 'var(--color-status-partial)'
                                : 'var(--color-status-absent)',
                          }}
                        >
                          {formatted.statusText}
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
                        {formatted.pagesText}
                        {formatted.countText && (
                          <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--color-text-secondary)', marginLeft: '6px' }}>
                            ({formatted.countText})
                          </span>
                        )}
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
                            backgroundColor: isHifz ? '#f0fdf4' : '#f0f9ff',
                            color: isHifz ? '#15803d' : '#0284c7',
                            fontWeight: 600,
                            border: `1px solid ${isHifz ? '#bbf7d0' : '#bae6fd'}`,
                          }}
                        >
                          {isHifz ? 'ح ' + t.newMemorization : 'ت ' + t.revision}
                        </span>
                        {entry.juz && <span>{entry.juz}-{t.paraUnit}</span>}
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
        )}

        {/* TAB 3: Teacher Notes (Ұстаздың ескертпелері - Staff Only) */}
        {isStaff && activeTab === 'notes' && (
          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '16px',
              }}
            >
              <h3 style={{ fontSize: '16px', fontWeight: 600, margin: 0 }}>
                {t.notesTab}
              </h3>
              <button
                onClick={() => setIsAddNoteOpen(true)}
                className="btn btn-primary"
                style={{
                  minHeight: '36px',
                  padding: '6px 12px',
                  fontSize: '13px',
                  borderRadius: 'var(--radius-sm)',
                  gap: '4px',
                }}
              >
                <IconPlus size={14} />
                <span>{t.addNote}</span>
              </button>
            </div>

            {notes.length === 0 ? (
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
                {t.noPersonalNotes}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {notes.map((note) => (
                  <div key={note.id} className="card" style={{ padding: '14px 16px' }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '6px',
                      }}
                    >
                      <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                        {formatDate(note.createdAt)}
                      </span>
                      <span
                        style={{
                          fontSize: '11px',
                          color: 'var(--color-gold-dark)',
                          fontWeight: 600,
                        }}
                      >
                        {t.lockedTeacherNote}
                      </span>
                    </div>
                    <p
                      style={{
                        fontSize: '13.5px',
                        color: 'var(--color-text-primary)',
                        lineHeight: 1.5,
                        margin: 0,
                      }}
                    >
                      {note.text}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modals */}
      {isAddProgressOpen && student && (
        <JournalEntryModal
          isOpen={isAddProgressOpen}
          onClose={() => {
            setIsAddProgressOpen(false);
            setSelectedProgressEntry(null);
          }}
          student={student}
          date={selectedProgressEntry ? selectedProgressEntry.date : new Date().toISOString().split('T')[0]}
          initialType={selectedProgressEntry ? selectedProgressEntry.type : 'NEW_MEMORIZATION'}
          entry={selectedProgressEntry}
          onSuccess={refreshLearning}
        />
      )}

      {isAddNoteOpen && (
        <AddNoteModal
          isOpen={isAddNoteOpen}
          onClose={() => setIsAddNoteOpen(false)}
          studentId={student.id}
          studentName={student.fullName}
          onSuccess={refreshNotes}
        />
      )}

      {isChangeGroupOpen && (
        <ChangeGroupModal
          isOpen={isChangeGroupOpen}
          onClose={() => setIsChangeGroupOpen(false)}
          studentId={student.id}
          studentName={student.fullName}
          isPending={student.status === 'PENDING'}
          currentGroup={student.groupCode}
          onSuccess={refreshStudent}
        />
      )}

      {isEditStudentOpen && (
        <EditStudentModal isOpen={isEditStudentOpen} onClose={() => setIsEditStudentOpen(false)}
          studentId={student.id} initialName={student.fullName}
          initialMemorizedJuz={student.memorizedJuz} initialReinforcedJuz={student.reinforcedJuz}
          initialNeedsRevisionJuz={student.needsRevisionJuz} initialTargetYears={student.targetYears} onSuccess={refreshStudent} />
      )}

      {isPhotoOpen && <StudentPhotoModal isOpen={isPhotoOpen} onClose={() => setIsPhotoOpen(false)} studentId={student.id} onSuccess={refreshStudent} />}

      {isAssignTaskOpen && (
        <AssignTaskModal isOpen={isAssignTaskOpen} onClose={() => setIsAssignTaskOpen(false)}
          studentId={student.id} onSuccess={refreshTasks} />
      )}
    </div>
  );
};
