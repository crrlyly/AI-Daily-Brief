import { readConfig } from '../config/env.js';
import { importFeedArticles } from '../services/article-import-service.js';

/**
 * Import MCP and DeepMind, logging each feed's result.
 *
 * @returns A promise that finishes after both feeds are attempted. A failed feed is logged
 * and does not stop the other feed or prevent the API from starting.
 */
export async function importFeeds() {
  if (!readConfig().mysql.user) {
    console.log('Feed import skipped. Configure MySQL in .env to collect articles.');
    return;
  }
  for (const feedId of ['mcp', 'deepmind']) {
    const counts = { saved: 0, skipped: 0 };
    try {
      await importFeedArticles(feedId, counts);
      console.log(`Feed import ${feedId}: saved ${counts.saved}, skipped ${counts.skipped}.`);
    } catch (error) {
      console.error(`Feed import ${feedId} failed.`, error);
    }
  }
}

/**
 * Check both feeds fifteen minutes after the previous check finishes.
 *
 * @returns A function that stops future checks when the Express server closes.
 */
export function startFeedChecks() {
  const intervalMs = 15 * 60_000;
  let stopped = false;
  let timer = setTimeout(checkFeeds, intervalMs);

  /**
   * Finish collecting both feeds before scheduling another check.
   *
   * @returns A promise that finishes after scheduling the next check, unless stopped.
   */
  async function checkFeeds() {
    await importFeeds();
    if (!stopped) timer = setTimeout(checkFeeds, intervalMs);
  }

  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
