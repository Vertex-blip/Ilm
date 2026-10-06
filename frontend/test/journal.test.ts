import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { formatJournalEntry } from '../src/data/quranPages';
import { WeeklyJournalTable } from '../src/components/common/WeeklyJournalTable';
import { ProgressEntryFields } from '../src/components/forms/ProgressEntryFields';
import { AddProgressModal } from '../src/components/forms/AddProgressModal';
import type { ProgressView, StudentView } from '../src/types/api';
import {
  applyDraftPageCount, buildProgressEntryContent, buildProgressEntryNote,
  changeDraftMode, changeDraftType, createProgressEntryDraft, getEditableProgressNote,
  parsePageCount, updateDraftPages, updateDraftRange,
} from '../src/components/forms/progressEntryDraft';

const base: ProgressView = {
  id: 1, studentId: 1, date: '2026-09-21', surah: 88, ayahFrom: 1, ayahTo: 26,
  pageFrom: 571, pageTo: 571, juz: null, type: 'NEW_MEMORIZATION', quality: 'GOOD',
  note: null, recordedBy: 2, createdAt: '', updatedAt: '', weeklyPageCount: 1,
  pages: [571], pageCount: 1, submittedPageCount: 1, wholeSurah: false,
};

describe('Journal page numbers, fractional amounts and whole surahs', () => {
  it('shows only the actual submitted page numbers', () => {
    assert.equal(formatJournalEntry(base).shortText, '571');
    const two = { ...base, pages: [571, 572], pageTo: 572, pageCount: 2, submittedPageCount: 2 };
    assert.equal(formatJournalEntry(two).shortText, '571,572');
    const nonconsecutive = { ...two, pages: [571, 573], pageTo: 573 };
    assert.equal(formatJournalEntry(nonconsecutive).pagesText, '571,573');
    assert.equal(formatJournalEntry(nonconsecutive).pageCount, 2);
  });

  it('keeps 1.5 pages and ignores incidental half-page text in typed entries', () => {
    const entry = { ...base, pages: [571, 572], pageTo: 572, pageCount: 1.5, submittedPageCount: 1.5, note: '0.5 бет қате болды' };
    const formatted = formatJournalEntry(entry);
    assert.equal(formatted.shortText, '571,572 (1.5)');
    assert.equal(formatted.countText, '1.5 бет');
    assert.equal(formatted.pageCount, 1.5);
    const redo = formatJournalEntry({ ...entry, note: 'қайт.', pageCount: 0, weeklyPageCount: 0 });
    assert.equal(redo.pageCount, 0);
    assert.match(redo.shortText, /1\.5/);
  });

  it('shows a whole surah by name without inventing a page amount', () => {
    const entry = { ...base, wholeSurah: true, pages: null, pageFrom: null, pageTo: null, pageCount: 0, submittedPageCount: null, weeklyPageCount: 0 };
    assert.deepEqual(formatJournalEntry(entry), {
      pagesText: 'Ғашия сүресі', shortText: 'Ғашия сүресі', countText: '',
      statusText: 'Жақсы', variant: 'success', pageCount: 0,
    });
    assert.equal(formatJournalEntry({ ...entry, pageCount: 0.5, submittedPageCount: 0.5 }).countText, '0.5 бет');
  });

  it('keeps old page ranges and half-page records readable as page numbers', () => {
    const legacy = { ...base, pages: null, pageFrom: 571, pageTo: 572, pageCount: 2, submittedPageCount: null };
    assert.equal(formatJournalEntry(legacy).shortText, '571,572');
    assert.equal(formatJournalEntry({ ...legacy, pageTo: 571, pageCount: 0.5, note: '0.5 бет' }).shortText, '571 (0.5)');
  });

  it('renders Saturday entries separately from weekday totals for both types', () => {
    const weekDates = ['2026-09-21', '2026-09-22', '2026-09-23', '2026-09-24', '2026-09-25', '2026-09-26'];
    const weekday = { ...base, pages: [571, 572], pageTo: 572, pageCount: 1.5, submittedPageCount: 1.5, weeklyPageCount: 1.5 };
    const saturday = { ...weekday, id: 2, date: weekDates[5], pages: [580, 581], pageFrom: 580, pageTo: 581, weeklyPageCount: 0 };
    const entries: ProgressView[] = [weekday, saturday, { ...weekday, id: 3, type: 'REVISION' }, { ...saturday, id: 4, type: 'REVISION' }];
    const student = { id: 1, fullName: 'Test student' } as StudentView;
    const html = renderToStaticMarkup(React.createElement(WeeklyJournalTable, {
      students: [student], weekDates, entries, groupCode: 'GROUP_1', isCurrentWeek: false,
      onSelectCell() {}, onPrevWeek() {}, onNextWeek() {}, onCurrentWeek() {},
    }));
    assert.equal((html.match(/>1\.5 б\.<\/td>/g) ?? []).length, 2);
    assert.match(html, /580,581 \(1\.5\)/);
    assert.doesNotMatch(html, />3 б\.<\/td>/);
  });
});

