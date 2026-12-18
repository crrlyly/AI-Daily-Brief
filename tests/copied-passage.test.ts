import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findCopiedPassage } from '../server/services/summary-service.js';

test('copied passage check returns the original matching twelve-word phrase', () => {
  const article = 'Our new model helps developers build faster applications with less code today.';
  const summary = 'Announcement: OUR NEW MODEL helps developers build faster applications, with less code today.';

  const phrase = findCopiedPassage(summary, article);

  assert.equal(phrase, 'OUR NEW MODEL helps developers build faster applications, with less code today');
});

test('copied passage check returns null for a rewritten summary', () => {
  const article = 'Our new model helps developers build faster applications with less code today.';
  const summary = 'Example introduced a model intended to reduce development work.';

  const phrase = findCopiedPassage(summary, article);

  assert.equal(phrase, null);
});
