import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fetchRssArticles, parseRssArticles } from '../server/clients/rss-client.js';

const sampleXml = `
<rss version="2.0">
  <channel>
    <item><title>Tools &amp; tips</title><link>https://example.test/tools</link></item>
  </channel>
</rss>`;

test('RSS client fetches the predefined MCP URL and disables redirects', async (context) => {
  const retrieve = context.mock.method(globalThis, 'fetch', async () => new Response(sampleXml));
  const timeout = context.mock.method(AbortSignal, 'timeout', () => new AbortController().signal);

  const articles = await fetchRssArticles('mcp');

  assert.equal(retrieve.mock.callCount(), 1);
  const [url, options] = retrieve.mock.calls[0].arguments;
  assert.equal(url, 'https://blog.modelcontextprotocol.io/index.xml');
  assert.equal(options?.redirect, 'error');
  assert.equal(timeout.mock.calls[0].arguments[0], 10_000);
  assert.equal(articles.length, 1);
  const article = articles[0];
  assert.equal(article.title, 'Tools & tips');
  assert.equal(article.url, 'https://example.test/tools');
  assert.equal(article.source, 'Model Context Protocol');
});

test('RSS client rejects an unknown feed before making a request', async (context) => {
  const retrieve = context.mock.method(globalThis, 'fetch', async () => new Response(sampleXml));

  const result = fetchRssArticles('https://example.test/unlisted.xml');

  await assert.rejects(result, { message: 'Choose a predefined RSS feed.' });
  assert.equal(retrieve.mock.callCount(), 0);
});

test('RSS client reports a feed download timeout', async (context) => {
  const signal = AbortSignal.abort();
  context.mock.method(AbortSignal, 'timeout', () => signal);
  context.mock.method(globalThis, 'fetch', async (_url: string, options: RequestInit) => {
    options.signal?.throwIfAborted();
    return new Response(sampleXml);
  });

  const result = fetchRssArticles('mcp');

  await assert.rejects(result, { message: 'The feed download timed out.' });
});

test('RSS client rejects a download over one MiB without a size header', async (context) => {
  const oversizedBody = Buffer.alloc(1024 * 1024 + 1);
  context.mock.method(globalThis, 'fetch', async () => new Response(oversizedBody));

  const result = fetchRssArticles('mcp');

  await assert.rejects(result, { message: 'The feed exceeds the 1 MiB download limit.' });
});

test('RSS parser rejects an XML document type declaration', async () => {
  const xml = '<!DOCTYPE rss>' + sampleXml;

  const result = parseRssArticles(Buffer.from(xml), 'Example Publisher');

  await assert.rejects(result, { message: 'The response is not readable RSS XML.' });
});

test('RSS parser turns sample items into article objects', async () => {
  const xml = `
<rss version="2.0">
  <channel>
    <title>Example Feed</title>
    <item>
      <title>  Tools &amp; tips  </title>
      <link>https://example.test/tools</link>
      <pubDate>Wed, 09 Dec 2026 14:00:00 GMT</pubDate>
      <description><![CDATA[Three tips for developers.]]></description>
    </item>
    <item>
      <title>Release notes</title>
      <link>https://example.test/releases</link>
    </item>
  </channel>
</rss>`;
  const source = 'Example Publisher';

  const articles = await parseRssArticles(Buffer.from(xml), source);

  assert.equal(articles.length, 2);

  const first = articles[0];
  assert.equal(first.title, 'Tools & tips');
  assert.equal(first.url, 'https://example.test/tools');
  assert.equal(first.source, source);
  assert.equal(first.publishedAt, '2026-12-09T14:00:00.000Z');
  assert.equal(first.excerpt, 'Three tips for developers.');

  const second = articles[1];
  assert.equal(second.title, 'Release notes');
  assert.equal(second.url, 'https://example.test/releases');
  assert.equal(second.source, source);
  assert.equal(second.publishedAt, null);
  assert.equal(second.excerpt, null);
});

test('RSS parser skips items without a usable title or link', async () => {
  const xml = `
<rss version="2.0">
  <channel>
    <item><link>https://example.test/untitled</link></item>
    <item><title>Missing link</title></item>
    <item><title>Unusable link</title><link>/relative</link></item>
    <item><title>Keep this</title><link>https://example.test/keep</link></item>
  </channel>
</rss>`;

  const articles = await parseRssArticles(Buffer.from(xml), 'Example Publisher');

  assert.equal(articles.length, 1);
  const article = articles[0];
  assert.equal(article.title, 'Keep this');
  assert.equal(article.url, 'https://example.test/keep');
});

test('RSS parser throws an error for malformed sample XML', async () => {
  const xml = '<rss><channel><item><title>Broken</rss>';

  await assert.rejects(
    parseRssArticles(Buffer.from(xml), 'Example Publisher'),
    { message: 'The response is not readable RSS XML.' },
  );
});
