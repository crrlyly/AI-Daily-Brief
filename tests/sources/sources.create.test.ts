import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { after, before, describe, test } from 'node:test';
import { randomUUID } from 'node:crypto';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import { initializeDatabase, closeDatabase } from '../../server/config/database.js';
import { readConfig } from '../../server/config/env.js';
import { postSourceWithHost, startTestServer, stopTestServer } from '../helpers/source-http.js';

import { clearSourceFixtures, insertSourceFixture, openSourceTestDatabase } from '../helpers/source-database.js';

let server: Server;
let baseUrl: string;

before(async () => {
  const config = readConfig({});
  initializeDatabase(config.mysql);
  const runningServer = await startTestServer();
  server = runningServer.server;
  baseUrl = runningServer.url;
});

after(async () => {
  if (server) await stopTestServer(server);
});

test('POST /api/sources rejects an enabled flag in the input', async () => {
  const input = {
    name: 'Example Feed',
    sourceType: 'feed',
    location: 'https://example.test/feed.xml',
    isEnabled: true,
  };

  const response = await fetch(`${baseUrl}/api/sources`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: JSON.stringify(input),
  });

  assert.equal(response.status, 400);
});

test('POST /api/sources rejects an HTTP feed URL (URL should use HTTPS not HTTP)', async () => {
  const input = {
    name: 'Example Feed',
    sourceType: 'feed',
    location: 'http://example.test/feed.xml',
  };

  const response = await fetch(`${baseUrl}/api/sources`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: JSON.stringify(input),
  });

  assert.equal(response.status, 400);
});

test('POST /api/sources rejects a feed URL with credentials', async () => {
  const input = {
    name: 'Example Feed',
    sourceType: 'feed',
    location: 'https://user:password@example.test/feed.xml',
  };

  const response = await fetch(`${baseUrl}/api/sources`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: JSON.stringify(input),
  });

  assert.equal(response.status, 400);
});

test('POST /api/sources rejects a GitHub location without an owner', async () => {
  const input = {
    name: 'Example Repository',
    sourceType: 'github',
    location: 'repo-only',
  };

  const response = await fetch(`${baseUrl}/api/sources`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: JSON.stringify(input),
  });

  assert.equal(response.status, 400);
});

test('POST /api/sources rejects a request from another origin', async () => {
  const input = {
    name: 'Example Feed',
    sourceType: 'feed',
    location: 'https://example.test/feed.xml',
  };

  const response = await fetch(`${baseUrl}/api/sources`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://outside.test' },
    body: JSON.stringify(input),
  });

  assert.equal(response.status, 403);
});

test('POST /api/sources rejects a nonlocal Host header', async () => {
  const input = {
    name: 'Example Feed',
    sourceType: 'feed',
    location: 'https://example.test/feed.xml',
  };

  const response = await postSourceWithHost(`${baseUrl}/api/sources`, 'outside.test', input);

  assert.equal(response.statusCode, 403);
});

test('POST /api/sources rejects malformed JSON', async () => {
  const input = '{';

  const response = await fetch(`${baseUrl}/api/sources`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: input,
  });

  assert.equal(response.status, 400);
});

test('POST /api/sources rejects a body over the size limit', async () => {
  const input = {
    name: 'x'.repeat(9000),
    sourceType: 'feed',
    location: 'https://example.test/feed.xml',
  };

  const response = await fetch(`${baseUrl}/api/sources`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: JSON.stringify(input),
  });

  assert.equal(response.status, 413);
});

test('POST /api/sources returns 503 without a database', async () => {
  const input = {
    name: 'Example Feed',
    sourceType: 'feed',
    location: 'https://example.test/feed.xml',
  };

  const response = await fetch(`${baseUrl}/api/sources`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: JSON.stringify(input),
  });
  const body = await response.json();
  const fieldCount = Object.keys(body).length;

  assert.equal(response.status, 503);
  assert.equal(body.error, 'The source database is unavailable.');
  assert.equal(fieldCount, 1);
});

const testDatabase = process.env.MYSQL_TEST_DATABASE;

describe('POST /api/sources with MySQL', { skip: !testDatabase }, () => {
  let database: Pool;
  const testRunId = randomUUID();
  const newFeed = `https://example.test/${testRunId}/new.xml`;
  const existingFeed = `https://example.test/${testRunId}/existing.xml`;
  const newRepository = `test-owner/new-${testRunId}`;

  before(async () => {
    database = await openSourceTestDatabase(testDatabase);
    await insertSourceFixture(database, { name: 'Existing Feed', sourceType: 'feed', location: existingFeed });
  });

  after(async () => {
    if (!database) return;
    try {
      await clearSourceFixtures(database, [newFeed, existingFeed, newRepository]);
    } finally {
      await closeDatabase();
    }
  });

  test('POST /api/sources saves a new feed as disabled', async () => {
    const input = { name: '  Test Feed ', sourceType: 'feed', location: newFeed };

    const response = await fetch(`${baseUrl}/api/sources`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify(input),
    });
    const body = await response.json();
    const validId = Number.isInteger(body.id) && body.id > 0;

    assert.equal(response.status, 201);
    assert.equal(validId, true);
    assert.equal(body.name, 'Test Feed');
    assert.equal(body.sourceType, input.sourceType);
    assert.equal(body.location, input.location);
    assert.equal(body.isEnabled, false);

    const [rows] = await database.execute<RowDataPacket[]>(
      'SELECT name, source_type, location, is_enabled FROM sources WHERE id = ?',
      [body.id],
    );
    assert.equal(rows.length, 1);

    const savedSource = rows[0];
    assert.equal(savedSource.name, 'Test Feed');
    assert.equal(savedSource.source_type, input.sourceType);
    assert.equal(savedSource.location, input.location);
    assert.equal(savedSource.is_enabled, 0);
  });

  test('POST /api/sources saves a GitHub location in lowercase', async () => {
    const input = { name: 'Test Repository', sourceType: 'github', location: newRepository.toUpperCase() };

    const response = await fetch(`${baseUrl}/api/sources`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify(input),
    });
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(body.name, input.name);
    assert.equal(body.sourceType, input.sourceType);
    assert.equal(body.location, newRepository);
    assert.equal(body.isEnabled, false);

    const [rows] = await database.execute<RowDataPacket[]>(
      'SELECT name, source_type, location, is_enabled FROM sources WHERE id = ?',
      [body.id],
    );
    assert.equal(rows.length, 1);

    const savedSource = rows[0];
    assert.equal(savedSource.name, input.name);
    assert.equal(savedSource.source_type, input.sourceType);
    assert.equal(savedSource.location, newRepository);
    assert.equal(savedSource.is_enabled, 0);
  });

  test('POST /api/sources rejects a duplicate feed with a different fragment', async () => {
    const input = { name: 'Same Feed', sourceType: 'feed', location: existingFeed + '#example' };

    const response = await fetch(`${baseUrl}/api/sources`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify(input),
    });
    const body = await response.json();

    assert.equal(response.status, 409);
    assert.equal(body.error, 'This source location is already saved.');
  });
});
