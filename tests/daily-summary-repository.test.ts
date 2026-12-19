import './helpers/test-environment.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import { db } from '../server/config/database.js';
import { getDailySummary, saveDailySummary } from '../server/repositories/daily-summary-repository.js';
import { openSourceTestDatabase } from './helpers/source-database.js';

const testDatabase = process.env.MYSQL_TEST_DATABASE;
// A unique storage key keeps these samples separate from every other test run.
const timeZone = `test-${randomUUID()}`;
let database: Pool;

before(async () => {
  if (testDatabase) database = await openSourceTestDatabase(testDatabase);
});

after(async () => {
  if (!database) return;
  try {
    await database.execute('DELETE FROM daily_summaries WHERE time_zone = ?', [timeZone]);
  } finally {
    await db.end();
  }
});

test('saving a daily summary preserves its content and original links', { skip: !testDatabase }, async () => {
  const date = '2026-12-10';
  const content = {
    heading: 'Preview for 2026-12-10 · Example Publisher',
    summary: 'Example Publisher released a streaming model.',
    sources: [{
      title: 'Example release',
      url: 'https://example.test/streaming-model',
      source: 'Example Publisher',
      coverage: 'Article text',
      summary: 'Example Publisher released a streaming model.',
      keyPoints: ['The model supports streaming audio.', 'It accepts microphone input.', 'It is available through an API.'],
      whyItMatters: 'Developers can transcribe microphone audio while a user speaks.',
    }],
  };

  const articleCount = 3;
  await saveDailySummary(date, timeZone, content, articleCount);
  const [rows] = await database.execute<RowDataPacket[]>(
    'SELECT CAST(content AS CHAR) AS content, article_count FROM daily_summaries WHERE summary_date = ? AND time_zone = ?',
    [date, timeZone],
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].article_count, articleCount);
  const storedContent = JSON.parse(rows[0].content);
  assert.equal(storedContent.heading, content.heading);
  assert.equal(storedContent.summary, content.summary);
  assert.equal(storedContent.sources.length, 1);
  assert.equal(storedContent.sources[0].title, content.sources[0].title);
  assert.equal(storedContent.sources[0].url, content.sources[0].url);
  assert.equal(storedContent.sources[0].source, content.sources[0].source);
  assert.equal(storedContent.sources[0].coverage, content.sources[0].coverage);
  assert.equal(storedContent.sources[0].summary, content.sources[0].summary);
  assert.equal(storedContent.sources[0].keyPoints.length, 3);
  assert.equal(storedContent.sources[0].keyPoints[0], content.sources[0].keyPoints[0]);
  assert.equal(storedContent.sources[0].keyPoints[1], content.sources[0].keyPoints[1]);
  assert.equal(storedContent.sources[0].keyPoints[2], content.sources[0].keyPoints[2]);
  assert.equal(storedContent.sources[0].whyItMatters, content.sources[0].whyItMatters);

  const saved = await getDailySummary(date, timeZone);
  assert.equal(saved !== null, true);
  assert.equal(saved?.date, date);
  assert.equal(saved?.timeZone, timeZone);
  assert.equal(saved?.articleCount, articleCount);
  assert.equal(saved?.content.heading, content.heading);
  assert.equal(saved?.content.summary, content.summary);
  assert.equal(saved?.content.sources[0].url, content.sources[0].url);
  assert.equal(saved?.content.sources[0].keyPoints?.length, 3);
  assert.equal(saved?.content.sources[0].keyPoints?.[0], content.sources[0].keyPoints[0]);
  assert.equal(saved?.content.sources[0].keyPoints?.[1], content.sources[0].keyPoints[1]);
  assert.equal(saved?.content.sources[0].keyPoints?.[2], content.sources[0].keyPoints[2]);
  assert.equal(saved?.content.sources[0].whyItMatters, content.sources[0].whyItMatters);
  assert.equal(Boolean(saved?.createdAt), true);
  assert.equal(saved?.updatedAt, saved?.createdAt);
});

test('saving a daily summary again updates one row and keeps its creation time', { skip: !testDatabase }, async () => {
  const date = '2026-12-11';
  const original = { heading: 'Original heading', summary: 'Original summary.', sources: [] };
  const replacement = { heading: 'Updated heading', summary: 'Updated summary.', sources: [] };

  await saveDailySummary(date, timeZone, original, 1);
  const beforeUpdate = await getDailySummary(date, timeZone);
  await saveDailySummary(date, timeZone, replacement, 2);
  const afterUpdate = await getDailySummary(date, timeZone);
  const [rows] = await database.execute<RowDataPacket[]>(
    'SELECT summary_date FROM daily_summaries WHERE summary_date = ? AND time_zone = ?',
    [date, timeZone],
  );

  assert.equal(rows.length, 1);
  assert.equal(beforeUpdate !== null, true);
  assert.equal(afterUpdate !== null, true);
  assert.equal(afterUpdate?.content.heading, replacement.heading);
  assert.equal(afterUpdate?.content.summary, replacement.summary);
  assert.equal(afterUpdate?.content.sources.length, 0);
  assert.equal(afterUpdate?.articleCount, 2);
  assert.equal(afterUpdate?.createdAt, beforeUpdate?.createdAt);
  const creationTime = Date.parse(afterUpdate?.createdAt ?? '');
  const updateTime = Date.parse(afterUpdate?.updatedAt ?? '');
  assert.equal(updateTime >= creationTime, true);
});

test('reading a day without a saved summary returns null', { skip: !testDatabase }, async () => {
  const date = '2026-12-12';

  const saved = await getDailySummary(date, timeZone);

  assert.equal(saved, null);
});
