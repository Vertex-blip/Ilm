import React, { useEffect, useState } from 'react';
import { Modal } from '../common/Modal';
import { ProgressEntryFields } from './ProgressEntryFields';
import { buildProgressEntryContent, buildProgressEntryNote, changeDraftType, createProgressEntryDraft, getEditableProgressNote } from './progressEntryDraft';
import type { ProgressInputPayload, ProgressType, ProgressQuality } from '../../types/api';
import { learningApi } from '../../api/learning';

interface AddProgressModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentId: number;
  onSuccess: () => void;
  initialType?: ProgressType;
  initialDate?: string;
  entry?: import('../../types/api').ProgressView;
}

export const AddProgressModal: React.FC<AddProgressModalProps> = ({
  isOpen,
  onClose,
  studentId,
  onSuccess,
  initialType = 'NEW_MEMORIZATION',
  initialDate,
  entry,
}) => {
  const [date, setDate] = useState(() => entry?.date || initialDate || new Date().toISOString().split('T')[0]);
  const [contentDraft, setContentDraft] = useState(() => createProgressEntryDraft(entry, entry?.type ?? initialType));
  const [type, setType] = useState<ProgressType>(entry?.type || initialType);
  const [quality, setQuality] = useState<ProgressQuality>(entry?.quality || 'EXCELLENT');
  const [note, setNote] = useState(() => getEditableProgressNote(entry));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active || !isOpen) return;
      setDate(entry?.date || initialDate || new Date().toISOString().split('T')[0]);
      setContentDraft(createProgressEntryDraft(entry, entry?.type ?? initialType));
      setType(entry?.type || initialType);
      setQuality(entry?.quality || 'EXCELLENT');
      setNote(getEditableProgressNote(entry));
      setError(null);
    });
    return () => { active = false; };
  }, [entry, initialDate, initialType, isOpen]);

  const changeType = (nextType: ProgressType) => {
    setType(nextType);
    setContentDraft((draft) => changeDraftType(draft, nextType));
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedContent = buildProgressEntryContent(contentDraft);
    if (!parsedContent.content) {
      setError(parsedContent.error);
      return;
    }

    const payload: ProgressInputPayload = {
      date,
      ...parsedContent.content,
      type,
      quality,
      note: buildProgressEntryNote(contentDraft, note),
    };

    setIsSubmitting(true);
    try {
      if (entry) await learningApi.updateQuranProgress(studentId, entry.id, payload);
      else await learningApi.createQuranProgress(studentId, payload);
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Прогресс сақталмады';
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={entry ? 'Күндік жазбаны өзгерту' : 'Күндік тапсырманы жазу'}>
      {error && (
        <div
          role="alert"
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
        {/* Date */}
        <div className="form-group">
          <label className="form-label">Күні</label>
          <input
            type="date"
            className="form-input"
            value={date}
            max={new Date().toISOString().split('T')[0]}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </div>

        {/* Type: New or Revision */}
        <div className="form-group">
          <label className="form-label">Сабақ түрі</label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <button
              type="button"
              onClick={() => changeType('NEW_MEMORIZATION')}
              className={`btn ${type === 'NEW_MEMORIZATION' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ minHeight: '40px', fontSize: '13.5px' }}
            >
              Жаңа жаттау
            </button>
            <button
              type="button"
              onClick={() => changeType('REVISION')}
              className={`btn ${type === 'REVISION' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ minHeight: '40px', fontSize: '13.5px' }}
            >
              Қайталау
            </button>
          </div>
        </div>

        <ProgressEntryFields value={contentDraft} type={type} onChange={setContentDraft} onError={setError} />

        {/* Quality */}
        <div className="form-group">
          <label className="form-label">Бағалау / Сапасы</label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
            <button
              type="button"
              onClick={() => setQuality('EXCELLENT')}
              className={`btn ${quality === 'EXCELLENT' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ minHeight: '38px', padding: '6px 4px', fontSize: '12px' }}
            >
              Өте жақсы
            </button>
            <button
              type="button"
              onClick={() => setQuality('GOOD')}
              className={`btn ${quality === 'GOOD' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ minHeight: '38px', padding: '6px 4px', fontSize: '12px' }}
            >
              Жақсы
            </button>
            <button
              type="button"
              onClick={() => setQuality('NEEDS_WORK')}
              className={`btn ${quality === 'NEEDS_WORK' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ minHeight: '38px', padding: '6px 4px', fontSize: '12px' }}
            >
              Қайталау
            </button>
          </div>
        </div>

        {/* Note */}
        <div className="form-group">
          <label className="form-label">Ескертпе (міндетті емес)</label>
          <textarea
            className="form-input"
            rows={2}
            placeholder="Тәжуид ережелеріне байланысты ескертпе..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            style={{ resize: 'vertical' }}
          />
        </div>

        {/* Submit */}
        <div style={{ marginTop: '20px', display: 'flex', gap: '10px' }}>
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
            disabled={isSubmitting}
            className="btn btn-primary"
            style={{ flex: 2 }}
          >
            {isSubmitting ? 'Сақталуда...' : 'Сақтау'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
