import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { after, before, test } from 'node:test';
import { startTestServer, stopTestServer } from '../helpers/source-http.js';

let server: Server;
let baseUrl: string;

before(async () => {
  const runningServer = await startTestServer();
  server = runningServer.server;
  baseUrl = runningServer.url;
});

after(async () => {
  if (server) await stopTestServer(server);
});

test('GET /api/health returns ok without service credentials', async () => {
  const response = await fetch(`${baseUrl}/api/health`);
  const body = await response.json();
  const fieldCount = Object.keys(body).length;

  assert.equal(response.status, 200);
  assert.equal(body.status, 'ok');
  assert.equal(fieldCount, 1);
});
