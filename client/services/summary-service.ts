export interface SummaryStory {
  title: string;
  url: string;
  source: string;
  coverage: string;
  summary: string | null;
  keyPoints?: string[];
  whyItMatters?: string | null;
}

export interface SummaryPreview {
  heading?: string;
  summary: string | null;
  message?: string;
  sources: SummaryStory[];
}

export interface SavedSummary {
  date: string;
  timeZone: string;
  content: SummaryPreview;
  createdAt: string;
  updatedAt: string;
  articleCount: number | null;
}

export interface SavedWeeklySummary {
  weekStart: string;
  throughDate: string;
  timeZone: string;
  content: {
    title?: string;
    summary: string;
    sources: { title: string; url: string; source: string }[];
  };
  createdAt: string;
  updatedAt: string;
}

/**
 * Read this week's saved overview without generating or changing anything.
 * @param signal Optional signal to cancel the read when the page closes.
 * @returns The saved overview and dates, or null if none is saved this week.
 * @throws If the request fails or times out.
 */
export async function getSavedWeeklySummary(signal?: AbortSignal): Promise<SavedWeeklySummary | null> {
  const timeout = AbortSignal.timeout(15_000);
  const response = await fetch('/api/summaries/weekly', {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Unable to load the weekly overview.');
  const saved = await response.json();
  return saved;
}

export interface SummaryUpdates {
  date: string;
  timeZone: string;
  articleCount: number | null;
  currentArticleCount: number;
  hasNewArticles: boolean | null;
  updatedAt: string;
}

/**
 * Read the saved and current article counts without fetching feeds or calling Ollama.
 * @param date The briefing date in YYYY-MM-DD format.
 * @param signal Optional signal to cancel a check when the page or displayed result changes.
 * @returns The update status, or null when no summary is saved for that day.
 * @throws If the update check fails or times out.
 */
export async function getSummaryUpdates(date: string, signal?: AbortSignal): Promise<SummaryUpdates | null> {
  const timeout = AbortSignal.timeout(15_000);
  const response = await fetch(`/api/summaries/${date}/updates`, {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Unable to check for new articles.');
  const updates = await response.json();
  return updates;
}

/**
 * Read a saved summary without asking Ollama to generate anything.
 *
 * @param date The selected day in YYYY-MM-DD format.
 * @param signal Optional signal to cancel a request when the selected day changes.
 * @returns The saved summary and save times, or null if that day has no saved result.
 * @throws If Express or MySQL cannot return the result.
 */
export async function getSavedSummary(date: string, signal?: AbortSignal): Promise<SavedSummary | null> {
  const timeout = AbortSignal.timeout(15_000);
  const response = await fetch(`/api/summaries/${date}`, {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Unable to load the saved summary. Check that Express and MySQL are running, then try again.');
  const saved = await response.json();
  return saved;
}

/**
 * Ask Express to generate a summary preview for a selected day.
 *
 * @param date An optional YYYY-MM-DD date. Leave empty to use today.
 * @param signal Optional signal to cancel the request when the page closes.
 * @returns The preview with its article links. Rejects if the request fails or times out.
 */
export async function generateSummaryPreview(date: string, signal?: AbortSignal): Promise<SummaryPreview> {
  const timeout = AbortSignal.timeout(150_000);
  const response = await fetch('/api/summaries/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(date ? { date } : {}),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok) throw new Error('Unable to generate the preview. Check that Express, MySQL, and Ollama are running, then try again.');
  const preview = await response.json();
  return preview;
}
