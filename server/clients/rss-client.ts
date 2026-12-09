import Parser from 'rss-parser';

const trustedFeeds = new Map([
  ['mcp', { name: 'Model Context Protocol', url: 'https://blog.modelcontextprotocol.io/index.xml' }],
]);
const timeoutMs = 10_000;
const maxFeedBytes = 1024 * 1024;

interface RssArticle {
  title: string;
  url: string;
  source: string;
  publishedAt: string | null;
  excerpt: string | null;
}

/**
 * Turn feed XML into article objects.
 *
 * @param body The feed XML as UTF-8 bytes.
 * @param source The source name to attach to each article.
 * @returns A promise with the usable articles in feed order.
 * @throws A short error if the feed cannot be read safely.
 */
export async function parseRssArticles(body: Buffer, source: string): Promise<RssArticle[]> {
  let items: Parser.Item[];
  try {
    const xml = new TextDecoder('utf-8', { fatal: true }).decode(body);
    // Feed documents do not need declarations that can refer to other files.
    if (xml.includes('<!DOCTYPE')) throw new Error('Document type declarations are not allowed.');
    const parser = new Parser({ defaultRSS: 2 });
    const feed = await parser.parseString(xml);
    items = feed.items;
  } catch {
    throw new Error('The response is not readable RSS XML.');
  }

  const articles: RssArticle[] = [];
  for (const item of items) {
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    const link = typeof item.link === 'string' ? URL.parse(item.link.trim()) : null;
    if (!title || !link || (link.protocol !== 'http:' && link.protocol !== 'https:') || link.username || link.password) {
      continue;
    }

    const excerpt = item.contentSnippet?.trim() || null;
    articles.push({ title, url: link.href, source, publishedAt: item.isoDate ?? null, excerpt });
  }
  return articles;
}

/**
 * Download and read one of the feeds predefined in the backend.
 *
 * @param feedId The saved code for a trusted feed, such as `mcp`.
 * @returns A promise with the article objects from the selected feed.
 * @throws A short error if the feed is unknown, unavailable, oversized, or unreadable.
 */
export async function fetchRssArticles(feedId: string): Promise<RssArticle[]> {
  const feed = trustedFeeds.get(feedId);
  if (!feed) throw new Error('Choose a predefined RSS feed.');

  const signal = AbortSignal.timeout(timeoutMs);
  let response: Response;
  try {
    response = await fetch(feed.url, {
      headers: { Accept: 'application/rss+xml, application/xml, text/xml' },
      redirect: 'error',
      signal,
    });
  } catch {
    throw new Error(signal.aborted ? 'The feed download timed out.' : 'Could not download the feed.');
  }
  if (!response.ok || !response.body) {
    await response.body?.cancel().catch(() => {});
    throw new Error('The feed server did not return a readable response.');
  }

  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = response.body.getReader();
  try {
    // Count the received bytes, since the server may not report the download size.
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxFeedBytes) {
        await reader.cancel().catch(() => {});
        break;
      }
      chunks.push(value);
    }
  } catch {
    throw new Error(signal.aborted ? 'The feed download timed out.' : 'Could not read the feed response.');
  } finally {
    reader.releaseLock();
  }
  if (size > maxFeedBytes) throw new Error('The feed exceeds the 1 MiB download limit.');

  return parseRssArticles(Buffer.concat(chunks, size), feed.name);
}
