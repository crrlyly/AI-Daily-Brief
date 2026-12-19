import '../helpers/test-environment.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer, type Server } from 'node:http';
import { after, before, beforeEach, test } from 'node:test';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import { db } from '../../server/config/database.js';
import { saveArticle } from '../../server/repositories/article-repository.js';
import { getWeeklySummary, saveWeeklySummary } from '../../server/repositories/weekly-summary-repository.js';
import { getWeekArticles } from '../../server/services/summary-service.js';
import { openSourceTestDatabase } from '../helpers/source-database.js';
import { startTestServer, stopTestServer } from '../helpers/source-http.js';

const testDatabase = process.env.MYSQL_TEST_DATABASE;
const timeZone = 'America/New_York';
const source = `Weekly API ${randomUUID()}`;
const articleUrl = `https://example.test/weekly/${randomUUID()}`;
let database: Pool;
let app: Awaited<ReturnType<typeof startTestServer>>;
let ollama: Server;
let ollamaUrl: string;
let today: string;
let weekStart: string;
let yesterday: string;
let ownsWeek = false;
let modelStatus = 200;

before(async () => {
  if (!testDatabase) return;
  process.env.NEWSLETTER_TIME_ZONE = timeZone;
  delete process.env.OLLAMA_AUTH_TOKEN;
  delete process.env.OLLAMA_AUTH_HEADER;
  database = await openSourceTestDatabase(testDatabase);
  today = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
  const monday = new Date(`${today}T12:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
  weekStart = monday.toISOString().slice(0, 10);
  const previousDay = new Date(`${today}T12:00:00Z`);
  previousDay.setUTCDate(previousDay.getUTCDate() - 1);
  yesterday = previousDay.toISOString().slice(0, 10);
  const [existing] = await database.execute<RowDataPacket[]>(
    'SELECT week_start FROM weekly_summaries WHERE week_start = ? AND time_zone = ?', [weekStart, timeZone],
  );
  assert.equal(existing.length, 0, 'Keep existing test data; use a free weekly key.');
  const existingArticles = await getWeekArticles(timeZone, today);
  const hasUnreadableFixtures = existingArticles.some((article) => !article.body);
  assert.equal(hasUnreadableFixtures, false, 'Use a clean test database so weekly tests never fetch live pages.');
  ownsWeek = true;
  await saveArticle({ title: 'New API', url: articleUrl, source, publishedAt: new Date().toISOString(),
    excerpt: null, body: 'Acme released a streaming API.' });
  // A local HTTP server handles the real fetch request instead of replacing globals.
  ollama = createServer((request, response) => {
    request.resume();
    response.statusCode = modelStatus;
    response.setHeader('Content-Type', 'application/json');
    const content = JSON.stringify({ title: 'New tools for streaming audio apps', summary: 'Acme released a streaming API.' });
    response.end(JSON.stringify({ message: { content } }));
  }).listen(0, '127.0.0.1');
  await once(ollama, 'listening');
  const address = ollama.address();
  assert.ok(address && typeof address !== 'string');
  ollamaUrl = `http://127.0.0.1:${address.port}`;
  app = await startTestServer();
});

beforeEach(async () => {
  if (!ownsWeek) return;
  modelStatus = 200;
  process.env.OLLAMA_BASE_URL = ollamaUrl;
  process.env.OLLAMA_MODEL = 'sample-model';
  process.env.OLLAMA_TIMEOUT_MS = '5000';
  await database.execute('DELETE FROM weekly_summaries WHERE week_start = ? AND time_zone = ?', [weekStart, timeZone]);
});

after(async () => {
  try {
    if (app) await stopTestServer(app.server);
    if (ollama) await stopTestServer(ollama);
    if (ownsWeek) {
      await database.execute('DELETE FROM articles WHERE source = ?', [source]);
      await database.execute('DELETE FROM weekly_summaries WHERE week_start = ? AND time_zone = ?', [weekStart, timeZone]);
    }
  } finally {
    await db.end();
  }
});

test('POST weekly generates and saves a missing overview', { skip: !testDatabase }, async () => {
  const input = {};
  const response = await fetch(`${app.url}/api/summaries/weekly`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  });
  const saved = await response.json();
  const [rows] = await database.execute<RowDataPacket[]>(
    `SELECT DATE_FORMAT(week_start, '%Y-%m-%d') AS weekStart,
            DATE_FORMAT(through_date, '%Y-%m-%d') AS throughDate,
            time_zone AS timeZone, CAST(content AS CHAR) AS content
     FROM weekly_summaries WHERE week_start = ? AND time_zone = ?`, [weekStart, timeZone],
  );

  assert.equal(response.status, 200);
  assert.equal(rows.length, 1);
  const row = rows[0];
  const stored = JSON.parse(row.content);
  assert.equal(row.weekStart, weekStart);
  assert.equal(row.throughDate, today);
  assert.equal(row.timeZone, timeZone);
  assert.equal(stored.summary, 'Acme released a streaming API.');
  assert.equal(stored.title, 'New tools for streaming audio apps');
  const article = stored.sources.find((item: { url: string }) => item.url === articleUrl);
  assert.equal(article !== undefined, true);
  assert.equal(article.title, 'New API');
  assert.equal(article.url, articleUrl);
  assert.equal(article.source, source);
  assert.equal(saved.weekStart, weekStart);
  assert.equal(saved.throughDate, today);
  assert.equal(saved.timeZone, timeZone);
  assert.equal(saved.content.title, stored.title);
  assert.equal(JSON.stringify(saved.content), JSON.stringify(stored));
});

