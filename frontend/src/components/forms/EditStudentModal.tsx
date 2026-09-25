import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { studentApi } from '../../api/students';
import { useLanguage } from '../../context/LanguageContext';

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
  const { t } = useLanguage();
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
      setError(err instanceof Error ? err.message : t.errorGeneric);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t.editNameProgress}>
      {error && <p style={{ color: 'var(--color-status-absent)', fontSize: '13px' }}>{error}</p>}
      <form onSubmit={submit}>
        <div className="form-group">
          <label className="form-label">{t.fullName}</label>
          <input className="form-input" value={fullName} minLength={2} maxLength={160}
            onChange={(e) => setFullName(e.target.value)} required />
        </div>
        <div className="form-group">
          <label className="form-label">{t.quranMemorizationProgress}</label>
          <input className="form-input" type="number" min={0} max={30} value={memorizedJuz}
            onChange={(e) => setMemorizedJuz(Number(e.target.value))} required />
          <span className="form-hint">{t.paraRemaining} {30 - memorizedJuz} {t.paraUnit}</span>
        </div>
        <div style={{ display: 'flex', gap: '10px', marginTop: '18px' }}>
          <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={onClose}>{t.cancel}</button>
          <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={saving || fullName.trim().length < 2}>
            {saving ? t.loading : t.save}
          </button>
        </div>
      </form>
    </Modal>
  );
};
