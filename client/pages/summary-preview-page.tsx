import { useEffect, useState } from 'react';
import { generateSummaryPreview, type SummaryPreview } from '../services/summary-service';

/**
 * Generate and display a preview through Express.
 *
 * @returns The date form, request status, and real article summaries and links.
 */
export function SummaryPreviewPage() {
  const [date, setDate] = useState(() => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });
  const [preview, setPreview] = useState<SummaryPreview | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void loadPreview('', controller.signal);
    return () => controller.abort();
  }, []);

  /**
   * Load the selected day's preview and show an error if it cannot be generated.
   *
   * @param selectedDate The requested date, or an empty string for today.
   * @param signal Optional signal used to cancel the initial page request.
   * @returns A promise that finishes after updating the page state.
   */
  async function loadPreview(selectedDate: string, signal?: AbortSignal) {
    setIsLoading(true);
    setError('');
    try {
      const result = await generateSummaryPreview(selectedDate, signal);
      if (signal?.aborted) return;
      setPreview(result);
    } catch (error) {
      if (signal?.aborted) return;
      console.error(error);
      setError('Unable to generate the preview. Check that Express, MySQL, and Ollama are running, then try again.');
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
      <header className="text-center">
        <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">AI Daily Brief</h1>
        <p className="mt-3 text-lg text-stone-600 sm:text-2xl">Your AI news preview</p>
      </header>

      <form
        className="mx-auto mt-10 max-w-xl sm:mt-14"
        onSubmit={(event) => {
          event.preventDefault();
          void loadPreview(date);
        }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label htmlFor="preview-date" className="font-semibold">Date</label>
          <input
            id="preview-date"
            type="date"
            value={date}
            disabled={isLoading}
            onChange={(event) => setDate(event.target.value)}
            className="min-w-0 rounded-lg border border-stone-300 bg-white px-4 py-3 text-base sm:flex-1"
          />
          <button
            type="submit"
            disabled={isLoading}
            className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            {isLoading ? 'Generating…' : 'Generate preview'}
          </button>
        </div>
        <p className="mt-2 text-sm text-stone-600">Leave the date empty to use today.</p>
        {isLoading && <p role="status" className="mt-3 text-stone-600">Generating your summary. This may take a couple of minutes.</p>}
        {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
      </form>

      {preview && <section aria-labelledby="preview-title" className="mt-10 sm:mt-14">
        <h2 id="preview-title" className="text-2xl font-bold tracking-tight sm:text-4xl">
          {preview.heading ?? 'Summary preview'}
        </h2>
        {preview.message && <p role="status" className="mt-3 text-stone-600">{preview.message}</p>}
        {!preview.message && !preview.sources.some((article) => article.summary) && (
          <p role="status" className="mt-3 text-stone-600">{preview.summary}</p>
        )}

        <div className="mt-6 space-y-5">
          {preview.sources.map((article) => (
            <article key={article.url} className="rounded-xl border border-stone-300 bg-white p-5 sm:p-6">
              <h3 className="text-2xl font-bold tracking-tight sm:text-3xl">{article.title}</h3>
              <span className="mt-3 inline-block rounded bg-stone-100 px-2 py-1 text-sm text-stone-700">
                {article.coverage}
              </span>
              <p className="mt-2 text-sm text-stone-500">{article.source}</p>
              {article.summary && <p className="mt-3 whitespace-pre-line text-base leading-relaxed sm:text-lg">{article.summary}</p>}
              <a
                href={article.url}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-block text-blue-700 underline underline-offset-4 hover:text-blue-900"
              >
                Read original article <span aria-hidden="true">↗</span>
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </article>
          ))}
        </div>
      </section>}
    </main>
  );
}
