import './helpers/test-environment.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import type { Pool } from 'mysql2/promise';
import { db } from '../server/config/database.js';
import { saveArticle } from '../server/repositories/article-repository.js';
import { getWeekArticles } from '../server/services/summary-service.js';
import { openSourceTestDatabase } from './helpers/source-database.js';

const testDatabase = process.env.MYSQL_TEST_DATABASE;
const source = `Weekly read test ${randomUUID()}`;
let database: Pool;

before(async () => {
  if (!testDatabase) return;
  database = await openSourceTestDatabase(testDatabase);
  const samples = [
    { title: 'Previous week', publishedAt: '2026-12-07T12:00:00Z' },
    { title: 'Before Monday in New York', publishedAt: '2026-12-14T04:59:59Z' },
    { title: 'Monday midnight in New York', publishedAt: '2026-12-14T05:00:00Z' },
    { title: 'Last second of Thursday in New York', publishedAt: '2026-12-18T04:59:59Z' },
    { title: 'Friday midnight in New York', publishedAt: '2026-12-18T05:00:00Z' },
    { title: 'No publication date', publishedAt: null },
  ];
  for (const sample of samples) {
    await saveArticle({
      ...sample, source, url: `https://example.test/weekly/${randomUUID()}`,
      excerpt: 'Saved feed excerpt.', body: 'Saved article body.',
    });
  }
});

after(async () => {
  if (!database) return;
  try {
    await database.execute('DELETE FROM articles WHERE source = ?', [source]);
  } finally {
    await db.end();
  }
});

test('weekly articles include Monday midnight through the end of today in New York', { skip: !testDatabase }, async () => {
  const timeZone = 'America/New_York';
  const today = '2026-12-17';

  const articles = await getWeekArticles(timeZone, today);
  const samples = articles.filter((article) => article.source === source);

  assert.equal(samples.length, 2);
  const latest = samples[0];
  const monday = samples[1];
  assert.equal(latest.title, 'Last second of Thursday in New York');
  assert.equal(monday.title, 'Monday midnight in New York');
  assert.equal(monday.publishedAt, '2026-12-14T05:00:00Z');
  assert.equal(monday.excerpt, 'Saved feed excerpt.');
  assert.equal(monday.body, 'Saved article body.');
});

test('Monday starts a new weekly article range', { skip: !testDatabase }, async () => {
  const timeZone = 'America/New_York';
  const today = '2026-12-14';

  const articles = await getWeekArticles(timeZone, today);
  const samples = articles.filter((article) => article.source === source);

  assert.equal(samples.length, 1);
  const article = samples[0];
  assert.equal(article.title, 'Monday midnight in New York');
});

test('weekly articles use the supplied time zone to decide which day an article belongs to', { skip: !testDatabase }, async () => {
  const timeZone = 'Asia/Tokyo';
  const today = '2026-12-14';

  const articles = await getWeekArticles(timeZone, today);
  const samples = articles.filter((article) => article.source === source);

  assert.equal(samples.length, 2);
  const earlier = samples[1];
  assert.equal(earlier.title, 'Before Monday in New York');
});
