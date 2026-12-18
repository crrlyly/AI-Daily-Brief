import './helpers/test-environment.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import { db } from '../server/config/database.js';
import { importFeeds } from '../server/jobs/startup-import.js';
import { openSourceTestDatabase } from './helpers/source-database.js';

const testDatabase = process.env.MYSQL_TEST_DATABASE;
const baseUrl = `https://example.test/startup/${randomUUID()}`;
let database: Pool;

before(async () => {
  if (testDatabase) database = await openSourceTestDatabase(testDatabase);
});

after(async () => {
  try {
    if (database) {
      await database.execute('DELETE FROM articles WHERE url IN (?, ?, ?)', [
        `${baseUrl}/mcp`, `${baseUrl}/deepmind`, `${baseUrl}/after-failure`,
      ]);
    }
  } finally {
    await db.end();
  }
});

test('startup imports both feeds and skips duplicates on a second run', { skip: !testDatabase }, async (context) => {
  const feedFetch = context.mock.method(globalThis, 'fetch', async (url: Parameters<typeof fetch>[0]) => {
    const feedId = String(url).includes('deepmind.google') ? 'deepmind' : 'mcp';
    const xml = `<rss version="2.0"><channel><title>Example feed</title><item>
      <title>Startup release</title><link>${baseUrl}/${feedId}</link>
      </item></channel></rss>`;
    return new Response(xml);
  });
  const messages = context.mock.method(console, 'log', () => {});

  await importFeeds();
  await importFeeds();

  assert.equal(feedFetch.mock.callCount(), 4);
  assert.equal(messages.mock.calls[0].arguments[0], 'Feed import mcp: saved 1, skipped 0.');
  assert.equal(messages.mock.calls[1].arguments[0], 'Feed import deepmind: saved 1, skipped 0.');
  assert.equal(messages.mock.calls[2].arguments[0], 'Feed import mcp: saved 0, skipped 1.');
  assert.equal(messages.mock.calls[3].arguments[0], 'Feed import deepmind: saved 0, skipped 1.');
  const [rows] = await database.execute<RowDataPacket[]>(
    'SELECT title, url, source FROM articles WHERE url IN (?, ?) ORDER BY source',
    [`${baseUrl}/mcp`, `${baseUrl}/deepmind`],
  );
  assert.equal(rows.length, 2);
  assert.equal(rows[0].title, 'Startup release');
  assert.equal(rows[0].url, `${baseUrl}/deepmind`);
  assert.equal(rows[0].source, 'Google DeepMind');
  assert.equal(rows[1].title, 'Startup release');
  assert.equal(rows[1].url, `${baseUrl}/mcp`);
  assert.equal(rows[1].source, 'Model Context Protocol');
});

test('startup continues with DeepMind when MCP fails', { skip: !testDatabase }, async (context) => {
  context.mock.method(globalThis, 'fetch', async (url: Parameters<typeof fetch>[0]) => {
    if (String(url).includes('modelcontextprotocol.io')) return new Response(null, { status: 503 });
    return new Response(`<rss version="2.0"><channel><title>Example feed</title><item>
      <title>Recovery release</title><link>${baseUrl}/after-failure</link>
      </item></channel></rss>`);
  });
  const errors = context.mock.method(console, 'error', () => {});
  context.mock.method(console, 'log', () => {});

  await importFeeds();

  assert.equal(errors.mock.callCount(), 1);
  assert.equal(errors.mock.calls[0].arguments[0], 'Feed import mcp failed.');
  const [rows] = await database.execute<RowDataPacket[]>(
    'SELECT title, source FROM articles WHERE url = ?', [`${baseUrl}/after-failure`],
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].title, 'Recovery release');
  assert.equal(rows[0].source, 'Google DeepMind');
});
