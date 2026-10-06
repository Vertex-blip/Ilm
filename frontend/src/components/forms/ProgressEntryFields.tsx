import { useId } from 'react';
import { SURAHS } from '../../data/surahs';
import { getSurahTitle } from '../../data/quranPages';
import { applyDraftPageCount, parsePageCount, parsePageNumbers, updateDraftPages } from './progressEntryDraft';
import type { ProgressEntryDraft } from './progressEntryDraft';

interface ProgressEntryFieldsProps {
  value: ProgressEntryDraft;
  onChange: (value: ProgressEntryDraft) => void;
  onError: (error: string | null) => void;
}

export function ProgressEntryFields({ value, onChange, onError }: ProgressEntryFieldsProps) {
  const fieldId = useId();
  const pages = parsePageNumbers(value.pagesText);
  const count = parsePageCount(value.pageCountText);
  const surah = SURAHS.find((item) => item.number === Number(value.surah));
  const preview = value.mode === 'pages' && pages && count !== null && Math.ceil(count) === pages.length
    ? `${pages.join(', ')} · ${count} бет`
    : value.mode === 'surah' && surah
      ? `${getSurahTitle(surah.number)}${count !== null ? ` · ${count} бет` : ''}`
      : null;

  const changeMode = (mode: ProgressEntryDraft['mode']) => {
    if (mode === value.mode) return;
    onError(null);
    // A surah has no fixed page amount; the teacher may enter a known amount.
    onChange({ ...value, mode, pageCountText: mode === 'pages' && pages ? String(pages.length) : '', countExplicit: false, legacy: undefined });
  };

  const selectCount = (preset: number) => {
    const next = value.mode === 'pages'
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
        <div role="group" aria-labelledby={`${fieldId}-mode`} style={{ display: 'grid', gridTemplateColumns: value.mode === 'legacyAyahs' ? '1fr 1fr 1fr' : '1fr 1fr', gap: '8px' }}>
          <button type="button" aria-pressed={value.mode === 'pages'} onClick={() => changeMode('pages')}
            className={`btn ${value.mode === 'pages' ? 'btn-primary' : 'btn-secondary'}`} style={{ minHeight: '42px' }}>
            Беттер
          </button>
          <button type="button" aria-pressed={value.mode === 'surah'} onClick={() => changeMode('surah')}
            className={`btn ${value.mode === 'surah' ? 'btn-primary' : 'btn-secondary'}`} style={{ minHeight: '42px' }}>
            Сүре
          </button>
          {value.mode === 'legacyAyahs' ? <button type="button" aria-pressed className="btn btn-primary" style={{ minHeight: '42px' }}>Аяттар</button> : null}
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
      ) : value.mode === 'surah' ? (
        <div className="form-group">
          <label className="form-label" htmlFor={`${fieldId}-surah`}>Тапсырған сүре</label>
          <select id={`${fieldId}-surah`} className="form-input" value={value.surah} required
            onChange={(event) => { onError(null); onChange({ ...value, surah: event.target.value }); }}>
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
          {value.mode === 'pages' ? 'Тапсырған бет саны' : 'Бет саны (міндетті емес)'}
        </label>
        <input id={`${fieldId}-count`} type="text" inputMode="decimal" className="form-input"
          value={value.pageCountText} placeholder={value.mode === 'pages' ? 'Мысалы, 1.5' : 'Белгілі болса, мысалы 0.5'}
          aria-describedby={`${fieldId}-count-help`} required={value.mode === 'pages'}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => { onError(null); onChange({ ...value, pageCountText: event.target.value, countExplicit: true, legacy: undefined }); }} />
        <div id={`${fieldId}-count-help`} style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '5px' }}>
          {value.mode === 'pages'
            ? 'Бір жарым бет үшін 1.5 немесе 1,5 жазыңыз.'
            : 'Белгілі болмаса, бос қалдырыңыз.'}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
          {[0.5, 1, 1.5, 2].map((preset) => (
            <button key={preset} type="button" onClick={() => selectCount(preset)}
              aria-label={`${preset} бет`} className="btn btn-secondary"
              style={{ padding: '6px 12px', minHeight: '34px', fontSize: '13px' }}>
              {preset} бет
            </button>
          ))}
        </div>
      </div> : null}

      {value.legacy?.halfPage ? (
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
