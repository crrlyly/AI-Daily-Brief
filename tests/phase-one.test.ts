import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, type RequestListener } from 'node:http';
import { test } from 'node:test';
import { createApp } from '../server/app.js';
import { checkOllamaModel } from '../server/clients/ollama-client.js';
import { readConfig } from '../server/config/env.js';

/**
 * Start a temporary local server for one test and close it even if the test fails.
 *
 * @param listener The function that receives requests and sends replies.
 * @param run The test function. It receives the server's address with its automatically chosen port.
 * @returns A promise that finishes with no value after the test and cleanup.
 * If the test fails, the promise rejects with that failure.
 */
async function withServer(listener: RequestListener, run: (url: string) => Promise<void>) {
  const server = createServer(listener).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('Express responds to the frontend health request without service credentials', async () => {
  await withServer(createApp(), async (url) => {
    const response = await fetch(`${url}/api/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ok' });
    assert.equal((await fetch(`${url}/api/missing`)).status, 404);
  });
});

test('configuration allows an empty local setup and rejects invalid fields without exposing values', () => {
  assert.equal(readConfig({}).appPort, 3000);
  assert.equal(readConfig({}).ollama, undefined);
  assert.throws(() => readConfig({ APP_PORT: '0' }), /APP_PORT/);
  assert.throws(() => readConfig({ NEWSLETTER_TIME_ZONE: 'Invalid/Zone' }), /NEWSLETTER_TIME_ZONE/);
  assert.throws(
    () => readConfig({ OLLAMA_BASE_URL: 'https://user:do-not-print@example.test', OLLAMA_MODEL: 'demo' }),
    (error: Error) => error.message.includes('OLLAMA_BASE_URL') && !error.message.includes('do-not-print'),
  );
  assert.throws(() => readConfig({ OLLAMA_MODEL: 'demo' }), /OLLAMA_BASE_URL/);
  assert.throws(() => readConfig({ OLLAMA_AUTH_TOKEN: 'placeholder' }), /OLLAMA_BASE_URL/);
});

test('Ollama uses the configured API prefix and optional authentication', async () => {
  await withServer((request, response) => {
    if (request.url !== '/proxy/api/tags' || request.headers['x-api-key'] !== 'test-token') {
      response.writeHead(401).end();
      return;
    }
    response.setHeader('content-type', 'application/json');
    response.end(JSON.stringify({ models: [{ name: 'demo:latest' }] }));
  }, async (url) => {
    const { ollama } = readConfig({
      OLLAMA_BASE_URL: `${url}/proxy/api/`,
      OLLAMA_MODEL: 'demo',
      OLLAMA_AUTH_TOKEN: 'test-token',
      OLLAMA_AUTH_HEADER: 'X-API-Key',
    });
    assert.ok(ollama);
    await assert.doesNotReject(checkOllamaModel(ollama));
    await assert.rejects(checkOllamaModel({ ...ollama, model: 'missing' }), /not listed/i);
  });
});

test('Ollama bounds retries and rejects invalid responses and timeouts', async () => {
  let attempts = 0;
  await withServer((_request, response) => {
    attempts++;
    response.writeHead(attempts === 1 ? 503 : 200).end('{}');
  }, async (url) => {
    const { ollama } = readConfig({ OLLAMA_BASE_URL: url, OLLAMA_MODEL: 'demo' });
    assert.ok(ollama);
    await assert.rejects(checkOllamaModel(ollama), /invalid response/i);
    assert.equal(attempts, 2);
  });
  await withServer(() => {}, async (url) => {
    const { ollama } = readConfig({ OLLAMA_BASE_URL: url, OLLAMA_MODEL: 'demo', OLLAMA_TIMEOUT_MS: '25' });
    assert.ok(ollama);
    await assert.rejects(checkOllamaModel(ollama), /timed out/i);
  });
});
