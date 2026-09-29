import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { studentApi } from '../../api/students';
import { useLanguage } from '../../context/useLanguage';
import { groupLabel } from '../../utils/groupLabels';

interface ChangeGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentId: number;
  studentName: string;
  isPending: boolean;
  currentGroup: 'GROUP_1' | 'GROUP_2' | null;
  onSuccess: () => void;
}

export const ChangeGroupModal: React.FC<ChangeGroupModalProps> = ({
  isOpen,
  onClose,
  studentId,
  studentName,
  isPending,
  currentGroup,
  onSuccess,
}) => {
  const { t } = useLanguage();
  const [selectedGroup, setSelectedGroup] = useState<'GROUP_1' | 'GROUP_2'>(
    currentGroup || 'GROUP_1'
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      if (isPending) {
        await studentApi.approveStudent(studentId, selectedGroup);
      } else {
        await studentApi.changeGroup(studentId, selectedGroup);
      }
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t.errorGeneric;
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isPending ? t.approve : t.changeGroup}
    >
      <div style={{ marginBottom: '14px', fontSize: '14px', color: 'var(--color-text-secondary)' }}>
        {t.studentLabel}: <strong>{studentName}</strong>
      </div>

      {error && (
        <div
          style={{
            padding: '8px 12px',
            backgroundColor: 'var(--color-status-absent-bg)',
            color: 'var(--color-status-absent)',
            borderRadius: 'var(--radius-sm)',
            fontSize: '13px',
            marginBottom: '12px',
          }}
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label">{t.selectGroup}:</label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <button
              type="button"
              onClick={() => setSelectedGroup('GROUP_1')}
              className={`btn ${selectedGroup === 'GROUP_1' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ minHeight: '48px', fontSize: '15px' }}
            >
              {groupLabel('GROUP_1')}
            </button>
            <button
              type="button"
              onClick={() => setSelectedGroup('GROUP_2')}
              className={`btn ${selectedGroup === 'GROUP_2' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ minHeight: '48px', fontSize: '15px' }}
            >
              {groupLabel('GROUP_2')}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-secondary"
            style={{ flex: 1 }}
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="btn btn-primary"
            style={{ flex: 2 }}
          >
            {isSubmitting ? t.loading : isPending ? t.approveButton : t.save}
          </button>
        </div>
      </form>
    </Modal>
  );
};
