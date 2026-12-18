import type { Request, Response } from 'express';
import { readConfig } from '../config/env.js';
import { getDailySummary, saveDailySummary } from '../repositories/daily-summary-repository.js';
import { previewSummarySchema, savedSummaryDateSchema } from '../schemas/summary-schema.js';
import { getTodayArticles, summarizeTodayArticles } from '../services/summary-service.js';

/**
 * Generate and save a daily preview, then return its summary and source links.
 *
 * @param request The POST request, optionally containing a date in YYYY-MM-DD format.
 * @param response The Express response used to send back the result.
 * @returns A promise that finishes after saving the result and sending a response.
 * Empty days return a message without saving. Failures leave any previous saved result untouched.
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

    const summaryDate = date ?? new Intl.DateTimeFormat('en-CA', {
      timeZone: newsletterTimeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date());
    const articles = await getTodayArticles(newsletterTimeZone, summaryDate);
    if (articles.length === 0) {
      response.json({ summary: null, sources: [], message: 'No saved articles were published for that day.' });
      return;
    }

    const preview = await summarizeTodayArticles(ollama, articles, date);
    await saveDailySummary(summaryDate, newsletterTimeZone, preview, articles.length);
    response.json(preview);
  } catch (error) {
    console.error(error);
    response.status(500).json({ error: 'Unable to preview the summary.' });
  }
}

/**
 * Read a saved daily summary from MySQL without calling Ollama.
 *
 * @param request The GET request with a YYYY-MM-DD date in the URL.
 * @param response Sends the saved result or a simple error message.
 * @returns A promise that finishes after sending 200, 400, 404, or 500.
 */
export async function getSavedSummary(request: Request, response: Response) {
  const parsed = savedSummaryDateSchema.safeParse(request.params.date);
  if (!parsed.success) {
    response.status(400).json({ error: 'Use a real calendar date in YYYY-MM-DD format.' });
    return;
  }

  try {
    const { newsletterTimeZone } = readConfig();
    const saved = await getDailySummary(parsed.data, newsletterTimeZone);
    if (!saved) {
      response.status(404).json({ error: 'No saved summary for that date.' });
      return;
    }
    response.json(saved);
  } catch (error) {
    console.error(error);
    response.status(500).json({ error: 'Unable to read the saved summary.' });
  }
}

/**
 * Check whether MySQL has more articles than the saved summary considered.
 *
 * @param request The GET request with a YYYY-MM-DD date in the URL.
 * @param response Sends the saved and current counts without fetching feeds or calling Ollama.
 * @returns A promise that finishes after sending the check result or a safe error.
 * Older summaries return null for hasNewArticles until regeneration records a count.
 */
export async function checkSummaryUpdates(request: Request, response: Response) {
  const parsed = savedSummaryDateSchema.safeParse(request.params.date);
  if (!parsed.success) {
    response.status(400).json({ error: 'Use a real calendar date in YYYY-MM-DD format.' });
    return;
  }

  try {
    const { newsletterTimeZone } = readConfig();
    const saved = await getDailySummary(parsed.data, newsletterTimeZone);
    if (!saved) {
      response.status(404).json({ error: 'No saved summary for that date.' });
      return;
    }
    const articles = await getTodayArticles(newsletterTimeZone, parsed.data);
    const currentArticleCount = articles.length;
    const hasNewArticles = saved.articleCount === null ? null : currentArticleCount > saved.articleCount;
    response.json({
      date: parsed.data,
      timeZone: newsletterTimeZone,
      articleCount: saved.articleCount,
      currentArticleCount,
      hasNewArticles,
      updatedAt: saved.updatedAt,
    });
  } catch (error) {
    console.error(error);
    response.status(500).json({ error: 'Unable to check for new articles.' });
  }
}
