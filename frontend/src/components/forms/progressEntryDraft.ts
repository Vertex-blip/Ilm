import { getPageJuz, getSurahForPage } from '../../data/quranPages';
import { SURAHS } from '../../data/surahs';
import type { ProgressInputPayload, ProgressType, ProgressView } from '../../types/api';

type ProgressContent = Pick<ProgressInputPayload, 'surah' | 'ayahFrom' | 'ayahTo' | 'pages' | 'pageCount' | 'wholeSurah' | 'pageFrom' | 'pageTo' | 'juz'>;
type EntryMode = 'pages' | 'range' | 'surah' | 'legacyAyahs';

export interface ProgressEntryDraft {
  mode: EntryMode;
  pagesText: string;
  pageFromText: string;
  pageToText: string;
  pageCountText: string;
  surah: string;
  countExplicit: boolean;
  modeCounts?: Partial<Record<EntryMode, string>>;
  legacy?: ProgressContent & {
    mode: EntryMode;
    halfPage: boolean;
  };
}

export function parsePageRange(fromText: string, toText: string): { from: number; to: number; length: number } | null {
  if (!/^\d+$/.test(fromText.trim()) || !/^\d+$/.test(toText.trim())) return null;
  const from = Number(fromText);
  const to = Number(toText);
  return from >= 1 && to <= 604 && from <= to ? { from, to, length: to - from + 1 } : null;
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

export function createProgressEntryDraft(entry?: ProgressView | null, type: ProgressType = entry?.type ?? 'NEW_MEMORIZATION'): ProgressEntryDraft {
  let pages = entry?.pages ?? [];
  if (!pages.length && entry?.pageFrom && entry.pageTo && entry.pageFrom <= entry.pageTo) {
    pages = Array.from({ length: entry.pageTo - entry.pageFrom + 1 }, (_, index) => entry.pageFrom! + index);
  }
  const legacyHalf = /0[.,]5|жарты/i.test(entry?.note ?? '');
  const count = entry?.submittedPageCount ?? (pages.length ? (legacyHalf ? 0.5 : pages.length) : null);
  const unsubmitted = ['-', '—', 'тапсырмады'].includes((entry?.note ?? '').trim().toLowerCase());
  const legacyAyahs = entry && !entry.wholeSurah && !pages.length && !unsubmitted;
  const halfPage = Boolean(entry && !entry.wholeSurah && entry.submittedPageCount == null && legacyHalf && pages.length);
  const mode: EntryMode = entry?.wholeSurah ? 'surah' : legacyAyahs ? 'legacyAyahs' : type === 'REVISION' ? 'range' : 'pages';
  return {
    mode,
    pagesText: pages.join(', '),
    pageFromText: pages.length ? String(Math.min(...pages)) : '',
    pageToText: pages.length ? String(Math.max(...pages)) : '',
    pageCountText: count === null ? '' : String(count),
    surah: entry ? String(entry.surah) : '',
    countExplicit: count !== null && count % 1 !== 0,
    // Keep stored content unchanged until the teacher edits its fields.
    legacy: entry ? {
      mode,
      surah: entry.surah,
      ayahFrom: entry.ayahFrom,
      ayahTo: entry.ayahTo,
      pageFrom: entry.pageFrom,
      pageTo: entry.pageTo,
      juz: entry.juz,
      pages: entry.pages ?? undefined,
      pageCount: entry.submittedPageCount ?? undefined,
      wholeSurah: entry.wholeSurah,
      halfPage,
    } : undefined,
  };
}

export function changeDraftMode(draft: ProgressEntryDraft, mode: EntryMode): ProgressEntryDraft {
  if (mode === draft.mode) return draft;
  const pages = parsePageNumbers(draft.pagesText);
  const range = parsePageRange(draft.pageFromText, draft.pageToText);
  const modeCounts = { ...draft.modeCounts, [draft.mode]: draft.pageCountText };
  const pageCountText = modeCounts[mode] ?? (mode === 'pages' && pages ? String(pages.length)
    : mode === 'range' && range ? String(range.length) : '');
  const count = parsePageCount(pageCountText);
  return { ...draft, mode, modeCounts, pageCountText, countExplicit: count !== null && count % 1 !== 0 };
}

export function changeDraftType(draft: ProgressEntryDraft, type: ProgressType): ProgressEntryDraft {
  if (draft.mode === 'surah' || draft.mode === 'legacyAyahs') return draft;
  const mode = type === 'REVISION' ? 'range' : 'pages';
  if (mode === draft.mode) return draft;
  const pages = parsePageNumbers(draft.pagesText);
  const range = parsePageRange(draft.pageFromText, draft.pageToText);
  const updated = draft.mode === 'pages' && pages
    ? { ...draft, pageFromText: String(Math.min(...pages)), pageToText: String(Math.max(...pages)) }
    : draft.mode === 'range' && range && !pages
      ? { ...draft, pagesText: Array.from({ length: range.length }, (_, index) => range.from + index).join(', ') }
      : draft;
  // Changing the lesson type keeps the entered amount, including a half page.
  return { ...changeDraftMode(updated, mode), pageCountText: draft.pageCountText, countExplicit: draft.countExplicit };
}

export function updateDraftRange(draft: ProgressEntryDraft, field: 'pageFromText' | 'pageToText', text: string): ProgressEntryDraft {
  const updated = { ...draft, [field]: text };
  const range = parsePageRange(updated.pageFromText, updated.pageToText);
  const count = parsePageCount(draft.pageCountText);
  const keepFraction = draft.countExplicit && count !== null && count % 1 !== 0 && range !== null && Math.ceil(count) === range.length;
  return {
    ...updated,
    pagesText: range ? Array.from({ length: range.length }, (_, index) => range.from + index).join(', ') : '',
    pageCountText: keepFraction ? draft.pageCountText : range ? String(range.length) : '',
    countExplicit: keepFraction,
    legacy: undefined,
  };
}

export function updateDraftPages(draft: ProgressEntryDraft, pagesText: string): ProgressEntryDraft {
  const pages = parsePageNumbers(pagesText);
  const count = parsePageCount(draft.pageCountText);
  const keepFraction = draft.countExplicit && count !== null && count % 1 !== 0 && pages !== null && Math.ceil(count) === pages.length;
  return {
    ...draft,
    pagesText,
    pageFromText: pages ? String(Math.min(...pages)) : '',
    pageToText: pages ? String(Math.max(...pages)) : '',
    pageCountText: keepFraction ? draft.pageCountText : pages ? String(pages.length) : '',
    countExplicit: keepFraction,
    legacy: undefined,
  };
}

export function applyDraftPageCount(draft: ProgressEntryDraft, count: number): ProgressEntryDraft | null {
  if (draft.mode === 'range') {
    const firstPage = Number(draft.pageFromText);
    if (!/^\d+$/.test(draft.pageFromText.trim()) || firstPage < 1 || firstPage > 604) {
      return { ...draft, pageCountText: String(count), countExplicit: true, legacy: undefined };
    }
    const lastPage = firstPage + Math.ceil(count) - 1;
    if (lastPage > 604) return null;
    return { ...draft, pageToText: String(lastPage), pagesText: Array.from({ length: Math.ceil(count) }, (_, index) => firstPage + index).join(', '), pageCountText: String(count), countExplicit: true, legacy: undefined };
  }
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
    pageFromText: String(firstPage),
    pageToText: String(firstPage + pageLength - 1),
    pageCountText: String(count),
    countExplicit: true,
    legacy: undefined,
  };
}

