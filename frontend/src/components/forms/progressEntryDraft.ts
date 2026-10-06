import { getPageJuz, getSurahForPage } from '../../data/quranPages';
import { SURAHS } from '../../data/surahs';
import type { ProgressInputPayload, ProgressView } from '../../types/api';

export interface ProgressEntryDraft {
  mode: 'pages' | 'surah' | 'legacyAyahs';
  pagesText: string;
  pageCountText: string;
  surah: string;
  countExplicit: boolean;
  legacy?: {
    surah: number;
    ayahFrom: number;
    ayahTo: number;
    pageFrom: number | null;
    pageTo: number | null;
    juz: number | null;
    halfPage: boolean;
  };
}

export function parsePageNumbers(text: string): number[] | null {
  if (!text.trim() || !/^[\d\s,]+$/.test(text)) return null;
  const pages = text.trim().split(/[\s,]+/).filter(Boolean).map(Number);
  if (pages.some((page) => !Number.isInteger(page) || page < 1 || page > 604)) return null;
  return new Set(pages).size === pages.length ? pages : null;
}

export function parsePageCount(text: string): number | null {
  const value = text.trim().replace(',', '.');
  if (!/^\d+(?:\.\d+)?$/.test(value)) return null;
  const count = Number(value);
  return Number.isFinite(count) && count >= 0.5 && count <= 604 && Number.isInteger(count * 2)
    ? count
    : null;
}

export function cleanLegacyPageNote(note: string): string {
  return note
    .replace(/(?<![\p{L}\p{N}])0[.,]5\s*бет(?![\p{L}\p{N}])\.?/giu, '')
    .replace(/(?<![\p{L}\p{N}])жарты\s*бет(?![\p{L}\p{N}])\.?/giu, '')
    .trim();
}

export function getEditableProgressNote(entry?: ProgressView | null): string {
  const note = entry?.note ?? '';
  return entry && !entry.wholeSurah && entry.submittedPageCount == null && !entry.pages?.length
    ? cleanLegacyPageNote(note)
    : note;
}

export function createProgressEntryDraft(entry?: ProgressView | null): ProgressEntryDraft {
  let pages = entry?.pages ?? [];
  if (!pages.length && entry?.pageFrom && entry.pageTo && entry.pageFrom <= entry.pageTo) {
    pages = Array.from({ length: entry.pageTo - entry.pageFrom + 1 }, (_, index) => entry.pageFrom! + index);
  }
  const legacyHalf = /0[.,]5|жарты/i.test(entry?.note ?? '');
  const count = entry?.submittedPageCount ?? (pages.length ? (legacyHalf ? 0.5 : pages.length) : null);
  const unsubmitted = ['-', '—', 'тапсырмады'].includes((entry?.note ?? '').trim().toLowerCase());
  const legacyAyahs = entry && !entry.wholeSurah && !pages.length && !unsubmitted;
  const legacyHalfRange = entry && !entry.wholeSurah && entry.submittedPageCount == null && legacyHalf && pages.length > 1;
  return {
    mode: entry?.wholeSurah ? 'surah' : legacyAyahs ? 'legacyAyahs' : 'pages',
    pagesText: pages.join(', '),
    pageCountText: count === null ? '' : String(count),
    surah: entry ? String(entry.surah) : '',
    countExplicit: count !== null && count % 1 !== 0,
    legacy: entry && (legacyAyahs || legacyHalfRange) ? {
      surah: entry.surah,
      ayahFrom: entry.ayahFrom,
      ayahTo: entry.ayahTo,
      pageFrom: entry.pageFrom,
      pageTo: entry.pageTo,
      juz: entry.juz,
      halfPage: Boolean(legacyHalfRange),
    } : undefined,
  };
}

export function updateDraftPages(draft: ProgressEntryDraft, pagesText: string): ProgressEntryDraft {
  const pages = parsePageNumbers(pagesText);
  const count = parsePageCount(draft.pageCountText);
  const keepFraction = draft.countExplicit && count !== null && count % 1 !== 0 && pages !== null && Math.ceil(count) === pages.length;
  return {
    ...draft,
    pagesText,
    pageCountText: keepFraction ? draft.pageCountText : pages ? String(pages.length) : '',
    countExplicit: keepFraction,
    legacy: undefined,
  };
}

export function applyDraftPageCount(draft: ProgressEntryDraft, count: number): ProgressEntryDraft | null {
  const pages = parsePageNumbers(draft.pagesText);
  // Until a page is entered, presets only fill the submitted amount.
  if (!pages) return { ...draft, pageCountText: String(count), countExplicit: true, legacy: undefined };
  const firstPage = pages[0];
  const pageLength = Math.ceil(count);
  if (pages.length === pageLength) return { ...draft, pageCountText: String(count), countExplicit: true, legacy: undefined };
  if (firstPage + pageLength - 1 > 604) return null;
  return {
    ...draft,
    pagesText: Array.from({ length: pageLength }, (_, index) => firstPage + index).join(', '),
    pageCountText: String(count),
    countExplicit: true,
    legacy: undefined,
  };
}

export function buildProgressEntryNote(draft: ProgressEntryDraft, note: string): string | null {
  const parts = [note.trim(), draft.legacy?.halfPage ? '0.5 бет' : ''].filter(Boolean);
  return parts.length ? parts.join('. ') : null;
}

type ProgressContent = Pick<ProgressInputPayload, 'surah' | 'ayahFrom' | 'ayahTo' | 'pages' | 'pageCount' | 'wholeSurah' | 'pageFrom' | 'pageTo' | 'juz'>;
type ProgressContentResult = { content: ProgressContent; error?: never } | { content?: never; error: string };

export function buildProgressEntryContent(draft: ProgressEntryDraft): ProgressContentResult {
  if (draft.legacy) {
    const { halfPage: _halfPage, ...legacyContent } = draft.legacy;
    return { content: { ...legacyContent, wholeSurah: false } };
  }
  const pageCount = draft.pageCountText.trim() ? parsePageCount(draft.pageCountText) : null;
  if (draft.pageCountText.trim() && pageCount === null) {
    return { error: 'Бет санын 0.5 қадамымен енгізіңіз: мысалы, 1, 1.5 немесе 2' };
  }

  if (draft.mode === 'surah') {
    const surah = SURAHS.find((item) => item.number === Number(draft.surah));
    if (!surah) return { error: 'Тапсырған сүрені таңдаңыз' };
    return {
      content: {
        surah: surah.number,
        ayahFrom: 1,
        ayahTo: surah.ayahCount,
        wholeSurah: true,
        pageCount,
        pageFrom: null,
        pageTo: null,
        juz: null,
      },
    };
  }

  const pages = parsePageNumbers(draft.pagesText);
  if (!pages) return { error: 'Бет нөмірлерін 1–604 аралығында, үтірмен жазыңыз: 571, 572. Бір бетті қайталамаңыз.' };
  if (pageCount === null) return { error: 'Тапсырған бет санын енгізіңіз: мысалы, 1 немесе 1.5' };
  if (Math.ceil(pageCount) !== pages.length) return { error: 'Бет саны мен нөмірлерін сәйкестендіріңіз. Мысалы, 1.5 бет үшін: 571, 572.' };
  const surahNumber = getSurahForPage(pages[0]);
  const surah = SURAHS.find((item) => item.number === surahNumber);
  return {
    content: {
      pages,
      pageCount,
      wholeSurah: false,
      surah: surahNumber,
      ayahFrom: 1,
      ayahTo: surah?.ayahCount ?? 1,
      juz: getPageJuz(pages[0]),
    },
  };
}
