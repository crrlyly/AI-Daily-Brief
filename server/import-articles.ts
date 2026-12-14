import { fetchRssArticles } from './clients/rss-client.js';
import { db } from './config/database.js';
import { readConfig } from './config/env.js';
import { saveArticle } from './repositories/article-repository.js';

let saved = 0;
let skipped = 0;
const feedId = process.argv[2] ?? 'mcp';

try {
  const { mysql } = readConfig();
  if (!mysql.user) throw new Error('MySQL is not configured.');

  try {
    const articles = await fetchRssArticles(feedId);
    for (const article of articles) {
      const inserted = await saveArticle(article);
      if (inserted) {
        saved++;
      } else {
        skipped++;
      }
    }
  } finally {
    await db.end();
  }

  console.log(`Saved ${saved} articles. Skipped ${skipped} already saved.`);
} catch {
  console.error(`Import failed. Saved ${saved} articles. Skipped ${skipped} already saved. Check the feed, MySQL settings, and migration 002.`);
  process.exitCode = 1;
}
