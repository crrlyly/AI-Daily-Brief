import { createHash } from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import type { RssArticle } from '../clients/rss-client.js';
import { db } from '../config/database.js';

/**
 * Save one RSS article. If it is already saved, fill in a missing feed body when available.
 *
 * @param article The article returned by the RSS parser.
 * @returns A promise with true if MySQL saved a new row or false if the URL was already saved.
 * @throws The database error if the insert fails for another reason.
 */
export async function saveArticle(article: RssArticle): Promise<boolean> {
  const url = new URL(article.url);
  // The part after # points to a section of the same article.
  url.hash = '';
  const articleUrl = url.href;
  const urlKey = createHash('sha256').update(articleUrl).digest();
  const publishedAt = article.publishedAt?.slice(0, -1).replace('T', ' ') ?? null;

  try {
    await db.execute(
      `INSERT INTO articles (title, url, url_key, source, published_at, excerpt, body)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [article.title, articleUrl, urlKey, article.source, publishedAt, article.excerpt, article.body ?? null],
    );
    return true;
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ER_DUP_ENTRY') {
      if (article.body) {
        await db.execute('UPDATE articles SET body = ? WHERE url_key = ? AND body IS NULL', [article.body, urlKey]);
      }
      return false;
    }
    throw error;
  }
}

/**
 * Read articles published on a UTC date or its two neighboring dates.
 *
 * @param utcDate The current UTC date in YYYY-MM-DD format.
 * @returns Articles with UTC timestamps, newest first, for a local-day check.
 */
export async function findArticlesNearDate(utcDate: string): Promise<RssArticle[]> {
  const [articles] = await db.execute<(RowDataPacket & RssArticle)[]>(
    `SELECT title, url, source, excerpt, body,
            DATE_FORMAT(published_at, '%Y-%m-%dT%H:%i:%sZ') AS publishedAt
     FROM articles
     WHERE published_at >= DATE_SUB(CAST(? AS DATE), INTERVAL 1 DAY)
       AND published_at < DATE_ADD(CAST(? AS DATE), INTERVAL 2 DAY)
     ORDER BY published_at DESC, id DESC`,
    [utcDate, utcDate],
  );
  return articles;
}

/**
 * Read articles around a calendar-date range for a later time-zone check.
 * @param startDate The first date in YYYY-MM-DD format.
 * @param endDate The last date in YYYY-MM-DD format, included in the range.
 * @returns Saved articles, newest first, with one extra UTC day on each side.
 */
export async function findArticlesNearDateRange(startDate: string, endDate: string): Promise<RssArticle[]> {
  const [articles] = await db.execute<(RowDataPacket & RssArticle)[]>(
    `SELECT title, url, source, excerpt, body,
            DATE_FORMAT(published_at, '%Y-%m-%dT%H:%i:%sZ') AS publishedAt
     FROM articles
     WHERE published_at >= DATE_SUB(CAST(? AS DATE), INTERVAL 1 DAY)
       AND published_at < DATE_ADD(CAST(? AS DATE), INTERVAL 2 DAY)
     ORDER BY published_at DESC, id DESC`,
    [startDate, endDate],
  );
  return articles;
}
