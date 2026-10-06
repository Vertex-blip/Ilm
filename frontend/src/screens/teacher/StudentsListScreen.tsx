import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../../context/useLanguage';
import { Header } from '../../components/common/Header';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Modal } from '../../components/common/Modal';
import { ChangeGroupModal } from '../../components/forms/ChangeGroupModal';
import { AddStudentModal } from '../../components/forms/AddStudentModal';
import { studentApi } from '../../api/students';
import { isSessionOrAbortError } from '../../api/sessionManager';
import type { StudentView } from '../../types/api';
import { IconChevronRight, IconPlus } from '../../components/common/Icons';
import { groupLabel } from '../../utils/groupLabels';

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

  // Approval & rejection modal state
  const [approvingStudent, setApprovingStudent] = useState<StudentView | null>(null);
  const [rejectingStudent, setRejectingStudent] = useState<StudentView | null>(null);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [isAddStudentOpen, setIsAddStudentOpen] = useState(false);

  const fetchStudents = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const list = await studentApi.getStudentsList();
      setStudents(list);
    } catch (err: unknown) {
      if (isSessionOrAbortError(err)) {
        return;
      }
      const msg = err instanceof Error ? err.message : t.studentsLoadError;
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [t.studentsLoadError]);

  const handleConfirmReject = async () => {
    if (!rejectingStudent) return;
    setIsActionLoading(true);
    try {
      await studentApi.deleteStudent(rejectingStudent.id);
      setStudents((list) => list.filter((student) => student.id !== rejectingStudent.id));
      setRejectingStudent(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t.rejectError);
    } finally {
      setIsActionLoading(false);
    }
  };

  useEffect(() => {
    void Promise.resolve().then(fetchStudents);
  }, [fetchStudents]);

  const activeStudents = students.filter((s) => s.status === 'ACTIVE');
  const pendingStudents = students.filter((s) => s.status === 'PENDING');

  const currentList = activeTab === 'active' ? activeStudents : pendingStudents;
  const filteredList = currentList.filter((s) =>
    s.fullName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div style={{ paddingBottom: '32px' }}>
      <Header title={t.students} rightAction={<button className="btn btn-primary" onClick={() => setIsAddStudentOpen(true)} style={{ minHeight: '36px', padding: '6px 10px', fontSize: '13px', gap: '4px' }}><IconPlus size={16} />Шәкірт қосу</button>} />

      <div className="screen-body">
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
              <div style={{ fontSize: '14px', fontWeight: 600 }}>{groupLabel('GROUP_1')}</div>
              <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                {activeStudents.filter((s) => s.groupCode === 'GROUP_1').length} {t.studentCount}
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
              <div style={{ fontSize: '14px', fontWeight: 600 }}>{groupLabel('GROUP_2')}</div>
              <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                {activeStudents.filter((s) => s.groupCode === 'GROUP_2').length} {t.studentCount}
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
            placeholder={t.searchStudentPlaceholder}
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
            {t.activeTab} ({activeStudents.length})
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
            <span>{t.pendingTab}</span>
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
        {isLoading && students.length === 0 ? (
          <LoadingSpinner message={t.studentsLoadingMsg} />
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
              ? t.activeStudentsEmpty
              : t.pendingStudentsEmpty}
          </div>
        ) : (
          <div className="students-list-grid">
            {filteredList.map((student) => {
              const initials = student.fullName
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')
                .toUpperCase();

              if (student.status === 'PENDING') {
                return (
                  <div
                    key={student.id}
                    className="card"
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px',
                      padding: '14px 16px',
                    }}
                  >
                    {/* Top: Avatar, Name, Email */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                      <div
                        style={{
                          width: '42px',
                          height: '42px',
                          borderRadius: '50%',
                          backgroundColor: 'var(--color-primary-light)',
                          border: '1px solid var(--color-border)',
                          color: 'var(--color-primary)',
                          fontSize: '14px',
                          fontWeight: 700,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {student.hasPhoto ? <img src={studentApi.photoUrl(student.id)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} /> : initials}
                      </div>

                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            fontSize: '15px',
                            fontWeight: 700,
                            color: 'var(--color-text-primary)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {student.fullName}
                        </div>
                        <div
                          style={{
                            fontSize: '12.5px',
                            color: 'var(--color-text-muted)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          <span style={{ color: 'var(--color-gold-dark)', fontWeight: 600 }}>
                            {t.pendingTab || 'Күтуде'}
                          </span>
                          {student.email.endsWith('@ilm.invalid') ? '' : ` • ${student.email}`}
                        </div>
                      </div>
                    </div>

                    {/* Action Buttons: Отклонить & Подтвердить (50% / 50% grid, no overflow, touch-friendly) */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '8px',
                        paddingTop: '8px',
                        borderTop: '1px solid var(--color-border-subtle)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setRejectingStudent(student)}
                        className="btn btn-secondary"
                        style={{
                          minHeight: '38px',
                          padding: '6px 12px',
                          fontSize: '13px',
                          color: 'var(--color-status-absent)',
                          borderColor: 'var(--color-status-absent-border)',
                        }}
                      >
                        {t.rejectButton}
                      </button>
                      <button
                        type="button"
                        onClick={() => setApprovingStudent(student)}
                        className="btn btn-primary"
                        style={{
                          minHeight: '38px',
                          padding: '6px 12px',
                          fontSize: '13px',
                          fontWeight: 600,
                        }}
                      >
                        {t.approveButton}
                      </button>
                    </div>
                  </div>
                );
              }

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
                    gap: '12px',
                  }}
                  onClick={() => onSelectStudent(student.id)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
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
                      {student.hasPhoto ? <img src={studentApi.photoUrl(student.id)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} /> : initials}
                    </div>

                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontSize: '15px',
                          fontWeight: 600,
                          color: 'var(--color-text-primary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {student.fullName}
                      </div>
                      <div
                        style={{
                          fontSize: '12px',
                          color: 'var(--color-text-muted)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {student.groupCode ? groupLabel(student.groupCode) : t.noGroup}
                        {student.email.endsWith('@ilm.invalid') ? '' : ` • ${student.email}`}
                      </div>
                    </div>
                  </div>

                  <span style={{ flexShrink: 0, display: 'flex', alignItems: 'center' }}>
                    <IconChevronRight size={18} color="var(--color-text-muted)" />
                  </span>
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

      {/* Rejection Confirmation Modal */}
      {rejectingStudent && (
        <Modal
          isOpen={Boolean(rejectingStudent)}
          onClose={() => setRejectingStudent(null)}
          title={t.rejectButton}
        >
          <div style={{ fontSize: '15px', color: 'var(--color-text-primary)', marginBottom: '18px', lineHeight: 1.5 }}>
            <strong>{rejectingStudent.fullName}</strong> {t.rejectConfirm}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <button
              type="button"
              onClick={() => setRejectingStudent(null)}
              className="btn btn-secondary"
              disabled={isActionLoading}
            >
              {t.cancel}
            </button>
            <button
              type="button"
              onClick={handleConfirmReject}
              className="btn btn-danger"
              disabled={isActionLoading}
            >
              {isActionLoading ? t.loading : t.rejectButton}
            </button>
          </div>
        </Modal>
      )}
      <AddStudentModal isOpen={isAddStudentOpen} onClose={() => setIsAddStudentOpen(false)} onSuccess={fetchStudents} />
    </div>
  );
};
