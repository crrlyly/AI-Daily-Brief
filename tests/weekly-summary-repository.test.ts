import './helpers/test-environment.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import { db } from '../server/config/database.js';
import { getWeeklySummary, saveWeeklySummary } from '../server/repositories/weekly-summary-repository.js';
import { openSourceTestDatabase } from './helpers/source-database.js';

const testDatabase = process.env.MYSQL_TEST_DATABASE;
// Reserve a unique key so cleanup cannot remove another run's saved overview.
const timeZone = `test-${randomUUID()}`;
let database: Pool;

before(async () => {
  if (testDatabase) database = await openSourceTestDatabase(testDatabase);
});

after(async () => {
  if (!database) return;
  try {
    await database.execute('DELETE FROM weekly_summaries WHERE time_zone = ?', [timeZone]);
  } finally {
    await db.end();
  }
});

test('saving a weekly overview preserves the paragraph, links, and date range', { skip: !testDatabase }, async () => {
  const weekStart = '2026-12-14';
  const throughDate = '2026-12-17';
  const content = {
    title: 'New tools for streaming audio apps',
    summary: 'Acme released a streaming API and a JavaScript SDK.',
    sources: [{ title: 'Streaming API', url: 'https://example.test/streaming', source: 'Acme' }],
  };

  await saveWeeklySummary(weekStart, throughDate, timeZone, content);
  const [rows] = await database.execute<RowDataPacket[]>(
    `SELECT DATE_FORMAT(week_start, '%Y-%m-%d') AS weekStart,
            DATE_FORMAT(through_date, '%Y-%m-%d') AS throughDate,
            time_zone AS timeZone, CAST(content AS CHAR) AS content
     FROM weekly_summaries WHERE week_start = ? AND time_zone = ?`,
    [weekStart, timeZone],
  );
  assert.equal(rows.length, 1);
  const row = rows[0];
  const storedContent = JSON.parse(row.content);
  assert.equal(row.weekStart, weekStart);
  assert.equal(row.throughDate, throughDate);
  assert.equal(row.timeZone, timeZone);
  assert.equal(storedContent.summary, content.summary);
  assert.equal(storedContent.title, content.title);
  assert.equal(storedContent.sources.length, 1);
  assert.equal(storedContent.sources[0].title, content.sources[0].title);
  assert.equal(storedContent.sources[0].url, content.sources[0].url);
  assert.equal(storedContent.sources[0].source, content.sources[0].source);

  const saved = await getWeeklySummary(weekStart, timeZone);
  assert.equal(saved !== null, true);
  assert.equal(saved?.weekStart, weekStart);
  assert.equal(saved?.throughDate, throughDate);
  assert.equal(saved?.timeZone, timeZone);
  assert.equal(saved?.content.summary, content.summary);
  assert.equal(saved?.content.title, content.title);
  assert.equal(saved?.content.sources.length, 1);
  assert.equal(saved?.content.sources[0].title, content.sources[0].title);
  assert.equal(saved?.content.sources[0].url, content.sources[0].url);
  assert.equal(saved?.content.sources[0].source, content.sources[0].source);
  assert.equal(Boolean(saved?.createdAt), true);
  assert.equal(saved?.updatedAt, saved?.createdAt);
});

test('saving a weekly overview again updates one row and preserves its creation time', { skip: !testDatabase }, async () => {
  const weekStart = '2026-12-07';
  const original = { summary: 'The first weekly overview.', sources: [] };
  const replacement = {
    title: 'An updated set of developer tools',
    summary: 'An updated weekly overview with a new SDK.',
    sources: [{ title: 'New SDK', url: 'https://example.test/sdk', source: 'Acme' }],
  };
  await saveWeeklySummary(weekStart, '2026-12-08', timeZone, original);
  const beforeUpdate = await getWeeklySummary(weekStart, timeZone);

  await saveWeeklySummary(weekStart, '2026-12-11', timeZone, replacement);
  const afterUpdate = await getWeeklySummary(weekStart, timeZone);
  const [rows] = await database.execute<RowDataPacket[]>(
    'SELECT week_start FROM weekly_summaries WHERE week_start = ? AND time_zone = ?',
    [weekStart, timeZone],
  );

  assert.equal(rows.length, 1);
  assert.equal(beforeUpdate !== null, true);
  assert.equal(afterUpdate !== null, true);
  assert.equal(afterUpdate?.weekStart, weekStart);
  assert.equal(afterUpdate?.throughDate, '2026-12-11');
  assert.equal(afterUpdate?.timeZone, timeZone);
  assert.equal(afterUpdate?.content.summary, replacement.summary);
  assert.equal(afterUpdate?.content.title, replacement.title);
  assert.equal(afterUpdate?.content.sources.length, 1);
  assert.equal(afterUpdate?.content.sources[0].title, replacement.sources[0].title);
  assert.equal(afterUpdate?.content.sources[0].url, replacement.sources[0].url);
  assert.equal(afterUpdate?.content.sources[0].source, replacement.sources[0].source);
  assert.equal(afterUpdate?.createdAt, beforeUpdate?.createdAt);
  const creationTime = Date.parse(afterUpdate?.createdAt ?? '');
  const updateTime = Date.parse(afterUpdate?.updatedAt ?? '');
  assert.equal(updateTime >= creationTime, true);
});

test('reading a week without a saved overview returns null', { skip: !testDatabase }, async () => {
  const weekStart = '2026-12-21';

  const saved = await getWeeklySummary(weekStart, timeZone);

  assert.equal(saved, null);
});
