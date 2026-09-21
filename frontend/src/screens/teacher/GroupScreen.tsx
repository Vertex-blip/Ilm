import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { Header } from '../../components/common/Header';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { LessonMarker } from '../../components/forms/LessonMarker';
import { studentApi } from '../../api/students';
import { learningApi } from '../../api/learning';
import type { StudentView, LessonStatus } from '../../types/api';
import { IconCalendar, IconCheck } from '../../components/common/Icons';

interface GroupScreenProps {
  groupCode: 'GROUP_1' | 'GROUP_2';
  onBack: () => void;
  onSelectStudent: (studentId: number) => void;
}

export const GroupScreen: React.FC<GroupScreenProps> = ({
  groupCode,
  onBack,
  onSelectStudent,
}) => {
  const { language } = useLanguage();

  // Date selection in YYYY-MM-DD
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    return new Date().toISOString().split('T')[0];
  });

  const [students, setStudents] = useState<StudentView[]>([]);
  // Map of studentId -> LessonStatus for the selected date
  const [lessonStatuses, setLessonStatuses] = useState<Record<number, LessonStatus>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch students of this group
  const loadGroupData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const allStudents = await studentApi.getStudentsList();
      const filtered = allStudents.filter(
        (s) => s.groupCode === groupCode && s.status === 'ACTIVE'
      );
      setStudents(filtered);

      // Load existing lesson marks for these students for selectedDate
      const statusMap: Record<number, LessonStatus> = {};
      await Promise.all(
        filtered.map(async (student) => {
          try {
            const lessons = await learningApi.getStudentLessons(student.id);
            const found = lessons.find((l) => l.date === selectedDate);
            if (found) {
              statusMap[student.id] = found.status;
            }
          } catch {
            // Ignore individual fetch errors
          }
        })
      );
      setLessonStatuses(statusMap);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Деректер жүктелмеді';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [groupCode, selectedDate]);

  useEffect(() => {
    loadGroupData();
  }, [loadGroupData]);

  // Fast 1-tap status change
  const handleStatusChange = async (studentId: number, status: LessonStatus) => {
    // Optimistic update
    const previous = lessonStatuses[studentId];
    setLessonStatuses((prev) => ({ ...prev, [studentId]: status }));

    try {
      await learningApi.saveLesson(studentId, selectedDate, { status });
    } catch (err: unknown) {
      // Revert optimistic update on failure
      setLessonStatuses((prev) => {
        const next = { ...prev };
        if (previous) {
          next[studentId] = previous;
        } else {
          delete next[studentId];
        }
        return next;
      });
      const msg = err instanceof Error ? err.message : 'Сабақ мәртебесі сақталмады';
      setError(msg);
    }
  };

  // Convenience: Mark all remaining as COMPLETED
  const handleMarkAllCompleted = async () => {
    const promises = students.map(async (student) => {
      if (lessonStatuses[student.id] !== 'COMPLETED') {
        setLessonStatuses((prev) => ({ ...prev, [student.id]: 'COMPLETED' }));
        return learningApi.saveLesson(student.id, selectedDate, { status: 'COMPLETED' });
      }
    });

    try {
      await Promise.all(promises);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Кейбір сабақтар сақталмады';
      setError(msg);
    }
  };

  // Format date for display
  const dateObj = new Date(selectedDate);
  const formattedDate = new Intl.DateTimeFormat(language === 'kk' ? 'kk-KZ' : 'ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(dateObj);

  // Filter students by search
  const visibleStudents = students.filter((s) =>
    s.fullName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div style={{ paddingBottom: '32px' }}>
      <Header
        title={groupCode}
        subtitle={`${students.length} студент`}
        onBack={onBack}
      />

      <div style={{ padding: '16px' }}>
        {/* Date Selector bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 14px',
            backgroundColor: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            marginBottom: '14px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <IconCalendar size={18} color="var(--color-primary)" />
            <span style={{ fontSize: '14px', fontWeight: 600 }}>{formattedDate}</span>
          </div>

          <input
            type="date"
            value={selectedDate}
            max={new Date().toISOString().split('T')[0]}
            onChange={(e) => setSelectedDate(e.target.value)}
            style={{
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-sm)',
              padding: '4px 8px',
              fontSize: '13px',
              backgroundColor: 'var(--color-surface-subtle)',
              color: 'var(--color-text-primary)',
              cursor: 'pointer',
            }}
          />
        </div>

        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

        {/* Quick batch action */}
        {students.length > 0 && !isLoading && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '14px',
            }}
          >
            <input
              type="text"
              placeholder="Студентті іздеу..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                padding: '8px 12px',
                fontSize: '13.5px',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-surface)',
                width: '60%',
              }}
            />
            <button
              onClick={handleMarkAllCompleted}
              className="btn btn-secondary"
              style={{
                minHeight: '36px',
                padding: '6px 10px',
                fontSize: '12px',
                borderRadius: 'var(--radius-sm)',
                gap: '4px',
              }}
              title="Барлық студентке 'Толық' қою"
            >
              <IconCheck size={14} color="var(--color-status-completed)" />
              <span>Барлығы қатысты</span>
            </button>
          </div>
        )}

        {/* Students Table / List Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 12px',
            fontSize: '12.5px',
            fontWeight: 600,
            color: 'var(--color-text-muted)',
            borderBottom: '1px solid var(--color-border)',
          }}
        >
          <span>Студент</span>
          <span>Бүгінгі сабақ</span>
        </div>

        {/* Loading / List Content */}
        {isLoading ? (
          <LoadingSpinner message="Студенттер тізімі жүктелуде..." />
        ) : visibleStudents.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '36px 16px',
              color: 'var(--color-text-muted)',
            }}
          >
            {students.length === 0
              ? 'Бұл топта әзірге белсенді студенттер жоқ'
              : 'Сәйкес келетін студент табылмады'}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
            {visibleStudents.map((student) => {
              const initials = student.fullName
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')
                .toUpperCase();

              const currentStatus = lessonStatuses[student.id];

              return (
                <div
                  key={student.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    backgroundColor: 'var(--color-surface)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-md)',
                    boxShadow: 'var(--shadow-sm)',
                  }}
                >
                  {/* Left: Initials + Name (Clickable to open profile) */}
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
                        width: '36px',
                        height: '36px',
                        borderRadius: '50%',
                        backgroundColor: 'var(--color-surface-subtle)',
                        border: '1px solid var(--color-border)',
                        color: 'var(--color-text-secondary)',
                        fontSize: '13px',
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
                          fontWeight: 600,
                          color: 'var(--color-text-primary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {student.fullName}
                      </div>
                    </div>
                  </div>

                  {/* Right: Fast 1-tap Lesson Marker */}
                  <div style={{ flexShrink: 0, marginLeft: '8px' }}>
                    <LessonMarker
                      currentStatus={currentStatus}
                      onSelectStatus={(status) => handleStatusChange(student.id, status)}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
