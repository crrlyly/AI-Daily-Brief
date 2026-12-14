import type { Request, Response } from 'express';
import { readConfig } from '../config/env.js';
import { previewSummarySchema } from '../schemas/summary-schema.js';
import { getTodayArticles, summarizeTodayArticles } from '../services/summary-service.js';

/**
 * Return a Today summary preview and its source links, or explain why no preview is available.
 *
 * @param request The POST request, optionally containing a date in YYYY-MM-DD format.
 * @param response The Express response used to send back the result.
 * @returns A promise that finishes after sending a response.
 */
export async function previewToday(request: Request, response: Response) {
  const parsed = previewSummarySchema.safeParse(request.body ?? {});
  if (!parsed.success) {
    response.status(400).json({ error: 'Use a real calendar date in YYYY-MM-DD format.' });
    return;
  }
  const { date } = parsed.data;
  try {
    const { newsletterTimeZone, ollama } = readConfig();
    if (!ollama) {
      response.status(503).json({ error: 'Configure Ollama to preview today’s summary.' });
      return;
    }

    const articles = await getTodayArticles(newsletterTimeZone, date);
    if (articles.length === 0) {
      response.json({ summary: null, sources: [], message: 'No saved articles were published for that day.' });
      return;
    }

    const preview = await summarizeTodayArticles(ollama, articles, date);
    response.json(preview);
  } catch (error) {
    console.error(error);
    response.status(500).json({ error: 'Unable to preview the summary.' });
  }
}
