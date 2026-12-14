import { articleText } from '../helpers/article-text.js';

/**
 * Read the article text from one of the two reviewed Google blogs.
 *
 * @param link The original link saved from a trusted feed.
 * @returns Plain article text, or null if the page cannot be read.
 */
export async function fetchArticleBody(link: string) {
  try {
    let url = new URL(link);
    const signal = AbortSignal.timeout(10_000);
    for (let attempt = 0; attempt < 2; attempt++) {
      const isDeepMind = url.origin === 'https://deepmind.google' && /^\/blog\/[^/]+\/$/.test(url.pathname);
      const isGoogleBlog = url.origin === 'https://blog.google' && url.pathname.startsWith('/innovation-and-ai/');
      if ((!isDeepMind && !isGoogleBlog) || url.username || url.password) return null;

      const response = await fetch(url, { signal, redirect: 'manual' });
      const location = response.headers.get('location');
      // Some DeepMind feed links point to a Google blog post. Check the target before opening it.
      if (response.status >= 300 && response.status < 400 && location) {
        await response.body?.cancel();
        url = new URL(location, url);
        continue;
      }
      if (!response.ok) return null;
      const html = await response.text();
      if (html.length > 2_000_000) return null;

      // Both reviewed layouts put the article paragraphs in rich-text blocks.
      const blocks = html.matchAll(/<div\s+class=(?:"rich-text"|'rich-text'|rich-text)(?=\s|>)[^>]*>([\s\S]*?)<\/div>/gi);
      const body = Array.from(blocks, (block) => articleText(block[1])).filter(Boolean).join('\n');
      return body || null;
    }
  } catch {
    return null;
  }
  return null;
}
