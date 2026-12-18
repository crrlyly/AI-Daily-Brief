import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getDateStrip } from '../client/components/date-navigation.js';

test('date strip contains fourteen days ending with today', () => {
  const today = '2026-12-17';

  const dates = getDateStrip(today);

  assert.equal(dates.length, 14);
  assert.equal(dates[0], '2026-12-04');
  assert.equal(dates[13], today);
});

test('date strip moves its first and last dates forward tomorrow', () => {
  const today = '2026-12-17';
  const tomorrow = '2026-12-18';

  const original = getDateStrip(today);
  const nextDay = getDateStrip(tomorrow);

  assert.equal(original[0], '2026-12-04');
  assert.equal(nextDay[0], '2026-12-05');
  assert.equal(nextDay[13], tomorrow);
});
