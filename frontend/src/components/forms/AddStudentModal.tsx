import React, { useState } from 'react';
import { studentApi } from '../../api/students';
import { Modal } from '../common/Modal';
import { groupLabel } from '../../utils/groupLabels';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => Promise<void> | void;
}

export const AddStudentModal: React.FC<Props> = ({ isOpen, onClose, onSuccess }) => {
  const [fullName, setFullName] = useState('');
  const [groupCode, setGroupCode] = useState<'GROUP_1' | 'GROUP_2'>('GROUP_1');
  const [memorizedJuz, setMemorizedJuz] = useState(0);
  const [reinforcedJuz, setReinforcedJuz] = useState(0);
  const [needsRevisionJuz, setNeedsRevisionJuz] = useState(0);
  const [targetYears, setTargetYears] = useState(3);
  const [photo, setPhoto] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (reinforcedJuz + needsRevisionJuz > memorizedJuz) {
      return setError('Пысық және пысық емес паралар саны жалпы білген парадан аспауы керек.');
    }
    setSaving(true);
    setError(null);
    try {
      const student = await studentApi.createStudent({
        fullName: fullName.trim(), groupCode, memorizedJuz, reinforcedJuz, needsRevisionJuz, targetYears,
      });
      if (photo) await studentApi.uploadPhoto(student.id, photo);
      await onSuccess();
      onClose();
      setFullName('');
      setPhoto(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Шәкіртті қосу мүмкін болмады.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Шәкірт қосу">
      {error && <p style={{ color: 'var(--color-status-absent)', fontSize: '13px' }}>{error}</p>}
      <form onSubmit={submit}>
        <div className="form-group">
          <label className="form-label">Шәкірттің аты-жөні</label>
          <input className="form-input" value={fullName} onChange={(e) => setFullName(e.target.value)} minLength={2} maxLength={160} required />
        </div>
        <div className="form-group">
          <label className="form-label">Топ</label>
          <select className="form-input" value={groupCode} onChange={(e) => setGroupCode(e.target.value as 'GROUP_1' | 'GROUP_2')}>
            <option value="GROUP_1">{groupLabel('GROUP_1')}</option>
            <option value="GROUP_2">{groupLabel('GROUP_2')}</option>
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">Фото (JPEG, PNG немесе WebP, 2 МБ-қа дейін)</label>
          <input className="form-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <div className="form-group"><label className="form-label">Білетіні, пара</label><input className="form-input" type="number" min={0} max={30} value={memorizedJuz} onFocus={(e) => { if (e.currentTarget.value === '0') e.currentTarget.value = ''; }} onChange={(e) => setMemorizedJuz(Number(e.target.value))} required /></div>
          <div className="form-group"><label className="form-label">Пысық, пара</label><input className="form-input" type="number" min={0} max={30} value={reinforcedJuz} onFocus={(e) => { if (e.currentTarget.value === '0') e.currentTarget.value = ''; }} onChange={(e) => setReinforcedJuz(Number(e.target.value))} required /></div>
          <div className="form-group"><label className="form-label">Пысық емес, пара</label><input className="form-input" type="number" min={0} max={30} value={needsRevisionJuz} onFocus={(e) => { if (e.currentTarget.value === '0') e.currentTarget.value = ''; }} onChange={(e) => setNeedsRevisionJuz(Number(e.target.value))} required /></div>
          <div className="form-group"><label className="form-label">Бітіру мақсаты, жыл</label><input className="form-input" type="number" min={1} max={20} value={targetYears} onFocus={(e) => e.currentTarget.select()} onChange={(e) => setTargetYears(Number(e.target.value))} required /></div>
        </div>
        <div style={{ display: 'flex', gap: '10px', marginTop: '18px' }}>
          <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={onClose} disabled={saving}>Бас тарту</button>
          <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={saving || fullName.trim().length < 2}>{saving ? 'Сақталуда...' : 'Шәкірт қосу'}</button>
        </div>
      </form>
    </Modal>
  );
};
