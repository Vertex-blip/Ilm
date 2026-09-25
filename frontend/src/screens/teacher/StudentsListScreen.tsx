import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { Header } from '../../components/common/Header';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { ChangeGroupModal } from '../../components/forms/ChangeGroupModal';
import { studentApi } from '../../api/students';
import type { StudentView } from '../../types/api';
import { IconChevronRight } from '../../components/common/Icons';

interface StudentsListScreenProps {
  assignedGroups: Array<'GROUP_1' | 'GROUP_2'>;
  onSelectStudent: (studentId: number) => void;
  onOpenGroup: (groupCode: 'GROUP_1' | 'GROUP_2') => void;
}

export const StudentsListScreen: React.FC<StudentsListScreenProps> = ({
  onSelectStudent,
  onOpenGroup,
}) => {
  const { t } = useLanguage();

  const [students, setStudents] = useState<StudentView[]>([]);
  const [activeTab, setActiveTab] = useState<'active' | 'pending'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Approval modal state
  const [approvingStudent, setApprovingStudent] = useState<StudentView | null>(null);

  const fetchStudents = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const list = await studentApi.getStudentsList();
      setStudents(list);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Студенттер тізімі жүктелмеді';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  const activeStudents = students.filter((s) => s.status === 'ACTIVE');
  const pendingStudents = students.filter((s) => s.status === 'PENDING');

  const currentList = activeTab === 'active' ? activeStudents : pendingStudents;
  const filteredList = currentList.filter((s) =>
    s.fullName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div style={{ paddingBottom: '32px' }}>
      <Header title={t.students} />

      <div style={{ padding: '16px' }}>
        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

        {/* Group Quick Filter / Link */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '10px',
            marginBottom: '16px',
          }}
        >
          <button
            onClick={() => onOpenGroup('GROUP_1')}
            className="card"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 14px',
              cursor: 'pointer',
              textAlign: 'left',
              border: '1px solid var(--color-border)',
            }}
          >
            <div>
              <div style={{ fontSize: '14px', fontWeight: 600 }}>GROUP_1</div>
              <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                {activeStudents.filter((s) => s.groupCode === 'GROUP_1').length} студент
              </div>
            </div>
            <IconChevronRight size={16} color="var(--color-text-muted)" />
          </button>

          <button
            onClick={() => onOpenGroup('GROUP_2')}
            className="card"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 14px',
              cursor: 'pointer',
              textAlign: 'left',
              border: '1px solid var(--color-border)',
            }}
          >
            <div>
              <div style={{ fontSize: '14px', fontWeight: 600 }}>GROUP_2</div>
              <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                {activeStudents.filter((s) => s.groupCode === 'GROUP_2').length} студент
              </div>
            </div>
            <IconChevronRight size={16} color="var(--color-text-muted)" />
          </button>
        </div>

        {/* Search Bar */}
        <div style={{ marginBottom: '14px' }}>
          <input
            type="text"
            className="form-input"
            placeholder="Студентті аты-жөні бойынша іздеу..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Tabs: Active vs Pending */}
        <div
          style={{
            display: 'flex',
            borderBottom: '1px solid var(--color-border)',
            marginBottom: '16px',
          }}
        >
          <button
            onClick={() => setActiveTab('active')}
            style={{
              flex: 1,
              padding: '10px',
              background: 'transparent',
              border: 'none',
              borderBottom: `2.5px solid ${
                activeTab === 'active' ? 'var(--color-primary)' : 'transparent'
              }`,
              color: activeTab === 'active' ? 'var(--color-primary)' : 'var(--color-text-muted)',
              fontWeight: activeTab === 'active' ? 600 : 500,
              fontSize: '14px',
              cursor: 'pointer',
            }}
          >
            Белсенділер ({activeStudents.length})
          </button>

          <button
            onClick={() => setActiveTab('pending')}
            style={{
              flex: 1,
              padding: '10px',
              background: 'transparent',
              border: 'none',
              borderBottom: `2.5px solid ${
                activeTab === 'pending' ? 'var(--color-primary)' : 'transparent'
              }`,
              color: activeTab === 'pending' ? 'var(--color-primary)' : 'var(--color-text-muted)',
              fontWeight: activeTab === 'pending' ? 600 : 500,
              fontSize: '14px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            <span>Күтудегілер</span>
            {pendingStudents.length > 0 && (
              <span
                style={{
                  backgroundColor: 'var(--color-gold)',
                  color: '#FFFFFF',
                  borderRadius: '10px',
                  padding: '1px 6px',
                  fontSize: '11px',
                  fontWeight: 700,
                }}
              >
                {pendingStudents.length}
              </span>
            )}
          </button>
        </div>

        {/* List Content */}
        {isLoading ? (
          <LoadingSpinner message="Студенттер тізімі жүктелуде..." />
        ) : filteredList.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '36px 16px',
              color: 'var(--color-text-muted)',
              backgroundColor: 'var(--color-surface)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border)',
            }}
          >
            {activeTab === 'active'
              ? 'Белсенді студенттер табылмады'
              : 'Күтудегі тіркелу өтініштері жоқ'}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {filteredList.map((student) => {
              const initials = student.fullName
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')
                .toUpperCase();

              return (
                <div
                  key={student.id}
                  className="card"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 14px',
                    cursor: 'pointer',
                  }}
                  onClick={() => onSelectStudent(student.id)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div
                      style={{
                        width: '40px',
                        height: '40px',
                        borderRadius: '50%',
                        backgroundColor: 'var(--color-surface-subtle)',
                        border: '1px solid var(--color-border)',
                        color: 'var(--color-text-secondary)',
                        fontSize: '14px',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {initials}
                    </div>

                    <div>
                      <div
                        style={{
                          fontSize: '15px',
                          fontWeight: 600,
                          color: 'var(--color-text-primary)',
                        }}
                      >
                        {student.fullName}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                        {student.groupCode || 'Топсыз'}{student.email.endsWith('@ilm.invalid') ? '' : ` • ${student.email}`}
                      </div>
                    </div>
                  </div>

                  {student.status === 'PENDING' ? (
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          if (!window.confirm(`${student.fullName} өтінішін қабылдамай, жою керек пе?`)) return;
                          try { await studentApi.deleteStudent(student.id); await fetchStudents(); }
                          catch (err) { setError(err instanceof Error ? err.message : 'Өтініш жойылмады'); }
                        }}
                        className="btn btn-secondary"
                        style={{ minHeight: '34px', padding: '4px 10px', fontSize: '12px' }}
                      >
                        Қабылдамау
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); setApprovingStudent(student); }}
                        className="btn btn-primary"
                        style={{ minHeight: '34px', padding: '4px 12px', fontSize: '12.5px' }}
                      >
                        Растау
                      </button>
                    </div>
                  ) : (
                    <IconChevronRight size={18} color="var(--color-text-muted)" />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Approval Modal */}
      {approvingStudent && (
        <ChangeGroupModal
          isOpen={Boolean(approvingStudent)}
          onClose={() => setApprovingStudent(null)}
          studentId={approvingStudent.id}
          studentName={approvingStudent.fullName}
          isPending={true}
          currentGroup={null}
          onSuccess={fetchStudents}
        />
      )}
    </div>
  );
};
