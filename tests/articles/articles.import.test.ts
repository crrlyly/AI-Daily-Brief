import '../helpers/test-environment.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import { db } from '../../server/config/database.js';
import { openSourceTestDatabase } from '../helpers/source-database.js';
import { startTestServer, stopTestServer } from '../helpers/source-http.js';

const testDatabase = process.env.MYSQL_TEST_DATABASE;
const realFetch = globalThis.fetch;
const mcpUrl = `https://example.test/${randomUUID()}/mcp`;
const deepmindUrl = `https://example.test/${randomUUID()}/deepmind`;
let database: Pool;
let app: Awaited<ReturnType<typeof startTestServer>>;

before(async () => {
  if (testDatabase) database = await openSourceTestDatabase(testDatabase);
  app = await startTestServer();
});

after(async () => {
  try {
    if (app) await stopTestServer(app.server);
    if (database) {
      await database.execute('DELETE FROM articles WHERE url IN (?, ?)', [mcpUrl, deepmindUrl]);
    }
  } finally {
    await db.end();
  }
});

test('POST /api/articles/import saves mcp and skips it on a second import', { skip: !testDatabase }, async (context) => {
  const input = { feedId: 'mcp' };
  const xml = `<rss version="2.0"><channel><title>Example feed</title>
    <item><title>Example API release</title><link>${mcpUrl}</link>
    <pubDate>Thu, 10 Dec 2026 14:00:00 GMT</pubDate><description>Example excerpt.</description>
    </item></channel></rss>`;
  const feedFetch = context.mock.method(globalThis, 'fetch', async () => new Response(xml));

  const firstResponse = await realFetch(`${app.url}/api/articles/import`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  });
  const firstResult = await firstResponse.json();
  const secondResponse = await realFetch(`${app.url}/api/articles/import`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  });
  const secondResult = await secondResponse.json();

  assert.equal(firstResponse.status, 200);
  assert.equal(firstResult.saved, 1);
  assert.equal(firstResult.skipped, 0);
  assert.equal(secondResponse.status, 200);
  assert.equal(secondResult.saved, 0);
  assert.equal(secondResult.skipped, 1);
  assert.equal(feedFetch.mock.calls[0].arguments[0], 'https://blog.modelcontextprotocol.io/index.xml');

  const [rows] = await database.execute<RowDataPacket[]>(
    `SELECT title, url, source, excerpt, body, CAST(published_at AS CHAR) AS publishedAt
     FROM articles WHERE url = ?`, [mcpUrl],
  );
  assert.equal(rows.length, 1);
  const article = rows[0];
  assert.equal(article.title, 'Example API release');
  assert.equal(article.url, mcpUrl);
  assert.equal(article.source, 'Model Context Protocol');
  assert.equal(article.excerpt, 'Example excerpt.');
  assert.equal(article.body, "Example excerpt.");
  assert.equal(article.publishedAt, '2026-12-10 14:00:00.000');
});

test('POST /api/articles/import saves deepmind and skips it on a second import', { skip: !testDatabase }, async (context) => {
  const input = { feedId: 'deepmind' };
  const xml = `<rss version="2.0"><channel><title>Example feed</title>
    <item><title>Example API release</title><link>${deepmindUrl}</link>
    <pubDate>Thu, 10 Dec 2026 14:00:00 GMT</pubDate><description>Example excerpt.</description>
    </item></channel></rss>`;
  const feedFetch = context.mock.method(globalThis, 'fetch', async () => new Response(xml));

  const firstResponse = await realFetch(`${app.url}/api/articles/import`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  });
  const firstResult = await firstResponse.json();
  const secondResponse = await realFetch(`${app.url}/api/articles/import`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  });
  const secondResult = await secondResponse.json();

  assert.equal(firstResponse.status, 200);
  assert.equal(firstResult.saved, 1);
  assert.equal(firstResult.skipped, 0);
  assert.equal(secondResponse.status, 200);
  assert.equal(secondResult.saved, 0);
  assert.equal(secondResult.skipped, 1);
  assert.equal(feedFetch.mock.calls[0].arguments[0], 'https://deepmind.google/blog/rss.xml');

  const [rows] = await database.execute<RowDataPacket[]>(
    `SELECT title, url, source, excerpt, body, CAST(published_at AS CHAR) AS publishedAt
     FROM articles WHERE url = ?`, [deepmindUrl],
  );
  assert.equal(rows.length, 1);
  const article = rows[0];
  assert.equal(article.title, 'Example API release');
  assert.equal(article.url, deepmindUrl);
  assert.equal(article.source, 'Google DeepMind');
  assert.equal(article.excerpt, 'Example excerpt.');
  assert.equal(article.body, null);
  assert.equal(article.publishedAt, '2026-12-10 14:00:00.000');
});

test('POST /api/articles/import rejects an unknown feed', async () => {
  const input = { feedId: 'unknown' };
  const response = await realFetch(`${app.url}/api/articles/import`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  });
  const result = await response.json();
  assert.equal(response.status, 400);
  assert.equal(result.error, 'Choose feedId mcp or deepmind.');
});

test('POST /api/articles/import rejects another browser origin', async () => {
  const input = { feedId: 'mcp' };
  const response = await realFetch(`${app.url}/api/articles/import`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
    body: JSON.stringify(input),
  });
  const result = await response.json();
  assert.equal(response.status, 403);
  assert.equal(result.error, 'Use the local app to import articles.');
});

test('POST /api/articles/import reports a feed download failure', async (context) => {
  const input = { feedId: 'mcp' };
  context.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 503 }));
  const response = await realFetch(`${app.url}/api/articles/import`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  });
  const result = await response.json();
  assert.equal(response.status, 500);
  assert.equal(result.error, 'Import failed. Retry to continue without duplicating saved articles.');
  assert.equal(result.saved, 0);
  assert.equal(result.skipped, 0);
});
