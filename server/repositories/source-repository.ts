import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { getDatabase } from '../config/database.js';

interface CustomSourceRow extends RowDataPacket {
  name: string;
  sourceType: 'feed' | 'github';
  location: string;
  isEnabled: number;
}

/**
 * Save a custom source using the table's default disabled status.
 *
 * @param source The cleaned-up name, type, location, and duplicate-check key.
 * @returns A promise that gives the ID MySQL assigned to the new row.
 */
export async function insertSource(
  source: { name: string; sourceType: 'feed' | 'github'; location: string; key: Buffer },
) {
  const database = getDatabase();
  const [result] = await database.execute<ResultSetHeader>(
    'INSERT INTO sources (name, source_type, location, source_key) VALUES (?, ?, ?, ?)',
    [source.name, source.sourceType, source.location, source.key],
  );
  return result.insertId;
}

/**
 * Read a custom source and hold its row until the edit finishes.
 *
 * @param connection The connection already running the edit transaction.
 * @param id The source's ID.
 * @returns A promise that gives the source, or undefined if it cannot be edited.
 */
export async function findSourceForEdit(connection: PoolConnection, id: number): Promise<CustomSourceRow | undefined> {
  const [rows] = await connection.execute<CustomSourceRow[]>(
    `SELECT name, source_type AS sourceType, location, is_enabled AS isEnabled
     FROM sources
     WHERE id = ? AND is_preset = 0 AND removed_at IS NULL AND source_type IN ('feed', 'github')
     FOR UPDATE`,
    [id],
  );
  return rows[0];
}

/**
 * Save the edit on the row already held by this transaction.
 *
 * @param connection The connection holding the source row.
 * @param source The ID and new values. A changed location clears previous check results.
 * @returns A promise that finishes with no value when MySQL saves the row.
 */
export async function updateSource(
  connection: PoolConnection,
  source: { id: number; name: string; location: string; key: Buffer; locationChanged: boolean },
) {
  // A previous check says nothing about a different location. Keep those results for name-only edits.
  await connection.execute(
    `UPDATE sources
     SET name = ?, location = ?, source_key = ?,
         is_enabled = IF(?, 0, is_enabled),
         last_success_at = IF(?, NULL, last_success_at),
         last_error = IF(?, NULL, last_error)
     WHERE id = ?`,
    [source.name, source.location, source.key, source.locationChanged, source.locationChanged, source.locationChanged, source.id],
  );
}
