import '../helpers/test-environment.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import { db } from '../../server/config/database.js';
import { openSourceTestDatabase } from '../helpers/source-database.js';
import { startTestServer, stopTestServer } from '../helpers/source-http.js';

const testDatabase = process.env.MYSQL_TEST_DATABASE;
const date = '2091-12-10';
const timeZone = 'America/New_York';
const content = {
  heading: `Saved summary test ${randomUUID()}`,
  summary: 'Example Publisher released a new developer API.',
  sources: [{
    title: 'Example API release', url: 'https://example.test/api-release',
    source: 'Example Publisher', coverage: 'Article text',
    summary: 'Example Publisher released a new developer API.',
  }],
};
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
    await database.execute(
      `INSERT INTO daily_summaries (summary_date, time_zone, content, created_at, updated_at)
       VALUES (?, ?, ?, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))`,
      [date, timeZone, JSON.stringify(content)],
    );
  }
  app = await startTestServer();
});

after(async () => {
  try {
    if (app) await stopTestServer(app.server);
    if (database) await database.execute(
      "DELETE FROM daily_summaries WHERE summary_date = ? AND time_zone = ? AND JSON_UNQUOTE(JSON_EXTRACT(content, '$.heading')) = ?",
      [date, timeZone, content.heading],
    );
  } finally {
    await db.end();
  }
});

test('GET saved summary returns the stored content without configured Ollama', { skip: !testDatabase }, async () => {
  const url = `${app.url}/api/summaries/2091-12-10`;

  const response = await fetch(url);
  const saved = await response.json();

  assert.equal(response.status, 200);
  assert.equal(saved.date, date);
  assert.equal(saved.timeZone, timeZone);
  assert.equal(saved.articleCount, null);
  assert.equal(saved.content.heading, content.heading);
  assert.equal(saved.content.summary, content.summary);
  assert.equal(saved.content.sources.length, 1);
  assert.equal(saved.content.sources[0].title, content.sources[0].title);
  assert.equal(saved.content.sources[0].url, content.sources[0].url);
  assert.equal(saved.content.sources[0].source, content.sources[0].source);
  assert.equal(saved.content.sources[0].coverage, content.sources[0].coverage);
  assert.equal(saved.content.sources[0].summary, content.sources[0].summary);

  const [rows] = await database.execute<RowDataPacket[]>(
    `SELECT CAST(content AS CHAR) AS content,
            DATE_FORMAT(created_at, '%Y-%m-%dT%H:%i:%s.%fZ') AS createdAt,
            DATE_FORMAT(updated_at, '%Y-%m-%dT%H:%i:%s.%fZ') AS updatedAt
     FROM daily_summaries WHERE summary_date = ? AND time_zone = ?`,
    [date, timeZone],
  );
  assert.equal(rows.length, 1);
  const stored = rows[0];
  const storedContent = JSON.parse(stored.content);
  const storedJson = JSON.stringify(storedContent);
  const responseJson = JSON.stringify(saved.content);
  assert.equal(storedJson, responseJson);
  assert.equal(saved.createdAt, stored.createdAt);
  assert.equal(saved.updatedAt, stored.updatedAt);
});

test('GET saved summary returns 404 when the date has no saved result', { skip: !testDatabase }, async () => {
  const url = `${app.url}/api/summaries/2091-12-11`;

  const response = await fetch(url);
  const result = await response.json();

  assert.equal(response.status, 404);
  assert.equal(result.error, 'No saved summary for that date.');
});

test('GET saved summary rejects an invalid calendar date', async () => {
  const url = `${app.url}/api/summaries/2026-02-30`;

  const response = await fetch(url);
  const result = await response.json();

  assert.equal(response.status, 400);
  assert.equal(result.error, 'Use a real calendar date in YYYY-MM-DD format.');
});
