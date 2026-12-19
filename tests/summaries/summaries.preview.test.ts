import '../helpers/test-environment.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import { db } from '../../server/config/database.js';
import { saveArticle } from '../../server/repositories/article-repository.js';
import { summarizeTodayArticles } from '../../server/services/summary-service.js';
import { parseRssArticles } from '../../server/clients/rss-client.js';
import { openSourceTestDatabase } from '../helpers/source-database.js';
import { startTestServer, stopTestServer } from '../helpers/source-http.js';

const testDatabase = process.env.MYSQL_TEST_DATABASE;
const source = `Preview test ${randomUUID()}`;
const baseUrl = `https://example.test/${randomUUID()}`;
const realFetch = globalThis.fetch;
let database: Pool;
let app: Awaited<ReturnType<typeof startTestServer>>;

before(async () => {
  if (!testDatabase) return;
  database = await openSourceTestDatabase(testDatabase);
  process.env.NEWSLETTER_TIME_ZONE = 'America/New_York';
  process.env.OLLAMA_BASE_URL = 'http://ollama.example.test:11434';
  process.env.OLLAMA_MODEL = 'test-model';
  delete process.env.OLLAMA_AUTH_TOKEN;
  delete process.env.OLLAMA_AUTH_HEADER;
  app = await startTestServer();
});

after(async () => {
  try {
    if (app) await stopTestServer(app.server);
    if (database) await database.execute('DELETE FROM articles WHERE source = ?', [source]);
    if (database) await database.execute(
      "DELETE FROM daily_summaries WHERE time_zone = 'America/New_York' AND JSON_SEARCH(content, 'one', ?, NULL, '$.sources[*].source') IS NOT NULL",
      [source],
    );
  } finally {
    await db.end();
  }
});

test('Today includes articles from local midnight up to the next local midnight', { skip: !testDatabase }, async (context) => {
  // July 2 in New York spans 04:00 UTC July 2 to 04:00 UTC July 3.
  context.mock.timers.enable({ apis: ['Date'], now: new Date('2040-07-03T01:00:00Z') });
  const fixtures = [
    { title: 'Previous day', url: `${baseUrl}/previous`, publishedAt: '2040-07-02T03:59:59.999Z' },
    { title: 'Midnight release', url: `${baseUrl}/start`, publishedAt: '2040-07-02T04:00:00.000Z' },
    { title: 'Late release', url: `${baseUrl}/end`, publishedAt: '2040-07-03T03:59:59.999Z' },
    { title: 'Next day', url: `${baseUrl}/next`, publishedAt: '2040-07-03T04:00:00.000Z' },
    { title: 'Missing date', url: `${baseUrl}/undated`, publishedAt: null },
  ];
  for (const article of fixtures) {
    await saveArticle({ ...article, source, excerpt: 'A sample feed excerpt.', body: 'An API is now available.' });
  }

  const summary = 'An API is now available.';
  const ollamaFetch = context.mock.method(globalThis, 'fetch', async () => {
    const content = JSON.stringify({
      items: [
        { id: 0, release: summary, availability: null, keyPoints: [summary], whyItMatters: null },
        { id: 1, release: summary, availability: null, keyPoints: [summary], whyItMatters: null },
      ],
    });
    return Response.json({ message: { content } });
  });

  const response = await realFetch(`${app.url}/api/summaries/preview`, { method: 'POST' });
  const preview = await response.json();

  assert.equal(response.status, 200);
  assert.equal(preview.summary, `${summary}\n\n${summary}`);
  assert.equal(preview.sources.length, 2);
  assert.equal(preview.sources[0].url, fixtures[2].url);
  assert.equal(preview.sources[1].url, fixtures[1].url);
  assert.equal(preview.sources[0].keyPoints.length, 1);
  assert.equal(preview.sources[0].keyPoints[0], summary);
  assert.equal(preview.sources[0].whyItMatters, null);
  assert.equal(ollamaFetch.mock.callCount(), 1);

  const [url, options] = ollamaFetch.mock.calls[0].arguments;
  assert.equal(url, 'http://ollama.example.test:11434/api/chat');
  assert.equal(options?.method, 'POST');
  const request = JSON.parse(String(options?.body));
  const articles = JSON.parse(request.messages[1].content);
  assert.equal(articles.length, 2);
  assert.equal(articles[0].title, 'Late release');
  assert.equal(articles[1].title, 'Midnight release');
  assert.equal(articles[1].body, summary);

  const [rows] = await database.execute<RowDataPacket[]>(
    'SELECT CAST(content AS CHAR) AS content, article_count FROM daily_summaries WHERE summary_date = ? AND time_zone = ?',
    ['2040-07-02', 'America/New_York'],
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].article_count, 2);
  const saved = JSON.parse(rows[0].content);
  assert.equal(saved.heading, preview.heading);
  assert.equal(saved.summary, preview.summary);
  assert.equal(saved.sources.length, 2);
  assert.equal(saved.sources[0].url, fixtures[2].url);
  assert.equal(saved.sources[1].url, fixtures[1].url);
  assert.equal(saved.sources[0].keyPoints[0], summary);
  assert.equal(saved.sources[0].whyItMatters, null);
});

