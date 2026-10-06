import type { ProgressView } from '../types/api';
import { SURAHS } from './surahs';

// Starting page of each Surah in standard 604-page Mushaf al-Madinah
export const SURAH_START_PAGES: Record<number, number> = {
  1: 1, 2: 2, 3: 50, 4: 77, 5: 106, 6: 128, 7: 151, 8: 177, 9: 187, 10: 208,
  11: 221, 12: 235, 13: 249, 14: 255, 15: 262, 16: 267, 17: 282, 18: 293, 19: 305, 20: 312,
  21: 322, 22: 332, 23: 342, 24: 350, 25: 359, 26: 367, 27: 377, 28: 385, 29: 396, 30: 404,
  31: 411, 32: 415, 33: 418, 34: 428, 35: 434, 36: 440, 37: 446, 38: 453, 39: 458, 40: 467,
  41: 477, 42: 483, 43: 489, 44: 496, 45: 499, 46: 502, 47: 507, 48: 511, 49: 515, 50: 518,
  51: 520, 52: 523, 53: 526, 54: 528, 55: 531, 56: 534, 57: 537, 58: 542, 59: 545, 60: 549,
  61: 551, 62: 553, 63: 554, 64: 556, 65: 558, 66: 560, 67: 562, 68: 564, 69: 566, 70: 568,
  71: 570, 72: 572, 73: 574, 74: 575, 75: 577, 76: 578, 77: 580, 78: 582, 79: 583, 80: 585,
  81: 586, 82: 587, 83: 587, 84: 589, 85: 590, 86: 591, 87: 591, 88: 592, 89: 593, 90: 594,
  91: 595, 92: 595, 93: 596, 94: 596, 95: 597, 96: 597, 97: 598, 98: 598, 99: 599, 100: 599,
  101: 600, 102: 600, 103: 601, 104: 601, 105: 601, 106: 602, 107: 602, 108: 602, 109: 603, 110: 603,
  111: 603, 112: 604, 113: 604, 114: 604,
};

// Start page for each of the 30 Juz
export const JUZ_START_PAGES: number[] = [
  1, 22, 42, 62, 82, 102, 122, 142, 162, 182,
  202, 222, 242, 262, 282, 302, 322, 342, 362, 382,
  402, 422, 442, 462, 482, 502, 522, 542, 562, 582
];

/**
 * Returns the Juz (1..30) for a given page number (1..604).
 */
export function getPageJuz(page: number): number {
  if (page < 1) return 1;
  if (page >= 582) return 30;
  for (let j = 29; j >= 1; j--) {
    if (page >= JUZ_START_PAGES[j - 1]) {
      return j;
    }
  }
  return 1;
}

/**
 * Returns the page range { pageFrom, pageTo } for a given Juz (1..30).
 */
export function getJuzPageRange(juz: number): { pageFrom: number; pageTo: number } {
  if (juz < 1) juz = 1;
  if (juz > 30) juz = 30;
  const pageFrom = JUZ_START_PAGES[juz - 1];
  const pageTo = juz === 30 ? 604 : JUZ_START_PAGES[juz] - 1;
  return { pageFrom, pageTo };
}

/**
 * Returns the Surah number for a given page (1..604).
 */
export function getSurahForPage(page: number): number {
  if (page <= 1) return 1;
  if (page >= 604) return 112;
  for (let s = 114; s >= 1; s--) {
    if (page >= SURAH_START_PAGES[s]) {
      return s;
    }
  }
  return 1;
}

export interface FormattedEntry {
  pagesText: string;
  countText: string;
  statusText: string;
  shortText: string;
  variant: 'success' | 'warning' | 'danger' | 'muted' | 'empty';
  pageCount: number;
}

export function getSurahTitle(surah: number): string {
  const name = SURAHS.find((s) => s.number === surah)?.nameKz;
  return name ? `${name.replace(/^Әл-/, '')} сүресі` : `${surah}-сүре`;
}

function formatPageRanges(pages: number[]): string {
  const sorted = [...new Set(pages)].sort((left, right) => left - right);
  const ranges: string[] = [];
  for (let index = 0; index < sorted.length; index++) {
    const first = sorted[index];
    let last = first;
    while (sorted[index + 1] === last + 1) last = sorted[++index];
    ranges.push(first === last ? String(first) : `${first}–${last}`);
  }
  return ranges.join(',');
}

/** Formats the submitted pages or surah; credited amounts come from the backend. */
export function formatJournalEntry(entry?: ProgressView | null): FormattedEntry {
  if (!entry) {
    return { pagesText: '—', countText: '', statusText: 'Тапсырылмады', shortText: '—', variant: 'empty', pageCount: 0 };
  }

  const note = (entry.note || '').trim().toLowerCase();
  const pages = entry.pages ?? (entry.pageFrom && entry.pageTo
    ? Array.from({ length: entry.pageTo - entry.pageFrom + 1 }, (_, index) => entry.pageFrom! + index)
    : []);
  const pageNumbers = entry.type === 'REVISION' ? formatPageRanges(pages) : pages.join(',');
  const surahText = entry.wholeSurah ? getSurahTitle(entry.surah) : '';
  const subject = surahText || pageNumbers;
  const halfNote = note.includes('0.5') || note.includes('жарты');
  // Legacy responses remain readable while a deployment is updating.
  const legacyCount = pages.length ? (halfNote ? 0.5 : pages.length) : 1;
  const count = entry.pageCount ?? legacyCount;
  const submittedCount = entry.submittedPageCount ?? count;
  const hasFraction = subject && submittedCount > 0 && !Number.isInteger(submittedCount);
  const shortText = hasFraction ? `${subject} (${submittedCount})` : subject;

  if (note === '-' || note === '—' || note === 'тапсырмады') {
    return { pagesText: 'Тапсырмады', countText: '—', statusText: 'Тапсырмады (-)', shortText: '—', variant: 'muted', pageCount: 0 };
  }
  if (note.startsWith('қайт')) {
    return {
      pagesText: subject || 'Қайталауға қалды', countText: 'қайт.', statusText: 'Қайталауға қалды (қайт.)',
      shortText: shortText ? `қайт. (${shortText})` : 'қайт.', variant: 'warning', pageCount: entry.pageCount ?? 0,
    };
  }
  if (note.includes('нашар')) {
    return {
      pagesText: subject || 'Нашар', countText: submittedCount > 0 ? `${submittedCount} бет` : 'нашар', statusText: 'Нашар',
      shortText: shortText ? `${shortText} (нашар)` : 'нашар', variant: 'danger',
      pageCount: entry.pageCount ?? (pages.length ? pages.length : 0),
    };
  }

  const statusText = entry.quality === 'EXCELLENT' ? 'Өте жақсы' : entry.quality === 'GOOD' ? 'Жақсы' : 'Қайталау';
  const variant: FormattedEntry['variant'] = entry.quality === 'NEEDS_WORK' ? 'warning' : 'success';
  if (subject) {
    return {
      pagesText: subject, countText: submittedCount > 0 ? `${submittedCount} бет` : '', statusText,
      shortText, variant, pageCount: count,
    };
  }

  const surahName = SURAHS.find((s) => s.number === entry.surah)?.nameKz ?? `${entry.surah}-сүре`;
  return {
    pagesText: `${surahName}, ${entry.ayahFrom}–${entry.ayahTo} аят`, countText: '', statusText,
    shortText: `${surahName}, ${entry.ayahFrom}–${entry.ayahTo}`, variant, pageCount: count,
  };
}
