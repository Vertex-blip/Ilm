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
  initialReinforcedJuz: number;
  initialNeedsRevisionJuz: number;
  initialTargetYears: number | null;
  onSuccess: () => void;
}

export const EditStudentModal: React.FC<Props> = ({
  isOpen, onClose, studentId, initialName, initialMemorizedJuz, initialReinforcedJuz, initialNeedsRevisionJuz, initialTargetYears, onSuccess,
}) => {
  const { t } = useLanguage();
  const [fullName, setFullName] = useState(initialName);
  const [memorizedJuz, setMemorizedJuz] = useState(initialMemorizedJuz);
  const [reinforcedJuz, setReinforcedJuz] = useState(initialReinforcedJuz);
  const [needsRevisionJuz, setNeedsRevisionJuz] = useState(initialNeedsRevisionJuz);
  const [targetYears, setTargetYears] = useState(initialTargetYears ?? 3);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (reinforcedJuz + needsRevisionJuz > memorizedJuz) {
      setError('Пысық және пысық емес паралар саны жалпы білген парадан аспауы керек.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await studentApi.editStudent(studentId, { fullName: fullName.trim(), memorizedJuz, reinforcedJuz, needsRevisionJuz, targetYears });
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
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <div className="form-group">
            <label className="form-label">Пысық, пара</label>
            <input className="form-input" type="number" min={0} max={30} value={reinforcedJuz} onFocus={(e) => { if (e.currentTarget.value === '0') e.currentTarget.value = ''; }} onChange={(e) => setReinforcedJuz(Number(e.target.value))} required />
          </div>
          <div className="form-group">
            <label className="form-label">Пысық емес, пара</label>
            <input className="form-input" type="number" min={0} max={30} value={needsRevisionJuz} onFocus={(e) => { if (e.currentTarget.value === '0') e.currentTarget.value = ''; }} onChange={(e) => setNeedsRevisionJuz(Number(e.target.value))} required />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label className="form-label">Бітіру мақсаты, жыл</label>
            <input className="form-input" type="number" min={1} max={20} value={targetYears} onFocus={(e) => e.currentTarget.select()} onChange={(e) => setTargetYears(Number(e.target.value))} required />
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">{t.quranMemorizationProgress}</label>
          <input className="form-input" type="number" min={0} max={30} value={memorizedJuz}
            onFocus={(e) => { if (e.currentTarget.value === '0') e.currentTarget.value = ''; }} onChange={(e) => setMemorizedJuz(Number(e.target.value))} required />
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