test('Today returns an empty preview without calling Ollama when the date has no articles', { skip: !testDatabase }, async (context) => {
  context.mock.timers.enable({ apis: ['Date'], now: new Date('2040-07-10T15:00:00Z') });
  const ollamaFetch = context.mock.method(globalThis, 'fetch', async () => new Response());

  const response = await realFetch(`${app.url}/api/summaries/preview`, { method: 'POST' });
  const preview = await response.json();

  assert.equal(response.status, 200);
  assert.equal(preview.summary, null);
  assert.equal(preview.sources.length, 0);
  assert.equal(preview.message, 'No saved articles were published for that day.');
  assert.equal(ollamaFetch.mock.callCount(), 0);
});

const ollama = { apiUrl: 'http://ollama.example.test/api', model: 'test-model', timeoutMs: 1000 };

test('Preview accepts a past date in the configured time zone', { skip: !testDatabase }, async (context) => {
  const article = {
    title: 'December release', url: `${baseUrl}/december`, source,
    publishedAt: '2040-12-11T04:30:00.000Z', excerpt: null,
    body: 'A new API was released. It supports streaming audio and JavaScript. Developers can stream audio from JavaScript applications.',
  };
  await saveArticle(article);
  const keyPoints = ['A new API was released.', 'It supports streaming audio.', 'It supports JavaScript.'];
  const whyItMatters = 'Developers can stream audio from JavaScript applications.';
  const content = JSON.stringify({ items: [{ id: 0, release: 'A new API was released.', availability: null, keyPoints, whyItMatters }] });
  context.mock.method(globalThis, 'fetch', async () => Response.json({ message: { content } }));
  const input = { date: '2040-12-10' };

  const response = await realFetch(`${app.url}/api/summaries/preview`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  });
  const preview = await response.json();

  assert.equal(response.status, 200);
  assert.equal(preview.sources.length, 1);
  assert.equal(preview.sources[0].url, article.url);
  assert.equal(preview.heading, `Preview for 2040-12-10 · ${source}`);
  assert.equal(preview.sources[0].keyPoints.length, 3);
  assert.equal(preview.sources[0].keyPoints[0], keyPoints[0]);
  assert.equal(preview.sources[0].keyPoints[1], keyPoints[1]);
  assert.equal(preview.sources[0].keyPoints[2], keyPoints[2]);
  assert.equal(preview.sources[0].whyItMatters, whyItMatters);

  const [rows] = await database.execute<RowDataPacket[]>(
    'SELECT CAST(content AS CHAR) AS content, article_count FROM daily_summaries WHERE summary_date = ? AND time_zone = ?',
    [input.date, 'America/New_York'],
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].article_count, 1);
  const saved = JSON.parse(rows[0].content);
  assert.equal(saved.heading, preview.heading);
  assert.equal(saved.summary, preview.summary);
  assert.equal(saved.sources.length, 1);
  assert.equal(saved.sources[0].title, preview.sources[0].title);
  assert.equal(saved.sources[0].url, article.url);
  assert.equal(saved.sources[0].source, source);
  assert.equal(saved.sources[0].coverage, preview.sources[0].coverage);
  assert.equal(saved.sources[0].summary, preview.sources[0].summary);
  assert.equal(saved.sources[0].keyPoints.length, 3);
  assert.equal(saved.sources[0].keyPoints[0], keyPoints[0]);
  assert.equal(saved.sources[0].keyPoints[1], keyPoints[1]);
  assert.equal(saved.sources[0].keyPoints[2], keyPoints[2]);
  assert.equal(saved.sources[0].whyItMatters, whyItMatters);
});

