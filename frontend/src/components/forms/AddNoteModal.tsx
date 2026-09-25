import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { learningApi } from '../../api/learning';
import { useLanguage } from '../../context/LanguageContext';

interface AddNoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentId: number;
  studentName: string;
  onSuccess: () => void;
}

export const AddNoteModal: React.FC<AddNoteModalProps> = ({
  isOpen,
  onClose,
  studentId,
  studentName,
  onSuccess,
}) => {
  const { t } = useLanguage();
  const [text, setText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;

    setError(null);
    setIsSubmitting(true);
    try {
      await learningApi.createStudentNote(studentId, { text: text.trim() });
      setText('');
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
    <Modal isOpen={isOpen} onClose={onClose} title={t.addNoteTitle}>
      <div style={{ marginBottom: '12px', fontSize: '13px', color: 'var(--color-text-secondary)' }}>
        {t.studentLabel}: <strong>{studentName}</strong>
      </div>

      <div
        style={{
          padding: '8px 12px',
          backgroundColor: 'var(--color-gold-light)',
          border: '1px solid var(--color-gold-border)',
          borderRadius: 'var(--radius-sm)',
          fontSize: '12px',
          color: 'var(--color-gold-dark)',
          marginBottom: '14px',
        }}
      >
        {t.lockedTeacherNote}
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
          <label className="form-label">{t.notesTab}</label>
          <textarea
            className="form-input"
            rows={4}
            placeholder={t.noteOptional}
            value={text}
            onChange={(e) => setText(e.target.value)}
            required
            autoFocus
          />
        </div>

        <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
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
            disabled={isSubmitting || !text.trim()}
            className="btn btn-primary"
            style={{ flex: 2 }}
          >
            {isSubmitting ? t.loading : t.save}
          </button>
        </div>
      </form>
    </Modal>
  );
};
