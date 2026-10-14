import { useId } from 'react';
import { SURAHS } from '../../data/surahs';
import { getSurahTitle } from '../../data/quranPages';
import { applyDraftPageCount, changeDraftMode, parsePageCount, parsePageNumbers, parsePageRange, updateDraftPages, updateDraftRange } from './progressEntryDraft';
import type { ProgressEntryDraft } from './progressEntryDraft';
import type { ProgressType } from '../../types/api';

interface ProgressEntryFieldsProps {
  value: ProgressEntryDraft;
  type: ProgressType;
  onChange: (value: ProgressEntryDraft) => void;
  onError: (error: string | null) => void;
}

export function ProgressEntryFields({ value, type, onChange, onError }: ProgressEntryFieldsProps) {
  const fieldId = useId();
  const pages = parsePageNumbers(value.pagesText);
  const count = parsePageCount(value.pageCountText);
  const range = parsePageRange(value.pageFromText, value.pageToText);
  const pageMode = type === 'REVISION' ? 'range' : 'pages';
  const hasLegacyAyahs = value.mode === 'legacyAyahs' || value.legacy?.mode === 'legacyAyahs';
  const surah = SURAHS.find((item) => item.number === Number(value.surah));
  const preview = value.mode === 'pages' && pages && count !== null && Math.ceil(count) === pages.length
    ? `${pages.join(', ')} · ${count} бет`
    : value.mode === 'range' && range && count !== null && Math.ceil(count) === range.length
      ? `${range.from === range.to ? range.from : `${range.from}–${range.to}`} · ${count} бет`
    : value.mode === 'surah' && surah
      ? `${getSurahTitle(surah.number)}${count !== null ? ` · ${count} бет` : ''}`
      : null;

  const changeMode = (mode: ProgressEntryDraft['mode']) => {
    if (mode === value.mode) return;
    onError(null);
    onChange(changeDraftMode(value, mode));
  };

  const selectCount = (preset: number) => {
    const next = value.mode === 'pages' || value.mode === 'range'
      ? applyDraftPageCount(value, preset)
      : { ...value, pageCountText: String(preset), countExplicit: true, legacy: undefined };
    if (!next) {
      onError('604-беттен кейін бет жоқ. Бет нөмірлерін немесе бет санын өзгертіңіз.');
      return;
    }
    onError(null);
    onChange(next);
  };

  return (
    <>
      <div className="form-group">
        <span className="form-label" id={`${fieldId}-mode`}>Не тапсырды?</span>
        <div role="group" aria-labelledby={`${fieldId}-mode`} style={{ display: 'grid', gridTemplateColumns: hasLegacyAyahs ? '1fr 1fr 1fr' : '1fr 1fr', gap: '8px' }}>
          <button type="button" aria-pressed={value.mode === pageMode} onClick={() => changeMode(pageMode)}
            className={`btn ${value.mode === pageMode ? 'btn-primary' : 'btn-secondary'}`} style={{ minHeight: '42px' }}>
            {type === 'REVISION' ? 'Бет аралығы' : 'Беттер'}
          </button>
          <button type="button" aria-pressed={value.mode === 'surah'} onClick={() => changeMode('surah')}
            className={`btn ${value.mode === 'surah' ? 'btn-primary' : 'btn-secondary'}`} style={{ minHeight: '42px' }}>
            Сүре
          </button>
          {hasLegacyAyahs ? <button type="button" aria-pressed={value.mode === 'legacyAyahs'} onClick={() => changeMode('legacyAyahs')}
            className={`btn ${value.mode === 'legacyAyahs' ? 'btn-primary' : 'btn-secondary'}`} style={{ minHeight: '42px' }}>Аяттар</button> : null}
        </div>
      </div>

      {value.mode === 'pages' ? (
        <div className="form-group">
          <label className="form-label" htmlFor={`${fieldId}-pages`}>Тапсырған беттер</label>
          <input id={`${fieldId}-pages`} type="text" className="form-input"
            value={value.pagesText} placeholder="571 немесе 571, 572"
            aria-describedby={`${fieldId}-pages-help`} required
            onChange={(event) => { onError(null); onChange(updateDraftPages(value, event.target.value)); }} />
          <div id={`${fieldId}-pages-help`} style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '5px' }}>
            Бір бет: 571. Екі бет: 571, 572.
          </div>
        </div>
      ) : value.mode === 'range' ? (
        <div className="form-group">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <div>
              <label className="form-label" htmlFor={`${fieldId}-from`}>Қай беттен</label>
              <input id={`${fieldId}-from`} type="number" min="1" max="604" step="1" className="form-input"
                value={value.pageFromText} placeholder="571" required
                onChange={(event) => { onError(null); onChange(updateDraftRange(value, 'pageFromText', event.target.value)); }} />
            </div>
            <div>
              <label className="form-label" htmlFor={`${fieldId}-to`}>Қай бетке дейін</label>
              <input id={`${fieldId}-to`} type="number" min="1" max="604" step="1" className="form-input"
                value={value.pageToText} placeholder="572" required
                onChange={(event) => { onError(null); onChange(updateDraftRange(value, 'pageToText', event.target.value)); }} />
            </div>
          </div>
          <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '5px' }}>
            Мысалы: 571-беттен 572-бетке дейін.
          </div>
        </div>
      ) : value.mode === 'surah' ? (
        <div className="form-group">
          <label className="form-label" htmlFor={`${fieldId}-surah`}>Тапсырған сүре</label>
          <select id={`${fieldId}-surah`} className="form-input" value={value.surah} required
            onChange={(event) => { onError(null); onChange({ ...value, surah: event.target.value, legacy: undefined }); }}>
            <option value="">Сүрені таңдаңыз</option>
            {SURAHS.map((item) => (
              <option key={item.number} value={item.number}>{item.number}. {getSurahTitle(item.number)}</option>
            ))}
          </select>
        </div>
      ) : (
        <div style={{ fontSize: '13px', marginBottom: '14px', color: 'var(--color-text-secondary)' }}>
          Бұрынғы жазба: {getSurahTitle(Number(value.surah))}, {value.legacy?.ayahFrom}–{value.legacy?.ayahTo} аят.
          Сүрені толық тапсырса, «Сүре» таңдаңыз.
        </div>
      )}

      {value.mode !== 'legacyAyahs' ? <div className="form-group">
        <label className="form-label" htmlFor={`${fieldId}-count`}>
          {value.mode === 'surah' ? 'Бет саны (міндетті емес)' : 'Тапсырған бет саны'}
        </label>
        <input id={`${fieldId}-count`} type="text" inputMode="decimal" className="form-input"
          value={value.pageCountText} placeholder={value.mode === 'surah' ? 'Белгілі болса, мысалы 0.5' : 'Мысалы, 1.5'}
          aria-describedby={`${fieldId}-count-help`} required={value.mode !== 'surah'}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => { onError(null); onChange({ ...value, pageCountText: event.target.value, countExplicit: true, legacy: undefined }); }} />
        <div id={`${fieldId}-count-help`} style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '5px' }}>
          {value.mode === 'surah'
            ? 'Белгілі болмаса, бос қалдырыңыз.'
            : 'Бір жарым бет үшін 1.5 немесе 1,5 жазыңыз.'}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
          {(type === 'REVISION'
            ? [{ label: '5', count: 5 }, { label: '10', count: 10 }, { label: '15', count: 15 }, { label: '1 пара', count: 20 }, { label: '2 пара', count: 40 }]
            : [{ label: '0.5 бет', count: 0.5 }, { label: '1 бет', count: 1 }, { label: '1.5 бет', count: 1.5 }, { label: '2 бет', count: 2 }]
          ).map(({ label, count: preset }) => (
            <button key={preset} type="button" onClick={() => selectCount(preset)}
              aria-label={type === 'REVISION' && preset < 20 ? `${label} бет` : label} className="btn btn-secondary"
              style={{ padding: '6px 12px', minHeight: '34px', fontSize: '13px' }}>
              {label}
            </button>
          ))}
        </div>
      </div> : null}

      {value.legacy?.halfPage && value.mode !== 'surah' ? (
        <div style={{ fontSize: '12px', marginBottom: '14px', color: 'var(--color-text-secondary)' }}>
          Бұрынғы жазба: {value.pagesText} · 0.5 бет. Беттер не бет саны өзгерсе, жаңа тәсілмен сақталады.
        </div>
      ) : null}

      {preview ? (
        <div role="status" style={{ padding: '10px 12px', marginBottom: '14px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--color-status-completed-bg)', color: 'var(--color-text-primary)', fontSize: '13px' }}>
          {preview}
        </div>
      ) : null}
    </>
  );
}
