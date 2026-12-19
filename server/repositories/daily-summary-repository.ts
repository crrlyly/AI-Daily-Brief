import type { RowDataPacket } from 'mysql2/promise';
import { db } from '../config/database.js';

export interface DailySummaryContent {
  heading: string;
  summary: string;
  sources: {
    title: string;
    url: string;
    source: string;
    coverage: string;
    summary: string | null;
    keyPoints?: string[];
    whyItMatters?: string | null;
  }[];
}

export interface SavedDailySummary {
  date: string;
  timeZone: string;
  content: DailySummaryContent;
  createdAt: string;
  updatedAt: string;
  articleCount: number | null;
}

/**
 * Save a finished summary, replacing the content already saved for that day and time zone.
 *
 * @param date The newsletter date in YYYY-MM-DD format.
 * @param timeZone The newsletter time zone, such as America/New_York.
 * @param content The finished heading and article cards, including original links and any generated key points/relevance.
 * @param articleCount The number of input articles considered, including skipped stories.
 * @returns A promise that finishes after saving. No value is returned.
 * @throws The database error if saving fails.
 */
export async function saveDailySummary(date: string, timeZone: string, content: DailySummaryContent, articleCount: number): Promise<void> {
  const json = JSON.stringify(content);
  await db.execute(
    `INSERT INTO daily_summaries (summary_date, time_zone, content, article_count, created_at, updated_at)
     VALUES (?, ?, ?, ?, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))
     ON DUPLICATE KEY UPDATE content = ?, article_count = ?, updated_at = UTC_TIMESTAMP(3)`,
    [date, timeZone, json, articleCount, json, articleCount],
  );
}

/**
 * Read a saved daily summary without calling Ollama.
 *
 * @param date The newsletter date in YYYY-MM-DD format.
 * @param timeZone The time zone used when saving the summary.
 * @returns The saved result, input article count, and UTC save times, or null if nothing is saved.
 * Article count is null for older summaries that have not been regenerated.
 * @throws The database error if reading fails.
 */
export async function getDailySummary(date: string, timeZone: string): Promise<SavedDailySummary | null> {
  const [rows] = await db.execute<RowDataPacket[]>(
    `SELECT DATE_FORMAT(summary_date, '%Y-%m-%d') AS date, time_zone AS timeZone,
            CAST(content AS CHAR) AS content, article_count AS articleCount,
            DATE_FORMAT(created_at, '%Y-%m-%dT%H:%i:%s.%fZ') AS createdAt,
            DATE_FORMAT(updated_at, '%Y-%m-%dT%H:%i:%s.%fZ') AS updatedAt
     FROM daily_summaries WHERE summary_date = ? AND time_zone = ?`,
    [date, timeZone],
  );
  const row = rows[0];
  if (!row) return null;

  const content: DailySummaryContent = JSON.parse(row.content);
  return { date: row.date, timeZone: row.timeZone, content, articleCount: row.articleCount, createdAt: row.createdAt, updatedAt: row.updatedAt };
}
