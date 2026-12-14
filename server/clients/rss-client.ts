import Parser from 'rss-parser';
import { articleText } from '../helpers/article-text.js';

const trustedFeeds = new Map([
  ['mcp', { name: 'Model Context Protocol', url: 'https://blog.modelcontextprotocol.io/index.xml' }],
  ['deepmind', { name: 'Google DeepMind', url: 'https://deepmind.google/blog/rss.xml' }],
]);
const timeoutMs = 10_000;
const maxFeedChars = 1024 * 1024;

export interface RssArticle {
  title: string;
  url: string;
  source: string;
  publishedAt: string | null;
  excerpt: string | null;
  body?: string | null;
}

/**
 * Read article fields and any article body provided by the feed.
 *
 * @param xml RSS feed text.
 * @param source The name of the publisher.
 * @returns Articles with usable titles and links.
 */
export async function parseRssArticles(xml: string, source: string): Promise<RssArticle[]> {
  const parser = new Parser<object, { encodedBody?: string; contentBody?: string }>({
    defaultRSS: 2,
    customFields: { item: [['content:encoded', 'encodedBody'], ['content', 'contentBody']] },
  });
  const { items } = await parser.parseString(xml);

  return items.flatMap((item) => {
    const title = item.title?.trim();
    const link = item.link ? URL.parse(item.link.trim()) : null;
    if (!title || !link || !['http:', 'https:'].includes(link.protocol)) return [];

    // The MCP feed uses its RSS description for the full article. DeepMind uses it for a teaser.
    const html = item.encodedBody || item.contentBody || (source === trustedFeeds.get('mcp')?.name ? item.content : '');
    const body = html ? articleText(html) : '';
    return [{
      title,
      url: link.href,
      source,
      publishedAt: item.isoDate ?? null,
      excerpt: item.contentSnippet?.trim() || null,
      ...(body ? { body } : {}),
    }];
  });
}

export async function fetchRssArticles(feedId: string): Promise<RssArticle[]> {
  const feed = trustedFeeds.get(feedId);
  if (!feed) throw new Error('Choose a predefined RSS feed.');

  const response = await fetch(feed.url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) throw new Error(`Feed request failed with status ${response.status}.`);

  const xml = await response.text();
  if (xml.length > maxFeedChars) throw new Error('The feed exceeds the size limit.');

  return parseRssArticles(xml, feed.name);
}
