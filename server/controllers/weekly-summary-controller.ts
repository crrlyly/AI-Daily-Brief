import type { Request, Response } from 'express';
import { readConfig } from '../config/env.js';
import { getWeeklySummary, saveWeeklySummary } from '../repositories/weekly-summary-repository.js';
import { weeklySummarySchema } from '../schemas/summary-schema.js';
import { getWeekArticles, summarizeWeekArticles } from '../services/summary-service.js';

/**
 * Find today's calendar date and this week's Monday in the newsletter time zone.
 * @param timeZone The configured newsletter time zone.
 * @returns Today's date and Monday as YYYY-MM-DD strings.
 */
function getCurrentWeek(timeZone: string) {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
  const monday = new Date(`${today}T12:00:00Z`);
  const daysSinceMonday = (monday.getUTCDay() + 6) % 7;
  monday.setUTCDate(monday.getUTCDate() - daysSinceMonday);
  return { today, weekStart: monday.toISOString().slice(0, 10) };
}

/**
 * Read this week's saved overview without calling Ollama or saving anything.
 * @param _request The GET request; no input is needed.
 * @param response Sends the saved overview, 404 if missing, or a safe error.
 * @returns A promise that finishes after sending the response.
 */
export async function getSavedWeeklySummary(_request: Request, response: Response) {
  try {
    const { newsletterTimeZone } = readConfig();
    const { weekStart } = getCurrentWeek(newsletterTimeZone);
    const saved = await getWeeklySummary(weekStart, newsletterTimeZone);
    if (!saved) {
      response.status(404).json({ error: 'No saved overview for this week.' });
      return;
    }
    response.json(saved);
  } catch (error) {
    console.error(error);
    response.status(500).json({ error: 'Unable to read the weekly overview.' });
  }
}

/**
 * Reuse today's overview or generate and save a replacement when needed.
 * @param request The POST request; refresh: true requests regeneration even after a save today.
 * @param response Sends the saved overview, an empty-week message, or a safe error.
 * @returns A promise that finishes after sending the response. Failures preserve existing saves.
 */
export async function generateWeeklySummary(request: Request, response: Response) {
  const parsed = weeklySummarySchema.safeParse(request.body ?? {});
  if (!parsed.success) {
    response.status(400).json({ error: 'Send an empty JSON object or refresh set to true or false.' });
    return;
  }
  try {
    const { newsletterTimeZone, ollama } = readConfig();
    const { today, weekStart } = getCurrentWeek(newsletterTimeZone);
    const saved = await getWeeklySummary(weekStart, newsletterTimeZone);
    if (saved?.throughDate === today && !parsed.data.refresh) {
      response.json(saved);
      return;
    }
    if (!ollama) {
      response.status(503).json({ error: 'Configure Ollama to generate the weekly overview.' });
      return;
    }
    const articles = await getWeekArticles(newsletterTimeZone, today);
    if (articles.length === 0) {
      response.json({ summary: null, sources: [], message: 'No saved articles were published this week.' });
      return;
    }
    const content = await summarizeWeekArticles(ollama, articles);
    if (content.summary === 'No article text was available to summarize this week.') {
      response.status(503).json({ error: 'No article text was available to summarize this week.' });
      return;
    }
    await saveWeeklySummary(weekStart, today, newsletterTimeZone, content);
    const updated = await getWeeklySummary(weekStart, newsletterTimeZone);
    response.json(updated);
  } catch (error) {
    console.error(error);
    response.status(500).json({ error: 'Unable to generate the weekly overview.' });
  }
}
