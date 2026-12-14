export interface SummaryPreview {
  heading?: string;
  summary: string | null;
  message?: string;
  sources: {
    title: string;
    url: string;
    source: string;
    coverage: string;
    summary: string | null;
  }[];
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
