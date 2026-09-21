import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { learningApi } from '../../api/learning';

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
      const msg = err instanceof Error ? err.message : 'Ескертпе сақталмады';
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Ұстаз ескертпесі">
      <div style={{ marginBottom: '12px', fontSize: '13px', color: 'var(--color-text-secondary)' }}>
        Студент: <strong>{studentName}</strong>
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
        🔒 Бұл ескертпе тек ұстаздар мен әкімшілікке көрінеді. Студент бұл жазбаны көре алмайды.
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
          <label className="form-label">Ескертпе мәтіні</label>
          <textarea
            className="form-input"
            rows={4}
            placeholder="Студенттің оқу үлгерімі, тәртібі немесе назар аударатын тұстары туралы жазыңыз..."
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
            Болдырмау
          </button>
          <button
            type="submit"
            disabled={isSubmitting || !text.trim()}
            className="btn btn-primary"
            style={{ flex: 2 }}
          >
            {isSubmitting ? 'Сақталуда...' : 'Ескертпені сақтау'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
