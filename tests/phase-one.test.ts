import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, type RequestListener } from 'node:http';
import { test } from 'node:test';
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

test('configuration reads environment settings with defaults and optional Ollama', () => {
  const defaults = readConfig({});
  assert.equal(defaults.appPort, 3000);
  assert.equal(defaults.newsletterTimeZone, 'America/New_York');
  assert.equal(defaults.mysql.port, 3306);
  assert.equal(defaults.ollama, undefined);

  const input = {
    APP_PORT: '4000', MYSQL_PORT: '3307', NEWSLETTER_TIME_ZONE: 'UTC',
    OLLAMA_BASE_URL: 'https://example.test/', OLLAMA_MODEL: 'demo',
    OLLAMA_TIMEOUT_MS: '60000',
  };
  const config = readConfig(input);
  assert.equal(config.appPort, 4000);
  assert.equal(config.mysql.port, 3307);
  assert.equal(config.newsletterTimeZone, 'UTC');
  assert.equal(config.ollama?.apiUrl, 'https://example.test/api');
  assert.equal(config.ollama?.model, 'demo');
  assert.equal(config.ollama?.timeoutMs, 60000);

  const incomplete = readConfig({ APP_PORT: 'typo', OLLAMA_MODEL: 'demo' });
  assert.equal(incomplete.appPort, 3000);
  assert.equal(incomplete.ollama, undefined);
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
