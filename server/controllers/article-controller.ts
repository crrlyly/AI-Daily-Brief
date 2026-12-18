import type { Request, Response } from 'express';
import { z } from 'zod';
import { isLocalRequest } from '../middleware/local-json-request.js';
import { importFeedArticles } from '../services/article-import-service.js';

const importSchema = z.strictObject({ feedId: z.enum(['mcp', 'deepmind']) });

/**
 * Import articles from a predefined feed and report new and duplicate counts.
 *
 * @param request The local JSON request containing feedId, either mcp or deepmind.
 * @param response Sends counts or a safe error message.
 * @returns A promise that finishes after replying. Articles saved before a failure are retained.
 */
export async function importArticles(request: Request, response: Response) {
  if (!isLocalRequest(request)) {
    response.status(403).json({ error: 'Use the local app to import articles.' });
    return;
  }
  const parsed = importSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: 'Choose feedId mcp or deepmind.' });
    return;
  }

  const counts = { saved: 0, skipped: 0 };
  try {
    await importFeedArticles(parsed.data.feedId, counts);
    response.json(counts);
  } catch (error) {
    console.error(error);
    response.status(500).json({ error: 'Import failed. Retry to continue without duplicating saved articles.', ...counts });
  }
}