describe('Revision keeps page ranges while memorization uses explicit pages', () => {
  it('renders revision from/to inputs and keeps memorization page lists', () => {
    const revision = renderToStaticMarkup(React.createElement(ProgressEntryFields, {
      value: createProgressEntryDraft(null, 'REVISION'), type: 'REVISION', onChange() {}, onError() {},
    }));
    assert.match(revision, /Қай беттен/);
    assert.match(revision, /Қай бетке дейін/);
    assert.match(revision, />Сүре<\/button>/);
    assert.doesNotMatch(revision, /Бір бет: 571/);
    const memorization = renderToStaticMarkup(React.createElement(ProgressEntryFields, {
      value: createProgressEntryDraft(), type: 'NEW_MEMORIZATION', onChange() {}, onError() {},
    }));
    assert.match(memorization, /Бір бет: 571. Екі бет: 571, 572/);
    assert.doesNotMatch(memorization, /Қай бетке дейін/);
    const modal = renderToStaticMarkup(React.createElement(AddProgressModal, {
      isOpen: true, studentId: 1, initialType: 'REVISION', onClose() {}, onSuccess() {},
    }));
    assert.match(modal, /Қай беттен/);
    assert.ok(modal.indexOf('Сабақ түрі') < modal.indexOf('Қай беттен'));
  });

  it('submits a revision range and accepts a fractional amount', () => {
    let draft = updateDraftRange(createProgressEntryDraft(null, 'REVISION'), 'pageFromText', '571');
    draft = updateDraftRange(draft, 'pageToText', '572');
    const content = buildProgressEntryContent(draft).content!;
    assert.equal(content.pageFrom, 571);
    assert.equal(content.pageTo, 572);
    assert.equal(content.pageCount, 2);
    assert.equal(content.pages, undefined);
    const fractional = buildProgressEntryContent({ ...draft, pageCountText: '1,5' }).content!;
    assert.equal(fractional.pageCount, 1.5);
    assert.equal(fractional.pageTo, 572);
    assert.ok(buildProgressEntryContent({ ...draft, pageToText: '570' }).error);
    assert.ok(buildProgressEntryContent({ ...draft, pageCountText: '3' }).error);
    const preset = applyDraftPageCount(draft, 0.5)!;
    assert.equal(buildProgressEntryContent(preset).content?.pageTo, 571);
    assert.equal(buildProgressEntryContent(preset).content?.pageCount, 0.5);
  });

  it('formats revision ranges while preserving whole-surah labels for both types', () => {
    const range = { ...base, type: 'REVISION' as const, pages: null, pageFrom: 571, pageTo: 572, submittedPageCount: null, pageCount: 2 };
    assert.equal(formatJournalEntry(range).shortText, '571–572');
    assert.equal(formatJournalEntry({ ...range, pages: [571, 572], submittedPageCount: 1.5, pageCount: 1.5 }).shortText, '571–572 (1.5)');
    assert.equal(formatJournalEntry({ ...range, pages: [571, 573] }).shortText, '571,573');
    const wholeSurah = { ...range, wholeSurah: true, pageFrom: null, pageTo: null, pages: null, pageCount: 0 };
    assert.equal(formatJournalEntry(wholeSurah).shortText, 'Ғашия сүресі');
    assert.equal(formatJournalEntry({ ...wholeSurah, type: 'NEW_MEMORIZATION' }).shortText, 'Ғашия сүресі');
  });

  it('preserves old revision half-page ranges and partial ayahs when editing notes', () => {
    const entry = { ...base, type: 'REVISION' as const, pages: null, pageTo: 575, submittedPageCount: null, pageCount: 0.5, note: '0.5 бет' };
    const draft = createProgressEntryDraft(entry);
    assert.equal(draft.mode, 'range');
    const content = buildProgressEntryContent(draft).content!;
    assert.equal(content.pageFrom, 571);
    assert.equal(content.pageTo, 575);
    assert.equal(content.pageCount, undefined);
    assert.equal(buildProgressEntryNote(draft, 'Ескертпе'), 'Ескертпе. 0.5 бет');
    const changedType = changeDraftType(draft, 'NEW_MEMORIZATION');
    assert.equal(buildProgressEntryContent(changedType).content?.pageTo, 575);
    assert.equal(buildProgressEntryContent(changedType).content?.pageCount, undefined);
    assert.equal(buildProgressEntryNote(changedType, 'Ескертпе'), 'Ескертпе. 0.5 бет');
    const ayahs = { ...entry, pageFrom: null, pageTo: null, note: null, ayahFrom: 3, ayahTo: 7 };
    assert.equal(buildProgressEntryContent(createProgressEntryDraft(ayahs)).content?.ayahFrom, 3);
    const ayahDraft = createProgressEntryDraft(ayahs);
    const restoredAyahs = changeDraftMode(changeDraftMode(ayahDraft, 'surah'), 'legacyAyahs');
    assert.equal(buildProgressEntryContent(restoredAyahs).content?.ayahFrom, 3);
  });

  it('keeps explicit revision page gaps intact until the range is edited', () => {
    const entry = { ...base, type: 'REVISION' as const, pages: [571, 573], pageTo: 573, submittedPageCount: 2, pageCount: 2 };
    const draft = createProgressEntryDraft(entry);
    assert.deepEqual(buildProgressEntryContent(draft).content?.pages, [571, 573]);
    const edited = updateDraftRange(draft, 'pageToText', '574');
    const content = buildProgressEntryContent(edited).content!;
    assert.equal(content.pages, undefined);
    assert.equal(content.pageFrom, 571);
    assert.equal(content.pageTo, 574);
    assert.equal(content.pageCount, 4);
  });

  it('retains page selections and amounts when switching type or content mode', () => {
    const entry = { ...base, pages: [571, 573], pageTo: 573, submittedPageCount: 1.5, pageCount: 1.5 };
    const draft = createProgressEntryDraft(entry);
    const revision = changeDraftType(draft, 'REVISION');
    assert.equal(revision.mode, 'range');
    assert.equal(revision.pageCountText, '1.5');
    const memorization = changeDraftType(revision, 'NEW_MEMORIZATION');
    assert.deepEqual(buildProgressEntryContent(memorization).content?.pages, [571, 573]);
    assert.equal(buildProgressEntryContent(memorization).content?.pageCount, 1.5);
    const surah = changeDraftMode(draft, 'surah');
    assert.equal(surah.pageCountText, '');
    assert.equal(buildProgressEntryContent(surah).content?.wholeSurah, true);
    const restored = changeDraftMode(surah, 'pages');
    assert.equal(restored.pageCountText, '1.5');
    assert.deepEqual(buildProgressEntryContent(restored).content?.pages, [571, 573]);
    const originalRange = createProgressEntryDraft({ ...base, type: 'REVISION', pages: null, pageTo: 572, submittedPageCount: 1.5, pageCount: 1.5 });
    const returnedRange = changeDraftMode(changeDraftMode(originalRange, 'surah'), 'range');
    assert.equal(buildProgressEntryContent(returnedRange).content?.pageCount, 1.5);
    assert.equal(buildProgressEntryContent(returnedRange).content?.pageTo, 572);
  });
});

