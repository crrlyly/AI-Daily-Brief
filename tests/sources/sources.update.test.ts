import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { after, afterEach, before, beforeEach, describe, test } from 'node:test';
import { randomUUID } from 'node:crypto';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import { initializeDatabase, closeDatabase } from '../../server/config/database.js';
import { readConfig } from '../../server/config/env.js';
import { clearSourceFixtures, insertSourceFixture, openSourceTestDatabase } from '../helpers/source-database.js';
import { startTestServer, stopTestServer } from '../helpers/source-http.js';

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

test('PATCH /api/sources rejects source ID zero', async () => {
  const input = { name: 'Renamed' };

  const response = await fetch(`${baseUrl}/api/sources/0`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: JSON.stringify(input),
  });

  assert.equal(response.status, 400);
});

test('PATCH /api/sources rejects an empty edit', async () => {
  const input = {};

  const response = await fetch(`${baseUrl}/api/sources/1`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: JSON.stringify(input),
  });

  assert.equal(response.status, 400);
});

test('PATCH /api/sources returns 503 without a database', async () => {
  const input = { name: 'Renamed' };

  const response = await fetch(`${baseUrl}/api/sources/1`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: JSON.stringify(input),
  });

  assert.equal(response.status, 503);
});

const testDatabase = process.env.MYSQL_TEST_DATABASE;

describe('PATCH /api/sources with MySQL', { skip: !testDatabase }, () => {
  let database: Pool;
  let sourceId: number;
  let presetId: number;
  let removedId: number;
  const testRunId = randomUUID();
  const originalFeed = `https://example.test/${testRunId}/original.xml`;
  const movedFeed = `https://example.test/${testRunId}/moved.xml`;
  const conflictingFeed = `https://example.test/${testRunId}/conflicting.xml`;
  const presetFeed = `https://example.test/${testRunId}/preset.xml`;
  const removedFeed = `https://example.test/${testRunId}/removed.xml`;

  before(async () => {
    database = await openSourceTestDatabase(testDatabase);
    await insertSourceFixture(database, { name: 'Existing Feed', sourceType: 'feed', location: conflictingFeed });
    presetId = await insertSourceFixture(database, {
      name: 'Preset Feed', sourceType: 'feed', location: presetFeed, isPreset: true,
    });
    removedId = await insertSourceFixture(database, {
      name: 'Removed Feed', sourceType: 'feed', location: removedFeed, removedAt: '2026-01-02 12:00:00.000',
    });
  });

  beforeEach(async () => {
    sourceId = await insertSourceFixture(database, { name: 'Original Feed', sourceType: 'feed', location: originalFeed });
    await database.execute(
      'UPDATE sources SET is_enabled = 1, last_success_at = UTC_TIMESTAMP(3), last_error = ? WHERE id = ?',
      ['Fixture error', sourceId],
    );
  });

  afterEach(async () => {
    if (database) await clearSourceFixtures(database, [originalFeed, movedFeed]);
  });

  after(async () => {
    if (!database) return;
    try {
      await clearSourceFixtures(database, [originalFeed, movedFeed, conflictingFeed, presetFeed, removedFeed]);
    } finally {
      await closeDatabase();
    }
  });

  test('PATCH /api/sources saves the new name and keeps retrieval history', async () => {
    const input = { name: 'Renamed Feed' };

    const response = await fetch(`${baseUrl}/api/sources/${sourceId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify(input),
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.id, sourceId);
    assert.equal(body.name, input.name);
    assert.equal(body.sourceType, 'feed');
    assert.equal(body.location, originalFeed);
    assert.equal(body.isEnabled, true);

    const [rows] = await database.execute<RowDataPacket[]>(
      'SELECT name, source_type, location, is_enabled, last_error, last_success_at IS NOT NULL AS had_success FROM sources WHERE id = ?',
      [sourceId],
    );
    assert.equal(rows.length, 1);

    const savedSource = rows[0];
    assert.equal(savedSource.name, input.name);
    assert.equal(savedSource.source_type, 'feed');
    assert.equal(savedSource.location, originalFeed);
    assert.equal(savedSource.is_enabled, 1);
    assert.equal(savedSource.last_error, 'Fixture error');
    assert.equal(savedSource.had_success, 1);
  });

  test('PATCH /api/sources saves the new location and resets retrieval history', async () => {
    const input = { location: movedFeed };

    const response = await fetch(`${baseUrl}/api/sources/${sourceId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify(input),
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.id, sourceId);
    assert.equal(body.name, 'Original Feed');
    assert.equal(body.sourceType, 'feed');
    assert.equal(body.location, input.location);
    assert.equal(body.isEnabled, false);

    const [rows] = await database.execute<RowDataPacket[]>(
      'SELECT name, source_type, location, is_enabled, last_error, last_success_at FROM sources WHERE id = ?',
      [sourceId],
    );
    assert.equal(rows.length, 1);

    const savedSource = rows[0];
    assert.equal(savedSource.name, 'Original Feed');
    assert.equal(savedSource.source_type, 'feed');
    assert.equal(savedSource.location, input.location);
    assert.equal(savedSource.is_enabled, 0);
    assert.equal(savedSource.last_error, null);
    assert.equal(savedSource.last_success_at, null);
  });

  test('PATCH /api/sources rejects a duplicate location without saving the edit', async () => {
    const input = { name: 'Would Change', location: conflictingFeed };

    const response = await fetch(`${baseUrl}/api/sources/${sourceId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify(input),
    });
    const body = await response.json();

    assert.equal(response.status, 409);
    assert.equal(body.error, 'This source location is already saved.');

    const [rows] = await database.execute<RowDataPacket[]>(
      'SELECT name, location FROM sources WHERE id = ?',
      [sourceId],
    );
    assert.equal(rows.length, 1);

    const savedSource = rows[0];
    assert.equal(savedSource.name, 'Original Feed');
    assert.equal(savedSource.location, originalFeed);
  });

  test('PATCH /api/sources rejects edits to a preset source', async () => {
    const input = { name: 'Edited Preset' };

    const response = await fetch(`${baseUrl}/api/sources/${presetId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify(input),
    });

    assert.equal(response.status, 404);
  });

  test('PATCH /api/sources rejects edits to a removed source', async () => {
    const input = { name: 'Edited Removed Source' };

    const response = await fetch(`${baseUrl}/api/sources/${removedId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify(input),
    });

    assert.equal(response.status, 404);
  });
});
