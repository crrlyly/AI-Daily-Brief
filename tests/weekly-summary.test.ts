import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, type Server } from 'node:http';
import { after, before, beforeEach, test } from 'node:test';
import type { OllamaConfig } from '../server/config/env.js';
import { summarizeWeekArticles } from '../server/services/summary-service.js';
import { stopTestServer } from './helpers/source-http.js';

let server: Server;
let config: OllamaConfig;
let reply: object;
let receivedInput: { title: string; body: string }[] | null;
let requestPath: string | undefined;

before(async () => {
  // A local HTTP server answers like Ollama; native fetch is not replaced.
  server = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    const chat = JSON.parse(body);
    receivedInput = JSON.parse(chat.messages[1].content);
    requestPath = request.url;
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify({ message: { content: JSON.stringify(reply) } }));
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  config = { apiUrl: `http://127.0.0.1:${address.port}/api`, model: 'sample-model', timeoutMs: 5000 };
});

beforeEach(() => {
  reply = { title: 'This week in AI', summary: null };
  receivedInput = null;
  requestPath = undefined;
});

after(async () => {
  await stopTestServer(server);
});

test('weekly overview combines article text and preserves the background source links', async () => {
  const articles = [
    { title: 'Streaming API', url: 'https://example.test/streaming', source: 'Acme', publishedAt: null,
      excerpt: null, body: 'Acme released an API for streaming audio.' },
    { title: 'JavaScript SDK', url: 'https://example.test/sdk', source: 'Acme', publishedAt: null,
      excerpt: null, body: 'Acme released a JavaScript SDK for its audio API.' },
  ];
  const overview = 'Acme released a streaming audio API and a JavaScript SDK for integrating it.';
  const title = 'New tools for building streaming audio apps';
  reply = { title, summary: overview };

  const result = await summarizeWeekArticles(config, articles);
  const sentArticles = receivedInput ?? [];

  assert.equal(requestPath, '/api/chat');
  assert.equal(sentArticles.length, 2);
  assert.equal(sentArticles[0].body, articles[0].body);
  assert.equal(sentArticles[1].body, articles[1].body);
  assert.equal(result.summary, overview);
  assert.equal(result.title, title);
  assert.equal(result.sources.length, 2);
  assert.equal(result.sources[0].title, articles[0].title);
  assert.equal(result.sources[0].url, articles[0].url);
  assert.equal(result.sources[0].source, articles[0].source);
  assert.equal(result.sources[1].url, articles[1].url);
});

test('weekly overview reports unavailable article text without calling Ollama', async () => {
  const articles = [
    { title: 'Headline alone', url: 'https://example.test/no-body', source: 'Acme',
      publishedAt: null, excerpt: 'A short headline excerpt.', body: null },
  ];

  const result = await summarizeWeekArticles(config, articles);

  assert.equal(result.summary, 'No article text was available to summarize this week.');
  assert.equal(result.title, 'This week in AI');
  assert.equal(result.sources.length, 0);
  assert.equal(receivedInput, null);
});

test('weekly overview rejects an invalid Ollama reply', async () => {
  const articles = [
    { title: 'Streaming API', url: 'https://example.test/streaming', source: 'Acme',
      publishedAt: null, excerpt: null, body: 'Acme released a streaming audio API.' },
  ];
  reply = { title: 'A weekly title', summary: 42 };

  const result = summarizeWeekArticles(config, articles);

  await assert.rejects(result, { name: 'ZodError' });
});
