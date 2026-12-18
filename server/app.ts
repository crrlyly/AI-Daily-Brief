import express from 'express';
import { healthRoutes } from './routes/health-routes.js';
import { sourceRoutes } from './routes/source-routes.js';
import { summaryRoutes } from './routes/summary-routes.js';
import { articleRoutes } from './routes/article-routes.js';

/**
 * Set up Express and its API routes. The caller decides when to start listening for requests.
 *
 * @param frontendDirectory Optional path to the built browser files. Express serves them if provided.
 * @returns The configured Express app, ready to start or pass to a test server.
 */
export function createApp(frontendDirectory?: string) {
  const app = express();
  app.disable('x-powered-by');

  app.use('/api', healthRoutes);
  app.use('/api/sources', sourceRoutes);
  app.use('/api/summaries', summaryRoutes);
  app.use('/api/articles', articleRoutes);
  // Reply with a JSON error for unknown API paths before checking for a browser file.
  app.use('/api', (_request, response) => {
    response.status(404).json({ error: 'Route not found' });
  });

  if (frontendDirectory) app.use(express.static(frontendDirectory));
  return app;
}
