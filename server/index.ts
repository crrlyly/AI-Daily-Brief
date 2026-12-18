import { resolve } from 'node:path';
import { createApp } from './app.js';
import { readConfig } from './config/env.js';
import { importFeeds, startFeedChecks } from './jobs/startup-import.js';

try {
  const { appPort } = readConfig();
  await importFeeds();
  const frontendDirectory = resolve('dist/client');
  const server = createApp(frontendDirectory).listen(appPort, '127.0.0.1', () => {
    console.log(`AI Daily Brief API listening at http://127.0.0.1:${appPort}`);
    const stopFeedChecks = startFeedChecks();
    server.once('close', stopFeedChecks);
  });
  server.on('error', (error: NodeJS.ErrnoException) => {
    console.error(`Could not start the API on port ${appPort} (${error.code ?? 'unknown error'}).`);
    process.exitCode = 1;
  });
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Could not read application configuration.');
  process.exitCode = 1;
}