function hasOriginalContent(draft: ProgressEntryDraft): boolean {
  if (!draft.legacy) return false;
  return draft.legacy.mode === draft.mode ||
    (['pages', 'range'].includes(draft.legacy.mode) && ['pages', 'range'].includes(draft.mode));
}

export function buildProgressEntryNote(draft: ProgressEntryDraft, note: string): string | null {
  const parts = [note.trim(), hasOriginalContent(draft) && draft.legacy?.halfPage ? '0.5 бет' : ''].filter(Boolean);
  return parts.length ? parts.join('. ') : null;
}

type ProgressContentResult = { content: ProgressContent; error?: never } | { content?: never; error: string };

export function buildProgressEntryContent(draft: ProgressEntryDraft): ProgressContentResult {
  if (draft.legacy && hasOriginalContent(draft)) {
    const { halfPage: _halfPage, mode: _mode, ...legacyContent } = draft.legacy;
    // The API accepts either explicit numbers or a range, never both.
    if (legacyContent.pages?.length) {
      delete legacyContent.pageFrom;
      delete legacyContent.pageTo;
    }
    return { content: legacyContent };
  }
  const pageCount = draft.pageCountText.trim() ? parsePageCount(draft.pageCountText) : null;
  if (draft.pageCountText.trim() && pageCount === null) {
    return { error: 'Бет санын 0.5 қадамымен енгізіңіз: мысалы, 1, 1.5 немесе 2' };
  }

  if (draft.mode === 'range') {
    const range = parsePageRange(draft.pageFromText, draft.pageToText);
    if (!range) return { error: 'Бет аралығын 1–604 арасында енгізіңіз. Соңғы бет бастапқы беттен кем болмауы керек.' };
    if (pageCount === null) return { error: 'Тапсырған бет санын енгізіңіз: мысалы, 1 немесе 1.5' };
    if (Math.ceil(pageCount) !== range.length) return { error: 'Бет саны мен аралығын сәйкестендіріңіз. Мысалы, 1.5 бет: 571-беттен 572-бетке дейін.' };
    const surahNumber = getSurahForPage(range.from);
    return {
      content: {
        pageFrom: range.from,
        pageTo: range.to,
        pageCount,
        wholeSurah: false,
        surah: surahNumber,
        ayahFrom: 1,
        ayahTo: SURAHS.find((item) => item.number === surahNumber)?.ayahCount ?? 1,
        juz: getPageJuz(range.from),
      },
    };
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
