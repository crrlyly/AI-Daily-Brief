import type { RowDataPacket } from 'mysql2/promise';
import { db } from '../config/database.js';

export interface WeeklySummaryContent {
  title?: string;
  summary: string;
  sources: { title: string; url: string; source: string }[];
}

export interface SavedWeeklySummary {
  weekStart: string;
  throughDate: string;
  timeZone: string;
  content: WeeklySummaryContent;
  createdAt: string;
  updatedAt: string;
}

/**
 * Save a completed weekly overview, replacing the existing row for that week and time zone.
 * @param weekStart That week's Monday in YYYY-MM-DD format.
 * @param throughDate The last calendar day included in the overview.
 * @param timeZone The newsletter time zone used to select the articles.
 * @param content The finished title, paragraph, and original background-source links. Older saves may lack a title.
 * @returns A promise that finishes after saving. No value is returned.
 * @throws The database error if saving fails.
 */
export async function saveWeeklySummary(weekStart: string, throughDate: string, timeZone: string, content: WeeklySummaryContent): Promise<void> {
  const json = JSON.stringify(content);
  await db.execute(
    `INSERT INTO weekly_summaries (week_start, through_date, time_zone, content, created_at, updated_at)
     VALUES (?, ?, ?, ?, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))
     ON DUPLICATE KEY UPDATE through_date = ?, content = ?, updated_at = UTC_TIMESTAMP(3)`,
    [weekStart, throughDate, timeZone, json, throughDate, json],
  );
}

/**
 * Read a saved weekly overview without generating anything.
 * @param weekStart That week's Monday in YYYY-MM-DD format.
 * @param timeZone The newsletter time zone used when saving it.
 * @returns The saved overview, date range, and UTC save times, or null if missing.
 * @throws The database error if reading fails.
 */
export async function getWeeklySummary(weekStart: string, timeZone: string): Promise<SavedWeeklySummary | null> {
  const [rows] = await db.execute<RowDataPacket[]>(
    `SELECT DATE_FORMAT(week_start, '%Y-%m-%d') AS weekStart,
            DATE_FORMAT(through_date, '%Y-%m-%d') AS throughDate,
            time_zone AS timeZone, CAST(content AS CHAR) AS content,
            DATE_FORMAT(created_at, '%Y-%m-%dT%H:%i:%s.%fZ') AS createdAt,
            DATE_FORMAT(updated_at, '%Y-%m-%dT%H:%i:%s.%fZ') AS updatedAt
     FROM weekly_summaries WHERE week_start = ? AND time_zone = ?`,
    [weekStart, timeZone],
  );
  const row = rows[0];
  if (!row) return null;

  const content: WeeklySummaryContent = JSON.parse(row.content);
  return { weekStart: row.weekStart, throughDate: row.throughDate, timeZone: row.timeZone,
    content, createdAt: row.createdAt, updatedAt: row.updatedAt };
}
