import '../helpers/test-environment.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import { db } from '../../server/config/database.js';
import { saveArticle } from '../../server/repositories/article-repository.js';
import { openSourceTestDatabase } from '../helpers/source-database.js';
import { startTestServer, stopTestServer } from '../helpers/source-http.js';

const testDatabase = process.env.MYSQL_TEST_DATABASE;
const source = `Update check ${randomUUID()}`;
const timeZone = 'America/New_York';
let database: Pool;
let app: Awaited<ReturnType<typeof startTestServer>>;

before(async () => {
  process.env.NEWSLETTER_TIME_ZONE = timeZone;
  delete process.env.OLLAMA_BASE_URL;
  delete process.env.OLLAMA_MODEL;
  delete process.env.OLLAMA_AUTH_TOKEN;
  delete process.env.OLLAMA_AUTH_HEADER;
  if (testDatabase) {
    database = await openSourceTestDatabase(testDatabase);
    const content = { heading: source, summary: 'No developer-relevant updates.', sources: [] };
    const samples = [
      { date: '2096-12-10', count: 1 },
      { date: '2096-12-11', count: 1 },
      { date: '2096-12-12', count: null },
    ];
    for (const sample of samples) {
      await saveArticle({ title: 'Considered article', url: `https://example.test/${randomUUID()}`, source, publishedAt: `${sample.date}T15:00:00.000Z`, excerpt: null });
      await database.execute(
        `INSERT INTO daily_summaries (summary_date, time_zone, content, article_count, created_at, updated_at)
         VALUES (?, ?, ?, ?, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))`,
        [sample.date, timeZone, JSON.stringify(content), sample.count],
      );
    }
  }
  app = await startTestServer();
});

after(async () => {
  try {
    if (app) await stopTestServer(app.server);
    if (database) {
      await database.execute('DELETE FROM articles WHERE source = ?', [source]);
      await database.execute("DELETE FROM daily_summaries WHERE time_zone = ? AND JSON_UNQUOTE(JSON_EXTRACT(content, '$.heading')) = ?", [timeZone, source]);
    }
  } finally {
    await db.end();
  }
});

test('GET summary updates reports no new articles when the input count matches', { skip: !testDatabase }, async () => {
  const url = `${app.url}/api/summaries/2096-12-10/updates`;

  const response = await fetch(url);
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(result.date, '2096-12-10');
  assert.equal(result.timeZone, timeZone);
  assert.equal(result.articleCount, 1);
  assert.equal(result.currentArticleCount, 1);
  assert.equal(result.hasNewArticles, false);
});

test('GET summary updates detects another article saved by the import repository', { skip: !testDatabase }, async () => {
  const article = {
    title: 'New developer release', url: `https://example.test/${randomUUID()}`, source,
    publishedAt: '2096-12-11T16:00:00.000Z', excerpt: 'New release notes.', body: 'A new API is available.',
  };
  await saveArticle(article);
  const url = `${app.url}/api/summaries/2096-12-11/updates`;

  const response = await fetch(url);
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(result.articleCount, 1);
  assert.equal(result.currentArticleCount, 2);
  assert.equal(result.hasNewArticles, true);
  const [rows] = await database.execute<RowDataPacket[]>(
    "SELECT title, url, source, DATE_FORMAT(published_at, '%Y-%m-%dT%H:%i:%s.000Z') AS publishedAt, excerpt, body FROM articles WHERE url = ?",
    [article.url],
  );
  assert.equal(rows.length, 1);
  const saved = rows[0];
  assert.equal(saved.title, article.title);
  assert.equal(saved.url, article.url);
  assert.equal(saved.source, article.source);
  assert.equal(saved.publishedAt, article.publishedAt);
  assert.equal(saved.excerpt, article.excerpt);
  assert.equal(saved.body, article.body);
});

test('GET summary updates reports an unknown baseline for an older summary', { skip: !testDatabase }, async () => {
  const url = `${app.url}/api/summaries/2096-12-12/updates`;

  const response = await fetch(url);
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(result.articleCount, null);
  assert.equal(result.currentArticleCount, 1);
  assert.equal(result.hasNewArticles, null);
});

test('GET summary updates returns 404 when no summary is saved', { skip: !testDatabase }, async () => {
  const url = `${app.url}/api/summaries/2096-12-13/updates`;

  const response = await fetch(url);
  const result = await response.json();

  assert.equal(response.status, 404);
  assert.equal(result.error, 'No saved summary for that date.');
});

test('GET summary updates rejects an invalid date', async () => {
  const url = `${app.url}/api/summaries/2026-02-30/updates`;

  const response = await fetch(url);
  const result = await response.json();

  assert.equal(response.status, 400);
  assert.equal(result.error, 'Use a real calendar date in YYYY-MM-DD format.');
});
