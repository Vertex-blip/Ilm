import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { learningApi } from '../../api/learning';
import { ProgressEntryFields } from './ProgressEntryFields';
import { buildProgressEntryContent, buildProgressEntryNote, changeDraftType, createProgressEntryDraft, getEditableProgressNote } from './progressEntryDraft';
import type { StudentView, ProgressView, ProgressType, ProgressQuality, ProgressInputPayload } from '../../types/api';
import { IconCheck, IconTrash } from '../common/Icons';
import { groupLabel } from '../../utils/groupLabels';
import { formatDate } from '../../utils/dates';

interface JournalEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: StudentView;
  date: string;
  initialType?: ProgressType;
  entry?: ProgressView | null;
  onSuccess: () => void;
}

export const JournalEntryModal: React.FC<JournalEntryModalProps> = ({
  isOpen,
  onClose,
  student,
  date,
  initialType = 'NEW_MEMORIZATION',
  entry,
  onSuccess,
}) => {

  const [type, setType] = useState<ProgressType>(initialType);
  const [contentDraft, setContentDraft] = useState(() => createProgressEntryDraft(entry, entry?.type ?? initialType));
  const [quality, setQuality] = useState<ProgressQuality>('GOOD');
  const [resultStatus, setResultStatus] = useState<'PASSED' | 'REDO' | 'POOR' | 'UNSUBMITTED'>('PASSED');
  const [note, setNote] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Sync state whenever modal opens or entry changes
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
    if (!active) return;
    if (entry) {
      setType(entry.type);
      setContentDraft(createProgressEntryDraft(entry));
      const rawNote = entry.note || '';
      const normalizedNote = rawNote.trim().toLowerCase();

      if (normalizedNote === '-' || normalizedNote === '—' || normalizedNote === 'тапсырмады') {
        setResultStatus('UNSUBMITTED');
      } else if (normalizedNote.startsWith('қайт')) {
        setResultStatus('REDO');
      } else if (normalizedNote.includes('нашар')) {
        setResultStatus('POOR');
      } else {
        setResultStatus('PASSED');
      }

      setQuality(entry.quality);
      // Clean up special tokens from visible note
      const cleaned = getEditableProgressNote(entry)
        .replace(/^(?:-|—|тапсырмады)\s*$/gi, '')
        .replace(/^(?:қайт\.?|нашар)(?:\s*\.\s*|\s+|$)/gi, '')
        .trim();
      setNote(cleaned);
    } else {
      setType(initialType);
      setContentDraft(createProgressEntryDraft(null, initialType));
      setQuality('GOOD');
      setResultStatus('PASSED');
      setNote('');
    }
    setError(null);
    });
    return () => { active = false; };
  }, [entry, initialType, isOpen]);

  const changeType = (nextType: ProgressType) => {
    setType(nextType);
    setContentDraft((draft) => changeDraftType(draft, nextType));
    setError(null);
  };

  // Formatted date string
  const formattedDate = formatDate(date);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // If marked as unsubmitted
    if (resultStatus === 'UNSUBMITTED') {
      const payload: ProgressInputPayload = {
        date,
        type,
        surah: 1,
        ayahFrom: 1,
        ayahTo: 7,
        pageFrom: null,
        pageTo: null,
        pageCount: null,
        wholeSurah: false,
        juz: null,
        quality: 'NEEDS_WORK',
        note: '-',
      };

      setIsSubmitting(true);
      try {
        if (entry) {
          await learningApi.updateQuranProgress(student.id, entry.id, payload);
        } else {
          await learningApi.createQuranProgress(student.id, payload);
        }
        onSuccess();
        onClose();
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Қате орын алды');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    const parsedContent = buildProgressEntryContent(contentDraft);
    if (!parsedContent.content) {
      setError(parsedContent.error);
      return;
    }

    // Build the final note string preserving special markings
    const noteParts: string[] = [];
    if (resultStatus === 'REDO') {
      noteParts.push('қайт.');
    } else if (resultStatus === 'POOR') {
      noteParts.push('нашар');
    }
    if (note.trim()) {
      noteParts.push(note.trim());
    }

    const finalQuality: ProgressQuality =
      resultStatus === 'REDO' || resultStatus === 'POOR'
        ? 'NEEDS_WORK'
        : quality;

    const payload: ProgressInputPayload = {
      date,
      type,
      ...parsedContent.content,
      quality: finalQuality,
      note: buildProgressEntryNote(contentDraft, noteParts.join('. ')),
    };

    setIsSubmitting(true);
    try {
      if (entry) {
        await learningApi.updateQuranProgress(student.id, entry.id, payload);
      } else {
        await learningApi.createQuranProgress(student.id, payload);
      }

      // Also automatically mark attendance as COMPLETED if passed
      if (resultStatus === 'PASSED') {
        try {
          await learningApi.saveLesson(student.id, date, { status: 'COMPLETED' });
        } catch {
          // Non-critical
        }
      }

      onSuccess();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Жазба сақталмады');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!entry) return;
    if (!window.confirm('Бұл жазбаны өшіруге сенімдісіз бе?')) return;

    setIsSubmitting(true);
    try {
      await learningApi.deleteQuranProgress(student.id, entry.id);
      onSuccess();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Жазба өшірілмеді');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={entry ? 'Тапсырманы өзгерту' : 'Тапсырманы жазу'}
    >
      <div style={{ marginBottom: '14px', borderBottom: '1px solid var(--color-border)', paddingBottom: '10px' }}>
        <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-text-primary)' }}>
          {student.fullName}
        </div>
        <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
          {formattedDate} · {student.groupCode ? groupLabel(student.groupCode) : 'Топсыз'}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: '8px 12px',
            backgroundColor: 'var(--color-status-absent-bg)',
            color: 'var(--color-status-absent)',
            borderRadius: 'var(--radius-sm)',
            fontSize: '13px',
            marginBottom: '14px',
          }}
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        {/* Type Selector: Жаттау (ح) vs Қайталау (ت) */}
        <div className="form-group" style={{ marginBottom: '16px' }}>
          <label className="form-label" style={{ fontWeight: 600 }}>
            Сабақ түрі:
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <button
              type="button"
              onClick={() => changeType('NEW_MEMORIZATION')}
              className={`btn ${type === 'NEW_MEMORIZATION' ? 'btn-primary' : 'btn-secondary'}`}
              style={{
                minHeight: '44px',
                fontSize: '14px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                borderColor: type === 'NEW_MEMORIZATION' ? 'var(--color-primary)' : 'var(--color-border)',
              }}
            >
              <span style={{ fontSize: '16px', fontWeight: 800 }}>ح</span>
              <span>Жаттау (Хифз)</span>
            </button>
            <button
              type="button"
              onClick={() => changeType('REVISION')}
              className={`btn ${type === 'REVISION' ? 'btn-primary' : 'btn-secondary'}`}
              style={{
                minHeight: '44px',
                fontSize: '14px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                borderColor: type === 'REVISION' ? 'var(--color-primary)' : 'var(--color-border)',
              }}
            >
              <span style={{ fontSize: '16px', fontWeight: 800 }}>ت</span>
              <span>Қайталау (Тикрар)</span>
            </button>
          </div>
        </div>

        {/* Quick Result Status Selector: Тапсырды / Қайталауға қалды / Нашар / Тапсырмады */}
        <div className="form-group" style={{ marginBottom: '14px' }}>
          <label className="form-label" style={{ fontWeight: 600 }}>
            Нәтиже / Бағалау:
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
            <button
              type="button"
              onClick={() => setResultStatus('PASSED')}
              style={{
                padding: '8px 4px',
                fontSize: '12.5px',
                fontWeight: 600,
                borderRadius: 'var(--radius-sm)',
                border: '1px solid',
                cursor: 'pointer',
                backgroundColor: resultStatus === 'PASSED' ? 'var(--color-status-completed-bg)' : 'var(--color-surface)',
                borderColor: resultStatus === 'PASSED' ? 'var(--color-status-completed)' : 'var(--color-border)',
                color: resultStatus === 'PASSED' ? 'var(--color-status-completed)' : 'var(--color-text-secondary)',
              }}
            >
              ✓ Тапсырды
            </button>
            <button
              type="button"
              onClick={() => setResultStatus('REDO')}
              style={{
                padding: '8px 4px',
                fontSize: '12.5px',
                fontWeight: 600,
                borderRadius: 'var(--radius-sm)',
                border: '1px solid',
                cursor: 'pointer',
                backgroundColor: resultStatus === 'REDO' ? 'var(--color-status-partial-bg)' : 'var(--color-surface)',
                borderColor: resultStatus === 'REDO' ? 'var(--color-status-partial)' : 'var(--color-border)',
                color: resultStatus === 'REDO' ? 'var(--color-status-partial)' : 'var(--color-text-secondary)',
              }}
            >
              Қайт.
            </button>
            <button
              type="button"
              onClick={() => setResultStatus('POOR')}
              style={{
                padding: '8px 4px',
                fontSize: '12.5px',
                fontWeight: 600,
                borderRadius: 'var(--radius-sm)',
                border: '1px solid',
                cursor: 'pointer',
                backgroundColor: resultStatus === 'POOR' ? 'var(--color-status-absent-bg)' : 'var(--color-surface)',
                borderColor: resultStatus === 'POOR' ? 'var(--color-status-absent)' : 'var(--color-border)',
                color: resultStatus === 'POOR' ? 'var(--color-status-absent)' : 'var(--color-text-secondary)',
              }}
            >
              Нашар
            </button>
            <button
              type="button"
              onClick={() => setResultStatus('UNSUBMITTED')}
              style={{
                padding: '8px 4px',
                fontSize: '12.5px',
                fontWeight: 600,
                borderRadius: 'var(--radius-sm)',
                border: '1px solid',
                cursor: 'pointer',
                backgroundColor: resultStatus === 'UNSUBMITTED' ? '#f1f5f9' : 'var(--color-surface)',
                borderColor: resultStatus === 'UNSUBMITTED' ? '#64748b' : 'var(--color-border)',
                color: resultStatus === 'UNSUBMITTED' ? '#334155' : 'var(--color-text-muted)',
              }}
            >
              — Тапсырмады
            </button>
          </div>
        </div>

        {/* Submitted content and quality */}
        {resultStatus !== 'UNSUBMITTED' && (
          <>
            <ProgressEntryFields value={contentDraft} type={type} onChange={setContentDraft} onError={setError} />

            {/* Specific Quality (If Passed) */}
            {resultStatus === 'PASSED' && (
              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label className="form-label" style={{ fontSize: '13px', fontWeight: 600 }}>
                  Дәл бағасы:
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => setQuality('EXCELLENT')}
                    className={`btn ${quality === 'EXCELLENT' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ minHeight: '36px', fontSize: '12px' }}
                  >
                    Өте жақсы
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuality('GOOD')}
                    className={`btn ${quality === 'GOOD' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ minHeight: '36px', fontSize: '12px' }}
                  >
                    Жақсы
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuality('NEEDS_WORK')}
                    className={`btn ${quality === 'NEEDS_WORK' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ minHeight: '36px', fontSize: '12px' }}
                  >
                    Орташа
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* Optional Note */}
        <div className="form-group" style={{ marginBottom: '20px' }}>
          <label className="form-label" style={{ fontSize: '13px' }}>
            Ескертпе (міндетті емес):
          </label>
          <input
            type="text"
            className="form-input"
            placeholder="Мәселен: қате көп, махраж, тәжуид..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            style={{ fontSize: '13px' }}
          />
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: '8px' }}>
          {entry && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={isSubmitting}
              className="btn btn-secondary"
              style={{
                color: 'var(--color-status-absent)',
                borderColor: 'var(--color-border)',
                padding: '10px 14px',
              }}
              title="Жазбаны өшіру"
            >
              <IconTrash size={16} />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="btn btn-secondary"
            style={{ flex: 1, minHeight: '42px', fontSize: '14px' }}
          >
            Болдырмау
          </button>

          <button
            type="submit"
            disabled={isSubmitting}
            className="btn btn-primary"
            style={{
              flex: 2,
              minHeight: '42px',
              fontSize: '14px',
              fontWeight: 600,
              gap: '6px',
            }}
          >
            <IconCheck size={16} />
            <span>{isSubmitting ? 'Сақталуда...' : 'Сақтау'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
