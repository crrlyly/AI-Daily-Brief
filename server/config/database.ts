import { createPool, type Pool, type PoolConnection } from 'mysql2/promise';
import type { readConfig } from './env.js';

let pool: Pool | undefined;

/**
 * Set up the MySQL connection pool once when Express starts.
 *
 * @param config The database address, name, and sign-in details.
 * @returns No value. If no MySQL user is configured, the app starts without a pool.
 * @throws An error if a pool is already set up.
 */
export function initializeDatabase(config: ReturnType<typeof readConfig>['mysql']) {
  if (pool) throw new Error('The database pool is already set up.');
  if (!config.user) return;
  pool = createPool({ ...config, connectTimeout: 5000, connectionLimit: 4, queueLimit: 10 });
}

/**
 * Get the shared MySQL connections for a request that needs to read or write data.
 *
 * @returns The connection pool set up at startup.
 * @throws An error if no pool was set up. Express turns it into HTTP 503 for source requests.
 */
export function getDatabase() {
  if (!pool) throw new Error('The source database is unavailable.');
  return pool;
}

/**
 * Stop using the current pool and close its connections.
 *
 * @returns A promise that finishes with no value after the connections close.
 */
export async function closeDatabase() {
  const currentPool = pool;
  pool = undefined;
  await currentPool?.end();
}

/**
 * Run several MySQL statements together so they succeed or fail as a group.
 *
 * @param work The work to run on that connection.
 * @returns A promise that gives the result after MySQL saves the changes.
 * It rejects if the work fails or the changes cannot be saved.
 */
export async function inTransaction<T>(work: (connection: PoolConnection) => Promise<T>) {
  const database = getDatabase();
  const connection = await database.getConnection();
  let reusable = true;
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    // A connection that could not undo its changes must stay out of the pool.
    await connection.rollback().catch(() => {
      reusable = false;
      connection.destroy();
    });
    throw error;
  } finally {
    if (reusable) connection.release();
  }
}