test('Preview rejects an impossible calendar date', async () => {
  const server = await startTestServer();
  try {
    const input = { date: '2026-02-30' };
    const response = await realFetch(`${server.url}/api/summaries/preview`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
    });
    const result = await response.json();
    assert.equal(response.status, 400);
    assert.equal(result.error, 'Use a real calendar date in YYYY-MM-DD format.');
  } finally {
    await stopTestServer(server.server);
  }
});

test('Today uses feed text first, reads a reviewed page, and labels an unavailable page', async (context) => {
  const releaseUrl = 'https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-transcribe-1/';
  const researchUrl = 'https://deepmind.google/blog/alphafold-kinome-mapping-the-internal-wiring-of-the-cell/';
  const unavailableUrl = 'https://deepmind.google/blog/example-unavailable/';
  const xml = `<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel>
    <item><title>Transcription models</title><link>${releaseUrl}</link><description>New transcription models</description>
    <content:encoded><![CDATA[<p>Gemini Transcribe 1 handles eight-hour recordings and is available through the Gemini API.</p>]]></content:encoded></item>
  </channel></rss>`;
  const publisher = 'Google DeepMind';
  const [release] = await parseRssArticles(xml, publisher);
  const research = { title: 'AlphaFold Kinome', url: researchUrl, source: publisher, publishedAt: null, excerpt: null };
  const unavailable = { ...research, title: 'Missing post', url: unavailableUrl };
  const researchBody = 'The database contains predictions for six species.';
  const releaseSentence = 'Google released Gemini Transcribe 1 for recordings up to eight hours.';
  const availability = 'Developers can access it through the Gemini API.';
  const keyPoints = ['Gemini Transcribe 1 handles recordings.', 'Recordings can last up to eight hours.', 'The model is available through the Gemini API.'];
  const whyItMatters = 'Developers can use the API to transcribe long audio recordings.';
  const ollamaFetch = context.mock.method(globalThis, 'fetch', async (url: Parameters<typeof fetch>[0]) => {
    if (String(url) === researchUrl) return new Response(`<div class="rich-text"><p>${researchBody}</p></div>`);
    if (String(url) === unavailableUrl) return new Response(null, { status: 404 });
    const content = JSON.stringify({ items: [{ id: 0, release: releaseSentence, availability, keyPoints, whyItMatters }] });
    return Response.json({ message: { content } });
  });

  const preview = await summarizeTodayArticles(ollama, [release, research, unavailable]);

  assert.equal(ollamaFetch.mock.callCount(), 3);
  const chat = ollamaFetch.mock.calls[2].arguments[1];
  const request = JSON.parse(String(chat?.body));
  const articles = JSON.parse(request.messages[1].content);
  assert.equal(articles.length, 2);
  assert.equal(articles[0].body, release.body);
  assert.equal(articles[1].body, researchBody);
  assert.equal(preview.heading, 'Today’s preview · Google DeepMind');
  assert.equal(preview.summary, `${releaseSentence} ${availability}`);
  assert.equal(preview.sources[0].summary, preview.summary);
  assert.equal(preview.sources[0].keyPoints.length, 3);
  assert.equal(preview.sources[0].keyPoints[0], keyPoints[0]);
  assert.equal(preview.sources[0].whyItMatters, whyItMatters);
  assert.equal(preview.sources.length, 2);
  assert.equal(preview.sources[0].url, releaseUrl);
  assert.equal(preview.sources[1].url, unavailableUrl);
  assert.equal(preview.sources[1].coverage, 'Headline only');
  assert.equal(preview.sources[1].summary, null);
  assert.equal(preview.sources[1].keyPoints.length, 0);
  assert.equal(preview.sources[1].whyItMatters, null);
});

test('Today shows a message when the model skips every article', async (context) => {
  const article = {
    title: 'Research result', url: 'https://example.test/research', source, publishedAt: null,
    excerpt: null, body: 'The team published a research paper.',
  };
  const content = JSON.stringify({ items: [] });
  context.mock.method(globalThis, 'fetch', async () => Response.json({ message: { content } }));

  const preview = await summarizeTodayArticles(ollama, [article]);

  assert.equal(preview.summary, 'No developer-relevant updates today');
  assert.equal(preview.sources.length, 0);
});