test('POST weekly reuses today’s saved overview without Ollama configured', { skip: !testDatabase }, async () => {
  const content = { summary: 'Already generated today.', sources: [] };
  await saveWeeklySummary(weekStart, today, timeZone, content);
  const beforeRequest = await getWeeklySummary(weekStart, timeZone);
  delete process.env.OLLAMA_MODEL;
  const input = {};

  const response = await fetch(`${app.url}/api/summaries/weekly`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  });
  const saved = await response.json();

  assert.equal(response.status, 200);
  assert.equal(saved.content.summary, content.summary);
  assert.equal(saved.updatedAt, beforeRequest?.updatedAt);
});

test('POST weekly refreshes an overview with an older through-date', { skip: !testDatabase }, async () => {
  const content = { summary: 'An older overview.', sources: [] };
  await saveWeeklySummary(weekStart, yesterday, timeZone, content);
  const input = {};

  const response = await fetch(`${app.url}/api/summaries/weekly`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  });
  const saved = await response.json();
  const stored = await getWeeklySummary(weekStart, timeZone);

  assert.equal(response.status, 200);
  assert.equal(stored !== null, true);
  assert.equal(saved.throughDate, today);
  assert.equal(stored?.throughDate, today);
  assert.equal(stored?.content.summary, 'Acme released a streaming API.');
});

test('POST weekly refresh true replaces an overview already saved today', { skip: !testDatabase }, async () => {
  const content = { summary: 'Before the new articles.', sources: [] };
  await saveWeeklySummary(weekStart, today, timeZone, content);
  const input = { refresh: true };

  const response = await fetch(`${app.url}/api/summaries/weekly`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  });
  const saved = await response.json();
  const stored = await getWeeklySummary(weekStart, timeZone);

  assert.equal(response.status, 200);
  assert.equal(stored !== null, true);
  assert.equal(saved.content.summary, 'Acme released a streaming API.');
  assert.equal(stored?.content.summary, saved.content.summary);
  assert.equal(stored?.content.title, 'New tools for streaming audio apps');
});

test('POST weekly preserves saved content and times when Ollama fails', { skip: !testDatabase }, async () => {
  const content = { summary: 'Keep this saved overview.', sources: [] };
  await saveWeeklySummary(weekStart, today, timeZone, content);
  const beforeRequest = await getWeeklySummary(weekStart, timeZone);
  modelStatus = 503;
  const input = { refresh: true };

  const response = await fetch(`${app.url}/api/summaries/weekly`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  });
  const result = await response.json();
  const stored = await getWeeklySummary(weekStart, timeZone);

  assert.equal(response.status, 500);
  assert.equal(result.error, 'Unable to generate the weekly overview.');
  assert.equal(stored !== null, true);
  assert.equal(stored?.content.summary, content.summary);
  assert.equal(stored?.createdAt, beforeRequest?.createdAt);
  assert.equal(stored?.updatedAt, beforeRequest?.updatedAt);
});
