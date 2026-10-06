import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { formatJournalEntry } from '../src/data/quranPages';
import { WeeklyJournalTable } from '../src/components/common/WeeklyJournalTable';
import type { ProgressView, StudentView } from '../src/types/api';
import {
  applyDraftPageCount, buildProgressEntryContent, buildProgressEntryNote,
  createProgressEntryDraft, getEditableProgressNote, parsePageCount, updateDraftPages,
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
