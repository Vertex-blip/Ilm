import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { useLanguage } from '../../context/useLanguage';
import { learningApi } from '../../api/learning';
import { getSurahForPage, getPageJuz, getJuzPageRange } from '../../data/quranPages';
import { SURAHS } from '../../data/surahs';
import type { StudentView, ProgressView, ProgressType, ProgressQuality, ProgressInputPayload } from '../../types/api';
import { IconCheck, IconTrash } from '../common/Icons';
import { groupLabel } from '../../utils/groupLabels';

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
  const { language } = useLanguage();

  const [type, setType] = useState<ProgressType>(initialType);
  const [pageFrom, setPageFrom] = useState<string>('');
  const [pageTo, setPageTo] = useState<string>('');
  const [isHalfPage, setIsHalfPage] = useState<boolean>(false);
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
      setPageFrom(entry.pageFrom ? String(entry.pageFrom) : '');
      setPageTo(entry.pageTo ? String(entry.pageTo) : '');
      const rawNote = entry.note || '';
      setIsHalfPage(rawNote.includes('0.5') || rawNote.includes('жарты'));

      if (rawNote === '-' || rawNote === '—' || rawNote === 'тапсырмады') {
        setResultStatus('UNSUBMITTED');
      } else if (rawNote.includes('қайт')) {
        setResultStatus('REDO');
      } else if (rawNote.includes('нашар')) {
        setResultStatus('POOR');
      } else {
        setResultStatus('PASSED');
      }

      setQuality(entry.quality);
      // Clean up special tokens from visible note
      const cleaned = rawNote
        .replace(/0\.5\s*бет\.?/gi, '')
        .replace(/жарты\s*бет\.?/gi, '')
        .replace(/^-\s*$/g, '')
        .replace(/^қайт\.?\s*$/gi, '')
        .replace(/^нашар\s*$/gi, '')
        .trim();
      setNote(cleaned);
    } else {
      setType(initialType);
      setPageFrom('');
      setPageTo('');
      setIsHalfPage(false);
      setQuality('GOOD');
      setResultStatus('PASSED');
      setNote('');
    }
    setError(null);
    });
    return () => { active = false; };
  }, [entry, initialType, isOpen]);

  // Fast preset handler (e.g. +1 бет, +2 бет, +5 бет, +10 бет)
  const applyPresetCount = (count: number) => {
    const from = parseInt(pageFrom, 10) || 1;
    if (count === 0.5) {
      setPageTo(String(from));
      setIsHalfPage(true);
    } else {
      setIsHalfPage(false);
      const to = Math.min(604, from + count - 1);
      setPageTo(String(to));
    }
  };

  // Quick Juz (Пара) selection
  const handleJuzSelect = (juzNum: number) => {
    if (juzNum >= 1 && juzNum <= 30) {
      const range = getJuzPageRange(juzNum);
      setPageFrom(String(range.pageFrom));
      setPageTo(String(range.pageTo));
      setIsHalfPage(false);
    }
  };

  // Formatted date string
  const formattedDate = new Intl.DateTimeFormat(language === 'kk' ? 'kk-KZ' : 'ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${date}T00:00:00Z`));

  // Compute live preview
  const numFrom = parseInt(pageFrom, 10);
  const numTo = parseInt(pageTo, 10);
  const isValidRange = !isNaN(numFrom) && !isNaN(numTo) && numFrom >= 1 && numTo <= 604 && numFrom <= numTo;

  let computedPageCount = 0;
  let computedJuz = 0;
  let surahName = '';

  if (isValidRange) {
    computedPageCount = isHalfPage ? 0.5 : numTo - numFrom + 1;
    computedJuz = getPageJuz(numFrom);
    const surahId = getSurahForPage(numFrom);
    const surahObj = SURAHS.find((s) => s.number === surahId);
    surahName = surahObj ? surahObj.nameKz : `${surahId}-сүре`;
  }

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

    if (!isValidRange) {
      setError('Бет нөмірлерін 1–604 аралығында дұрыс енгізіңіз');
      return;
    }

    // Build the final note string preserving special markings
    const noteParts: string[] = [];
    if (isHalfPage) {
      noteParts.push('0.5 бет');
    }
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

    const surahNum = getSurahForPage(numFrom);
    const surahObj = SURAHS.find((s) => s.number === surahNum);

    const payload: ProgressInputPayload = {
      date,
      type,
      surah: surahNum,
      ayahFrom: 1,
      ayahTo: surahObj ? surahObj.ayahCount : 1,
      pageFrom: numFrom,
      pageTo: numTo,
      juz: computedJuz,
      quality: finalQuality,
      note: noteParts.length > 0 ? noteParts.join('. ') : null,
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
              onClick={() => setType('NEW_MEMORIZATION')}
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
              onClick={() => setType('REVISION')}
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

        {/* If Not Unsubmitted, Show Page Inputs */}
        {resultStatus !== 'UNSUBMITTED' && (
          <>
            {/* Page Range Inputs */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '8px' }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontSize: '13px', fontWeight: 600 }}>
                  Қай беттен:
                </label>
                <input
                  type="number"
                  className="form-input"
                  min={1}
                  max={604}
                  placeholder="Мәселен, 421"
                  value={pageFrom}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPageFrom(val);
                    if (!pageTo || pageTo === pageFrom) {
                      setPageTo(val);
                    }
                  }}
                  required
                  style={{ fontSize: '15px', fontWeight: 600 }}
                />
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontSize: '13px', fontWeight: 600 }}>
                  Қай бетке дейін:
                </label>
                <input
                  type="number"
                  className="form-input"
                  min={1}
                  max={604}
                  placeholder="Мәселен, 421 не 561"
                  value={pageTo}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => setPageTo(e.target.value)}
                  required
                  style={{ fontSize: '15px', fontWeight: 600 }}
                />
              </div>
            </div>

            {/* Half page toggle */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginBottom: '12px',
                cursor: 'pointer',
              }}
              onClick={() => setIsHalfPage(!isHalfPage)}
            >
              <input
                type="checkbox"
                id="halfPageCheck"
                checked={isHalfPage}
                onChange={(e) => setIsHalfPage(e.target.checked)}
                style={{ cursor: 'pointer', width: '16px', height: '16px' }}
              />
              <label htmlFor="halfPageCheck" style={{ fontSize: '13.5px', fontWeight: 500, cursor: 'pointer' }}>
                Жарты бет (0.5 бет тапсырды)
              </label>
            </div>

            {/* Quick Count Presets */}
            <div style={{ marginBottom: '14px' }}>
              <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginBottom: '6px' }}>
                Жылдам бет көлемін таңдау:
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {[
                  { label: '0.5 бет', count: 0.5 },
                  { label: '1 бет', count: 1 },
                  { label: '2 бет', count: 2 },
                  { label: '5 бет', count: 5 },
                  { label: '10 бет', count: 10 },
                  { label: '20 бет (1 пара)', count: 20 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyPresetCount(preset.count)}
                    style={{
                      padding: '5px 9px',
                      fontSize: '12px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--color-border)',
                      backgroundColor: 'var(--color-surface-subtle)',
                      cursor: 'pointer',
                      color: 'var(--color-text-primary)',
                    }}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Juz Quick Selector */}
            <div style={{ marginBottom: '14px' }}>
              <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginBottom: '4px' }}>
                Пара бойынша белгілеу (қажет болса):
              </div>
              <select
                className="form-input"
                value={computedJuz || ''}
                onChange={(e) => handleJuzSelect(Number(e.target.value))}
                style={{ fontSize: '13px', padding: '6px 10px', cursor: 'pointer' }}
              >
                <option value="">— Паранды таңдаңыз (1–30) —</option>
                {Array.from({ length: 30 }, (_, i) => i + 1).map((juz) => {
                  const range = getJuzPageRange(juz);
                  return (
                    <option key={juz} value={juz}>
                      {juz}-пара ({range.pageFrom}–{range.pageTo} беттер)
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Live Preview Information Badge */}
            {isValidRange && (
              <div
                style={{
                  padding: '10px 14px',
                  backgroundColor: 'var(--color-primary-light)',
                  color: 'var(--color-primary)',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '13px',
                  marginBottom: '14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <strong>{computedPageCount} бет</strong> ({numFrom}–{numTo})
                </div>
                <div style={{ opacity: 0.9 }}>
                  {computedJuz}-пара · {surahName}
                </div>
              </div>
            )}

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
