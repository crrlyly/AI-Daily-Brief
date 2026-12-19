import { useEffect, useState } from "react";
import { BriefingHeader } from "../components/briefing-header";
import { BriefingFooter } from "../components/briefing-footer";
import { BriefingHero } from "../components/briefing-hero";
import { IntelligenceStream } from "../components/intelligence-stream";
import { DateNavigation, getTodayDate } from "../components/date-navigation";
import {
  generateSummaryPreview,
  getSavedSummary,
  getSavedWeeklySummary,
  getSummaryUpdates,
  type SavedSummary,
  type SavedWeeklySummary,
} from "../services/summary-service";

/**
 * Read daily summaries and generate missing results when the user selects a day.
 *
 * @returns Date navigation, request status, and saved summary cards.
 */
export function SummaryPreviewPage() {
  const [date, setDate] = useState(getTodayDate);
  const [savedSummary, setSavedSummary] = useState<SavedSummary | null>(null);
  const [weeklySummary, setWeeklySummary] = useState<SavedWeeklySummary | null>(null);
  const [isWeeklyLoading, setIsWeeklyLoading] = useState(true);
  const [weeklyError, setWeeklyError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [newArticlesDate, setNewArticlesDate] = useState<string>();
  const preview = savedSummary?.content;
  const isBusy = isLoading || isGenerating;

  useEffect(() => {
    const controller = new AbortController();
    void loadWeeklySummary(controller.signal);
    return () => controller.abort();
  }, []);

  /**
   * Load the saved weekly overview independently of the selected daily briefing.
   * @param signal Cancels this page's read when it closes.
   * @returns A promise that updates the overview or its error message; never generates a summary.
   */
  async function loadWeeklySummary(signal: AbortSignal) {
    try {
      const saved = await getSavedWeeklySummary(signal);
      if (signal.aborted) return;
      setWeeklySummary(saved);
    } catch (error) {
      if (signal.aborted) return;
      console.error(error);
      setWeeklyError("Unable to load the weekly overview. Try reloading the page.");
    } finally {
      if (!signal.aborted) setIsWeeklyLoading(false);
    }
  }

  useEffect(() => {
    if (!date) return;
    const controller = new AbortController();
    void loadSavedSummary(date, false, controller.signal);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let checking = false;

    /** Check today's counts. @returns A promise that updates the dot; failed checks keep its previous state. */
    async function checkForNewArticles() {
      if (checking || controller.signal.aborted) return;
      checking = true;
      try {
        const today = getTodayDate();
        const updates = await getSummaryUpdates(today, controller.signal);
        if (controller.signal.aborted) return;
        if (!updates) {
          setNewArticlesDate(undefined);
          return;
        }
        // The stored result or the older version on screen can independently need refreshing.
        const articleCount =
          savedSummary?.date === today
            ? savedSummary.articleCount
            : updates.articleCount;
        const displayedVersionIsOld =
          articleCount !== null && updates.currentArticleCount > articleCount;
        const hasNewArticles =
          updates.hasNewArticles === true || displayedVersionIsOld;
        setNewArticlesDate(hasNewArticles ? today : undefined);
      } catch (error) {
        if (!controller.signal.aborted) console.error(error);
      } finally {
        checking = false;
      }
    }

    void checkForNewArticles();
    const timer = window.setInterval(checkForNewArticles, 1_000);
    window.addEventListener("focus", checkForNewArticles);
    document.addEventListener("visibilitychange", checkForNewArticles);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", checkForNewArticles);
      document.removeEventListener("visibilitychange", checkForNewArticles);
    };
  }, [savedSummary]);

  /**
   * Read a day's saved result, optionally generating when no saved result exists.
   *
   * @param selectedDate The requested date in YYYY-MM-DD format.
   * @param generateIfMissing True for an explicit day selection; false for opening or retrying a read.
   * @param signal Optional signal used to cancel the initial page read.
   * @returns A promise that finishes after updating the page state.
   */
  async function loadSavedSummary(
    selectedDate: string,
    generateIfMissing = false,
    signal?: AbortSignal,
  ) {
    setIsLoading(true);
    setError("");
    setMessage("");
    try {
      const saved = await getSavedSummary(selectedDate, signal);
      if (signal?.aborted) return;
      if (!saved && generateIfMissing) {
        await generateSummary(selectedDate);
        return;
      }
      setSavedSummary(saved);
      if (!saved)
        setMessage(
          "No saved summary for this date. Click a day tile to create one.",
        );
    } catch (error) {
      if (signal?.aborted) return;
      console.error(error);
      setError(
        "Unable to load the saved summary. Check that Express and MySQL are running, then try again.",
      );
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  }

  /**
   * Generate and save a day's summary, then read back its save times.
   *
   * @param selectedDate The date to generate in YYYY-MM-DD format.
   * @returns A promise that finishes after updating the page or displaying an error.
   * A failure keeps the previously displayed saved summary.
   */
  async function generateSummary(selectedDate: string) {
    setIsGenerating(true);
    setError("");
    setMessage("");
    try {
      const result = await generateSummaryPreview(selectedDate);
      if (result.message) {
        setSavedSummary(null);
        setMessage(
          "No articles are saved for this day, so there are no summaries to display.",
        );
        return;
      }
      const saved = await getSavedSummary(selectedDate);
      setSavedSummary(saved);
    } catch (error) {
      console.error(error);
      setError(
        "Unable to generate or reload the summary. Check that Express, MySQL, and Ollama are running, then try again.",
      );
    } finally {
      setIsGenerating(false);
    }
  }

  /**
   * Select today and return to the top, generating only if its saved result is missing.
   *
   * @returns Nothing. Updates the selected date or reloads it if today is already selected.
   */
  function showToday() {
    selectDate(getTodayDate());
    window.scrollTo({ top: 0 });
  }

  /**
   * Handle an explicit day selection with a saved read followed by generation when needed.
   * @param selectedDate The calendar day selected by a control.
   * @returns Nothing. Starts loading the day and resets the stream's pagination through its key.
   */
  function selectDate(selectedDate: string) {
    if (isBusy || !selectedDate || selectedDate > getTodayDate()) return;
    setDate(selectedDate);
    void loadSavedSummary(selectedDate, true);
  }

  /**
   * Load a day tile's saved summary, generating only if missing or today has updates.
   * @param selectedDate The clicked tile's YYYY-MM-DD date.
   * @returns Nothing. Selects the day and starts its saved read or required generation.
   */
  function selectDateTile(selectedDate: string) {
    if (isBusy || !selectedDate || selectedDate > getTodayDate()) return;
    setDate(selectedDate);
    if (selectedDate === getTodayDate() && newArticlesDate === selectedDate) {
      void generateSummary(selectedDate);
      return;
    }
    void loadSavedSummary(selectedDate, true);
  }

  return (
    <div id="briefing-top">
      <BriefingHeader onToday={showToday} isBusy={isBusy} />
      <main>
        <BriefingHero date={date} savedSummary={savedSummary} weeklySummary={weeklySummary} isWeeklyLoading={isWeeklyLoading} weeklyError={weeklyError} />
        {/* A different date or saved version starts the stream on page 1. */}
        <IntelligenceStream
          key={`${date}-${savedSummary?.updatedAt ?? ""}`}
          stories={preview?.sources ?? []}
          emptyMessage={message || preview?.message || preview?.summary || undefined}
        />
        <DateNavigation
          date={date}
          onDateChange={selectDate}
          onTileSelect={selectDateTile}
          isBusy={isBusy}
          newArticlesDate={newArticlesDate}
        />
        {(isLoading || error) && (
          <div className="mx-auto max-w-xl px-4 pb-6 sm:px-8">
          {isLoading && (
            <p role="status" className="mt-3 text-muted">
              Loading saved summary…
            </p>
          )}
          {error && (
            <div className="mt-3">
              <p role="alert" className="text-red-700">
                {error}
              </p>
              <button
                type="button"
                disabled={isBusy || !date}
                onClick={() => void loadSavedSummary(date)}
                className="mt-2 min-h-11 text-accent underline underline-offset-4 hover:text-accent-hover"
              >
                Retry loading saved summary
              </button>
            </div>
          )}
          </div>
        )}
      </main>
      <BriefingFooter onToday={showToday} isBusy={isBusy} />
    </div>
  );
}
