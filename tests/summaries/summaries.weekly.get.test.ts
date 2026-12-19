import '../helpers/test-environment.js';
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import { db } from '../../server/config/database.js';
import { saveWeeklySummary } from '../../server/repositories/weekly-summary-repository.js';
import { openSourceTestDatabase } from '../helpers/source-database.js';
import { startTestServer, stopTestServer } from '../helpers/source-http.js';

const testDatabase = process.env.MYSQL_TEST_DATABASE;
const timeZone = 'Etc/UTC';
let database: Pool;
let app: Awaited<ReturnType<typeof startTestServer>>;
let today: string;
let weekStart: string;
let ownsWeek = false;

before(async () => {
  process.env.NEWSLETTER_TIME_ZONE = timeZone;
  delete process.env.OLLAMA_BASE_URL;
  delete process.env.OLLAMA_MODEL;
  if (!testDatabase) return;
  database = await openSourceTestDatabase(testDatabase);
  today = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
  const monday = new Date(`${today}T12:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
  weekStart = monday.toISOString().slice(0, 10);
  const [existing] = await database.execute<RowDataPacket[]>(
    'SELECT week_start FROM weekly_summaries WHERE week_start = ? AND time_zone = ?',
    [weekStart, timeZone],
  );
  assert.equal(existing.length, 0, 'Keep existing test data; use a free weekly key.');
  ownsWeek = true;
  app = await startTestServer();
});

beforeEach(async () => {
  if (!ownsWeek) return;
  await database.execute('DELETE FROM weekly_summaries WHERE week_start = ? AND time_zone = ?', [weekStart, timeZone]);
});

after(async () => {
  try {
    if (app) await stopTestServer(app.server);
    if (ownsWeek) await database.execute('DELETE FROM weekly_summaries WHERE week_start = ? AND time_zone = ?', [weekStart, timeZone]);
  } finally {
    await db.end();
  }
});

test('GET weekly returns the saved overview without Ollama configured', { skip: !testDatabase }, async () => {
  const content = {
    summary: 'Acme released a streaming API.',
    sources: [{ title: 'New API', url: 'https://example.test/api', source: 'Acme' }],
  };
  await saveWeeklySummary(weekStart, today, timeZone, content);

  const response = await fetch(`${app.url}/api/summaries/weekly`);
  const saved = await response.json();

  assert.equal(response.status, 200);
  assert.equal(saved.weekStart, weekStart);
  assert.equal(saved.throughDate, today);
  assert.equal(saved.timeZone, timeZone);
  assert.equal(saved.content.summary, content.summary);
  assert.equal(saved.content.sources[0].title, content.sources[0].title);
  assert.equal(saved.content.sources[0].url, content.sources[0].url);
  assert.equal(saved.content.sources[0].source, content.sources[0].source);
  assert.equal(Boolean(saved.createdAt), true);
  assert.equal(saved.updatedAt, saved.createdAt);
});

test('GET weekly returns 404 when this week has no saved overview', { skip: !testDatabase }, async () => {
  const response = await fetch(`${app.url}/api/summaries/weekly`);
  const result = await response.json();

  assert.equal(response.status, 404);
  assert.equal(result.error, 'No saved overview for this week.');
});
