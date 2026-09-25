import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { SURAHS } from '../../data/surahs';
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
  const [surah, setSurah] = useState<number>(entry?.surah || 1);
  const [ayahFrom, setAyahFrom] = useState<number>(entry?.ayahFrom || 1);
  const [ayahTo, setAyahTo] = useState<number>(entry?.ayahTo || 7);
  const [juz, setJuz] = useState<string>(entry?.juz?.toString() || '');
  const [pageFrom, setPageFrom] = useState<number>(entry?.pageFrom || 1);
  const [pageTo, setPageTo] = useState<number>(entry?.pageTo || 1);
  const [type, setType] = useState<ProgressType>(entry?.type || initialType);
  const [quality, setQuality] = useState<ProgressQuality>(entry?.quality || 'EXCELLENT');
  const [note, setNote] = useState(entry?.note || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // When surah changes, adjust default ayahTo to surah's total ayahs
  const handleSurahChange = (surahNum: number) => {
    setSurah(surahNum);
    const found = SURAHS.find((s) => s.number === surahNum);
    if (found) {
      setAyahFrom(1);
      setAyahTo(found.ayahCount);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (ayahFrom < 1 || ayahTo < ayahFrom) {
      setError('Аят аралығы қате: бастапқы аят соңғы аяттан аспауы керек');
      return;
    }

    if (ayahTo > 286) {
      setError('Аят нөмірі 286-дан аспауы керек');
      return;
    }
    if (pageFrom < 1 || pageTo > 604 || pageFrom > pageTo) {
      setError('Бет аралығы 1–604 аралығында дұрыс көрсетілуі керек');
      return;
    }

    const payload: ProgressInputPayload = {
      date,
      surah,
      ayahFrom,
      ayahTo,
      pageFrom,
      pageTo,
      juz: juz ? parseInt(juz, 10) : null,
      type,
      quality,
      note: note.trim() || null,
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

        {/* Surah */}
        <div className="form-group">
          <label className="form-label">Сүре</label>
          <select
            className="form-input"
            value={surah}
            onChange={(e) => handleSurahChange(Number(e.target.value))}
            style={{ cursor: 'pointer' }}
          >
            {SURAHS.map((s) => (
              <option key={s.number} value={s.number}>
                {s.number}. {s.nameKz} ({s.nameAr}) — {s.ayahCount} аят
              </option>
            ))}
          </select>
        </div>

        {/* Ayah from / to */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <div className="form-group">
            <label className="form-label">Бастапқы аят</label>
            <input
              type="number"
              className="form-input"
              min={1}
              max={286}
              value={ayahFrom}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => setAyahFrom(Number(e.target.value))}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Соңғы аят</label>
            <input
              type="number"
              className="form-input"
              min={1}
              max={286}
              value={ayahTo}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => setAyahTo(Number(e.target.value))}
              required
            />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <div className="form-group">
            <label className="form-label">Қай беттен</label>
            <input type="number" className="form-input" min={1} max={604} value={pageFrom}
              onFocus={(e) => e.currentTarget.select()} onChange={(e) => setPageFrom(Number(e.target.value))} required />
          </div>
          <div className="form-group">
            <label className="form-label">Қай бетке дейін</label>
            <input type="number" className="form-input" min={1} max={604} value={pageTo}
              onFocus={(e) => e.currentTarget.select()} onChange={(e) => setPageTo(Number(e.target.value))} required />
          </div>
        </div>

        {/* Juz (Optional) */}
        <div className="form-group">
          <label className="form-label">Пара (Жүз, міндетті емес)</label>
          <input
            type="number"
            className="form-input"
            min={1}
            max={30}
            placeholder="1–30 аралығында"
            value={juz}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setJuz(e.target.value)}
          />
        </div>

        {/* Type: New or Revision */}
        <div className="form-group">
          <label className="form-label">Сабақ түрі</label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <button
              type="button"
              onClick={() => setType('NEW_MEMORIZATION')}
              className={`btn ${type === 'NEW_MEMORIZATION' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ minHeight: '40px', fontSize: '13.5px' }}
            >
              Жаңа жаттау
            </button>
            <button
              type="button"
              onClick={() => setType('REVISION')}
              className={`btn ${type === 'REVISION' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ minHeight: '40px', fontSize: '13.5px' }}
            >
              Қайталау
            </button>
          </div>
        </div>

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
