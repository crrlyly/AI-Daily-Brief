import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { closeDatabase, getDatabase, initializeDatabase } from '../../server/config/database.js';
import { readConfig } from '../../server/config/env.js';

/**
 * Open the separate MySQL database and confirm it is the one the tests requested.
 *
 * @param databaseName The name supplied through MYSQL_TEST_DATABASE.
 * @returns A promise that gives the verified test connection pool.
 * It fails if the name is missing, matches the app database, or cannot be selected.
 */
export async function openSourceTestDatabase(databaseName: string | undefined) {
  const { mysql } = readConfig();
  assert.ok(databaseName && databaseName.toLowerCase() !== mysql.database.toLowerCase(),
    'MYSQL_TEST_DATABASE must be different from the app database.');
  assert.ok(mysql.user, 'Set MySQL settings before running the live tests.');

  initializeDatabase({ ...mysql, database: databaseName });
  const database = getDatabase();
  try {
    const [rows] = await database.query<(RowDataPacket & { databaseName: string })[]>(
      'SELECT DATABASE() AS databaseName',
    );
    assert.equal(rows.length, 1);
    const selected = rows[0];
    assert.equal(selected.databaseName, databaseName);
    return database;
  } catch (error) {
    await closeDatabase();
    throw error;
  }
}

/**
 * Save a sample source so an endpoint test has a row to work with.
 *
 * @param database The verified test connection pool.
 * @param source The sample's fields and any preset or removal state it needs.
 * @returns A promise that gives the ID MySQL assigned to the sample.
 */
export async function insertSourceFixture(database: Pool, source: {
  name: string;
  sourceType: 'feed' | 'github';
  location: string;
  isPreset?: boolean;
  removedAt?: string;
}) {
  const key = createHash('sha256').update(`${source.sourceType}:${source.location}`).digest();
  const [result] = await database.execute<ResultSetHeader>(
    'INSERT INTO sources (name, source_type, location, source_key, is_preset, removed_at) VALUES (?, ?, ?, ?, ?, ?)',
    [source.name, source.sourceType, source.location, key, source.isPreset ?? false, source.removedAt ?? null],
  );
  return result.insertId;
}

/**
 * Remove the sample rows at the exact locations reserved for this test suite.
 *
 * @param database The verified test connection pool.
 * @param locations The unique locations the tests used for their sample rows.
 * @returns A promise that finishes after removing those rows.
 */
export async function clearSourceFixtures(database: Pool, locations: string[]) {
  for (const location of locations) {
    await database.execute('DELETE FROM sources WHERE location = ?', [location]);
  }
}
