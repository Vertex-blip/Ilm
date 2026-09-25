import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { learningApi } from '../../api/learning';
import type { ProgressType } from '../../types/api';

interface Props { isOpen: boolean; onClose: () => void; studentId: number; onSuccess: () => void; }

export const AssignTaskModal: React.FC<Props> = ({ isOpen, onClose, studentId, onSuccess }) => {
  const [type, setType] = useState<ProgressType>('NEW_MEMORIZATION');
  const [pageFrom, setPageFrom] = useState(1);
  const [pageTo, setPageTo] = useState(1);
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (pageFrom > pageTo) { setError('Бастапқы бет соңғы беттен аспауы керек'); return; }
    setSaving(true); setError(null);
    try {
      await learningApi.createStudentTask(studentId, { type, pageFrom, pageTo, dueDate, note: note.trim() || null });
      await onSuccess(); onClose();
    } catch (err) { setError(err instanceof Error ? err.message : 'Тапсырма сақталмады'); }
    finally { setSaving(false); }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Жеке тапсырма беру">
      {error && <p style={{ color: 'var(--color-status-absent)', fontSize: '13px' }}>{error}</p>}
      <form onSubmit={submit}>
        <div className="form-group"><label className="form-label">Тапсырма түрі</label>
          <select className="form-input" value={type} onChange={(e) => setType(e.target.value as ProgressType)}>
            <option value="NEW_MEMORIZATION">Жаңа жаттау</option><option value="REVISION">Қайталау</option>
          </select>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <div className="form-group"><label className="form-label">Қай беттен</label><input className="form-input" type="number" min={1} max={604} value={pageFrom} onChange={(e) => setPageFrom(Number(e.target.value))} /></div>
          <div className="form-group"><label className="form-label">Қай бетке дейін</label><input className="form-input" type="number" min={1} max={604} value={pageTo} onChange={(e) => setPageTo(Number(e.target.value))} /></div>
        </div>
        <div className="form-group"><label className="form-label">Тапсыратын күні</label><input className="form-input" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required /></div>
        <div className="form-group"><label className="form-label">Түсініктеме</label><textarea className="form-input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></div>
        <div style={{ display: 'flex', gap: '10px', marginTop: '18px' }}><button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={onClose}>Болдырмау</button><button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={saving}>{saving ? 'Сақталуда...' : 'Тапсырма беру'}</button></div>
      </form>
    </Modal>
  );
};
