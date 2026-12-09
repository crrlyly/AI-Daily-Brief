import assert from 'node:assert/strict';
import dns from 'node:dns/promises';
import { EventEmitter } from 'node:events';
import type { IncomingHttpHeaders } from 'node:http';
import https, { type RequestOptions } from 'node:https';
import { Readable } from 'node:stream';
import { test, type TestContext } from 'node:test';
import { checkRssFeed } from '../server/clients/rss-client.js';

const sampleFeed = '<rss version="2.0"><channel><title>Daily &amp; Brief</title></channel></rss>';
const feedUrl = 'https://feed.example.test/rss.xml';
const publicAddress = '8.8.8.8';
const otherPublicAddress = '1.1.1.1';

interface FeedReply {
  statusCode: number;
  headers?: IncomingHttpHeaders;
  chunks?: Buffer[];
}

/**
 * Give the client controlled HTTPS replies without opening any network connections.
 *
 * @param context The test that owns the temporary replacement for HTTPS.
 * @param replies The replies to send in order, one for each request.
 * @returns The recorded HTTPS options so the test can inspect the selected IP and hostname.
 */
function mockFeedReplies(context: TestContext, replies: FeedReply[]) {
  const requests: RequestOptions[] = [];
  context.mock.method(https, 'get', (options: RequestOptions, receive: (response: Readable) => void) => {
    const reply = replies[requests.length];
    requests.push(options);
    assert.ok(reply, 'Unexpected HTTPS request.');
    const response = Object.assign(Readable.from(reply.chunks ?? []), {
      statusCode: reply.statusCode,
      headers: reply.headers ?? {},
    });
    queueMicrotask(() => receive(response));
    return new EventEmitter();
  });
  return requests;
}

test('RSS client uses the checked IP and original hostname on both sides of a redirect', async (context) => {
  const lookup = context.mock.method(dns, 'lookup', async (hostname: string) => [
    { address: hostname === 'feed.example.test' ? publicAddress : otherPublicAddress, family: 4 },
  ]);
  const requests = mockFeedReplies(context, [
    { statusCode: 302, headers: { location: 'https://publisher.example.test/latest.xml' } },
    { statusCode: 200, chunks: [Buffer.from(sampleFeed)] },
  ]);

  await checkRssFeed(feedUrl);

  assert.equal(lookup.mock.callCount(), 2);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].hostname, publicAddress);
  assert.equal(requests[0].servername, 'feed.example.test');
  assert.equal(requests[0].rejectUnauthorized, true);
  assert.equal(requests[1].hostname, otherPublicAddress);
  assert.equal(requests[1].servername, 'publisher.example.test');
  assert.equal(requests[1].rejectUnauthorized, true);
});

test('RSS client blocks a private address returned for the redirect host', async (context) => {
  context.mock.method(dns, 'lookup', async (hostname: string) => [
    { address: hostname === 'feed.example.test' ? publicAddress : '192.168.1.1', family: 4 },
  ]);
  const requests = mockFeedReplies(context, [
    { statusCode: 302, headers: { location: 'https://private.example.test/feed.xml' } },
  ]);

  const result = checkRssFeed(feedUrl);

  await assert.rejects(result, { message: 'The feed must use a public network address.' });
  assert.equal(requests.length, 1);
});

test('RSS client stops after three redirects', async (context) => {
  context.mock.method(dns, 'lookup', async () => [{ address: publicAddress, family: 4 }]);
  const redirect = { statusCode: 302, headers: { location: '/redirect.xml' } };
  const requests = mockFeedReplies(context, [redirect, redirect, redirect, redirect]);

  const result = checkRssFeed(feedUrl);

  await assert.rejects(result, { message: 'The feed redirected too many times.' });
  assert.equal(requests.length, 4);
});

test('RSS client rejects malformed XML', async (context) => {
  context.mock.method(dns, 'lookup', async () => [{ address: publicAddress, family: 4 }]);
  const invalidFeed = '<rss><channel></rss>';
  mockFeedReplies(context, [{ statusCode: 200, chunks: [Buffer.from(invalidFeed)] }]);

  const result = checkRssFeed(feedUrl);

  await assert.rejects(result, { message: 'The response is not readable RSS XML.' });
});

test('RSS client rejects an XML document type declaration', async (context) => {
  context.mock.method(dns, 'lookup', async () => [{ address: publicAddress, family: 4 }]);
  const feedWithDocumentType = '<!DOCTYPE rss>' + sampleFeed;
  mockFeedReplies(context, [{ statusCode: 200, chunks: [Buffer.from(feedWithDocumentType)] }]);

  const result = checkRssFeed(feedUrl);

  await assert.rejects(result, { message: 'The response is not readable RSS XML.' });
});

test('RSS client rejects a download over one MiB without a size header', async (context) => {
  context.mock.method(dns, 'lookup', async () => [{ address: publicAddress, family: 4 }]);
  const oneMiB = Buffer.alloc(1024 * 1024);
  mockFeedReplies(context, [{ statusCode: 200, chunks: [oneMiB, Buffer.from('x')] }]);

  const result = checkRssFeed(feedUrl);

  await assert.rejects(result, { message: 'The feed exceeds the 1 MiB download limit.' });
});

test('RSS client times out when the hostname lookup does not finish', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  context.mock.method(dns, 'lookup', () => new Promise(() => {}));
  const requests = mockFeedReplies(context, []);

  const result = checkRssFeed(feedUrl);
  context.mock.timers.tick(10_000);

  await assert.rejects(result, { message: 'The feed download timed out.' });
  assert.equal(requests.length, 0);
});