describe('Journal entry editing', () => {
  it('accepts decimal comma and dot and builds a 1.5-page selection', () => {
    assert.equal(parsePageCount('1.5'), 1.5);
    assert.equal(parsePageCount('1,5'), 1.5);
    assert.equal(parsePageCount('1.25'), null);
    const draft = applyDraftPageCount(updateDraftPages(createProgressEntryDraft(), '571'), 1.5)!;
    const result = buildProgressEntryContent(draft);
    assert.deepEqual(result.content?.pages, [571, 572]);
    assert.equal(result.content?.pageCount, 1.5);
    assert.equal(result.content?.wholeSurah, false);
    assert.equal(applyDraftPageCount(updateDraftPages(createProgressEntryDraft(), '604'), 1.5), null);
  });

  it('preserves the actual nonconsecutive page numbers when changing volume', () => {
    const draft = updateDraftPages(createProgressEntryDraft(), '571,573');
    const changed = applyDraftPageCount(draft, 1.5)!;
    assert.deepEqual(buildProgressEntryContent(changed).content?.pages, [571, 573]);
    assert.equal(buildProgressEntryContent(changed).content?.pageCount, 1.5);
  });

  it('reopens fractional redo entries without changing their raw amount or notes', () => {
    const entry = { ...base, pages: [571, 572], pageTo: 572, submittedPageCount: 1.5, pageCount: 0, weeklyPageCount: 0, note: 'қайт.' };
    const reopened = buildProgressEntryContent(createProgressEntryDraft(entry));
    assert.equal(reopened.content?.pageCount, 1.5);
    assert.deepEqual(reopened.content?.pages, [571, 572]);
    const note = '0.5 беттен бастады';
    assert.equal(getEditableProgressNote({ ...entry, note }), note);
  });

  it('builds a whole surah without requiring a fabricated page amount', () => {
    const draft = { ...createProgressEntryDraft(), mode: 'surah' as const, surah: '88' };
    const result = buildProgressEntryContent(draft);
    assert.equal(result.content?.wholeSurah, true);
    assert.equal(result.content?.ayahTo, 26);
    assert.equal(result.content?.pageCount, null);
    assert.equal(result.content?.pageFrom, null);
  });

  it('keeps old partial ayah records intact when only the note is edited', () => {
    const entry = { ...base, pages: null, pageFrom: null, pageTo: null, wholeSurah: false, submittedPageCount: null, ayahFrom: 3, ayahTo: 7 };
    const draft = createProgressEntryDraft(entry);
    assert.equal(draft.mode, 'legacyAyahs');
    const result = buildProgressEntryContent(draft);
    assert.equal(result.content?.wholeSurah, false);
    assert.equal(result.content?.ayahFrom, 3);
    assert.equal(result.content?.ayahTo, 7);
    assert.equal(result.content?.pageCount, undefined);
  });

  it('keeps legacy half-page ranges and their redo status when saving a note', () => {
    const entry = { ...base, pages: null, pageTo: 572, submittedPageCount: null, pageCount: 0, note: 'қайт. 0.5 бет' };
    const draft = createProgressEntryDraft(entry);
    const result = buildProgressEntryContent(draft);
    assert.equal(result.content?.pageFrom, 571);
    assert.equal(result.content?.pageTo, 572);
    assert.equal(result.content?.pages, undefined);
    const note = buildProgressEntryNote(draft, 'қайт. мұғалім ескертпесі');
    assert.match(note!, /^қайт\./);
    assert.match(note!, /0\.5 бет/);
  });

  it('recognizes padded, capitalized legacy unsubmitted markers', () => {
    const entry = { ...base, pages: null, pageFrom: null, pageTo: null, submittedPageCount: null, pageCount: 0, note: '  Тапсырмады  ' };
    assert.equal(createProgressEntryDraft(entry).mode, 'pages');
  });
});
