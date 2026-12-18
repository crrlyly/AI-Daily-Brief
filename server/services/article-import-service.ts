import { fetchRssArticles } from '../clients/rss-client.js';
import { saveArticle } from '../repositories/article-repository.js';

/**
 * Fetch one predefined feed and save its articles without duplicate URLs.
 *
 * @param feedId The predefined feed to fetch.
 * @param counts Saved and skipped counts, updated as each article finishes.
 * @returns The completed counts. If an import fails, counts still describe the work already saved.
 */
export async function importFeedArticles(feedId: string, counts: { saved: number; skipped: number }) {
  const articles = await fetchRssArticles(feedId);
  for (const article of articles) {
    const inserted = await saveArticle(article);
    if (inserted) counts.saved++;
    else counts.skipped++;
  }
  return counts;
}
