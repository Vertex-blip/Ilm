import React, { useEffect, useState } from 'react';
import { studentApi } from '../../api/students';
import { Modal } from '../common/Modal';

interface Props { isOpen: boolean; onClose: () => void; studentId: number; onSuccess: () => Promise<void> | void; }

export const StudentPhotoModal: React.FC<Props> = ({ isOpen, onClose, studentId, onSuccess }) => {
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!photo) { setPreview(null); return; }
    const url = URL.createObjectURL(photo); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!photo) return setError('Фотоны таңдаңыз.');
    setSaving(true); setError(null);
    try { await studentApi.uploadPhoto(studentId, photo); await onSuccess(); onClose(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Фотоны сақтау мүмкін болмады.'); }
    finally { setSaving(false); }
  };

  return <Modal isOpen={isOpen} onClose={onClose} title="Фото қосу">
    {error && <p style={{ color: 'var(--color-status-absent)', fontSize: '13px' }}>{error}</p>}
    <form onSubmit={submit}>
      <div className="form-group"><label className="form-label">JPEG, PNG немесе WebP (2 МБ-қа дейін)</label><input className="form-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} required /></div>
      {preview && <img src={preview} alt="Фото алдын ала қарау" style={{ display: 'block', width: '120px', height: '120px', objectFit: 'cover', borderRadius: '50%', margin: '0 auto 16px', border: '1px solid var(--color-border)' }} />}
      <div style={{ display: 'flex', gap: '10px' }}><button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={onClose} disabled={saving}>Бас тарту</button><button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={saving}>{saving ? 'Сақталуда...' : 'Фотоны сақтау'}</button></div>
    </form>
  </Modal>;
};
