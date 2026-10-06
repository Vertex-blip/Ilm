import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatDate } from '../src/utils/dates';

describe('Display dates', () => {
  it('uses clear numeric dates without relying on Kazakh month-name support', () => {
    assert.equal(formatDate('2026-09-21'), '21.09.2026');
    assert.equal(formatDate('2026-01-05'), '05.01.2026');
    assert.equal(formatDate('2024-02-29'), '29.02.2024');
  });
  it('preserves calendar dates and formats timestamps in the school time zone', () => {
    assert.equal(formatDate('2026-09-21T23:30:00Z'), '22.09.2026');
    assert.equal(formatDate(new Date('2026-09-21T00:00:00Z')), '21.09.2026');
  });
  it('does not silently change invalid dates or throw while rendering', () => {
    assert.equal(formatDate('2026-02-30'), '2026-02-30');
    assert.equal(formatDate('invalid'), 'invalid');
    assert.equal(formatDate(new Date(NaN)), '');
  });
});
