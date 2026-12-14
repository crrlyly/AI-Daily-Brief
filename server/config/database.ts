import { createPool } from 'mysql2/promise';
import { readConfig } from './env.js';

const { mysql } = readConfig();

// Share one pool. Connections open only when a query needs one.
export const db = createPool(mysql);
