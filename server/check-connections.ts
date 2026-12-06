import { createConnection, type RowDataPacket } from 'mysql2/promise';
import { checkOllamaModel } from './clients/ollama-client.js';
import { readConfig } from './config/env.js';

/**
 * Try signing in to MySQL, read its server version, and close the connection.
 *
 * @param config The MySQL address, port, database name, and login details.
 * @returns A promise that finishes with no value. The function prints the result,
 * skips the check without a username, and marks the command as failed if the check fails.
 */
async function checkMysql(config: ReturnType<typeof readConfig>['mysql']) {
  if (!config.user) {
    console.log('MySQL: skipped. Set MYSQL_USER and the other MySQL settings in .env.');
    return;
  }
  try {
    const connection = await createConnection({ ...config, connectTimeout: 5000 });
    try {
      const [rows] = await connection.query<(RowDataPacket & { version: string })[]>('SELECT VERSION() AS version');
      console.log(`MySQL: connected. Server version ${rows[0].version}.`);
    } finally {
      await connection.end();
    }
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    // Report the error code so the user can look it up without printing connection details.
    const safeCode = code && /^[A-Z0-9_]+$/.test(code) ? ` (${code})` : '';
    console.error(`MySQL: connection check failed${safeCode}. Check the service and .env settings.`);
    process.exitCode = 1;
  }
}

/**
 * Check the remote Ollama connection and print whether the model is available.
 *
 * @param config The remote address, model name, and connection settings, or undefined to skip.
 * @returns A promise that finishes with no value. A failed check prints a message
 * and marks the command as failed.
 */
async function checkOllama(config: ReturnType<typeof readConfig>['ollama']) {
  if (!config) {
    console.log('Ollama: skipped. Set OLLAMA_BASE_URL and OLLAMA_MODEL in .env.');
    return;
  }
  try {
    await checkOllamaModel(config);
    console.log('Ollama: connected. Configured model is available.');
  } catch (error) {
    console.error(`Ollama: ${error instanceof Error ? error.message : 'Connection check failed.'}`);
    process.exitCode = 1;
  }
}

try {
  const config = readConfig();
  await Promise.all([checkMysql(config.mysql), checkOllama(config.ollama)]);
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Could not read application configuration.');
  process.exitCode = 1;
}
