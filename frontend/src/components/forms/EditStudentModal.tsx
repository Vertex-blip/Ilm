import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { studentApi } from '../../api/students';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  studentId: number;
  initialName: string;
  initialMemorizedJuz: number;
  onSuccess: () => void;
}

export const EditStudentModal: React.FC<Props> = ({
  isOpen, onClose, studentId, initialName, initialMemorizedJuz, onSuccess,
}) => {
  const [fullName, setFullName] = useState(initialName);
  const [memorizedJuz, setMemorizedJuz] = useState(initialMemorizedJuz);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await studentApi.editStudent(studentId, { fullName: fullName.trim(), memorizedJuz });
      await onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Өзгерістер сақталмады');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Шәкірт деректерін өзгерту">
      {error && <p style={{ color: 'var(--color-status-absent)', fontSize: '13px' }}>{error}</p>}
      <form onSubmit={submit}>
        <div className="form-group">
          <label className="form-label">Аты-жөні</label>
          <input className="form-input" value={fullName} minLength={2} maxLength={160}
            onChange={(e) => setFullName(e.target.value)} required />
        </div>
        <div className="form-group">
          <label className="form-label">Жаттаған пара саны (30-дан)</label>
          <input className="form-input" type="number" min={0} max={30} value={memorizedJuz}
            onChange={(e) => setMemorizedJuz(Number(e.target.value))} required />
          <span className="form-hint">Қалғаны: {30 - memorizedJuz} пара</span>
        </div>
        <div style={{ display: 'flex', gap: '10px', marginTop: '18px' }}>
          <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={onClose}>Болдырмау</button>
          <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={saving || fullName.trim().length < 2}>
            {saving ? 'Сақталуда...' : 'Сақтау'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
