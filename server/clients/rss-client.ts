import { SaxesParser } from 'saxes';
import { downloadPublicHttps } from './safe-http-client.js';

const rssAcceptHeader = 'application/rss+xml, application/xml, text/xml';

/**
 * Check that the reply is readable RSS with an RSS root and one channel.
 *
 * @param body The downloaded, size-checked bytes.
 * @returns No value. Returning normally means the RSS structure passed.
 * @throws A safe error if the XML is malformed, unsafe, or has the wrong structure.
 */
function validateRss(body: Buffer) {
  const parser = new SaxesParser({ xmlns: true });

  let depth = 0;
  let isRss = false;
  let channels = 0;

  parser.on('opentag', (tag) => {
    // The channel must sit directly inside <rss>, not inside an article or an extension.
    if (depth === 0) isRss = tag.name === 'rss' && !tag.uri;
    if (depth === 1 && tag.name === 'channel' && !tag.uri) channels++;
    depth++;
  });

  parser.on('closetag', () => { depth--; });
  parser.on('doctype', () => { throw new Error('Document type declarations are not allowed.'); });
  parser.on('xmldecl', ({ encoding }) => {
    if (encoding && encoding.toLowerCase() !== 'utf-8') throw new Error('The feed must use UTF-8.');
  });

  try {
    const xml = new TextDecoder('utf-8', { fatal: true }).decode(body);
    parser.write(xml).close();
  } catch {
    throw new Error('The response is not readable RSS XML.');
  }
  if (!isRss || channels !== 1) throw new Error('The response is not readable RSS XML.');
}

/**
 * Check whether a public HTTPS URL returns a readable RSS feed.
 *
 * @param location The saved feed URL to check.
 * @returns A promise that finishes without a value when the feed passes.
 * @throws A short error the source service can report without exposing the feed contents.
 */
export async function checkRssFeed(location: string): Promise<void> {
  const body = await downloadPublicHttps(location, rssAcceptHeader);
  validateRss(body);
}
