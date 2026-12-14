import assert from 'node:assert/strict';
import { readConfig } from '../../server/config/env.js';

// Run before tests import the shared pool so it selects the separate database.
export const appDatabaseName = readConfig().mysql.database;
const testDatabaseName = process.env.MYSQL_TEST_DATABASE;
if (testDatabaseName) {
  assert.notEqual(testDatabaseName.toLowerCase(), appDatabaseName.toLowerCase(),
    'MYSQL_TEST_DATABASE must be different from the app database.');
  process.env.MYSQL_DATABASE = testDatabaseName;
}
