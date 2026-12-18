import { useEffect, useState } from "react";

/** Get today's local calendar date. @returns The PC's date in YYYY-MM-DD format. */
export function getTodayDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Move a calendar date by a number of days without changing it for a time zone.
 * @param date The starting date in YYYY-MM-DD format.
 * @param days How many days to move, negative for earlier dates.
 * @returns The resulting date in YYYY-MM-DD format.
 */
export function shiftDate(date: string, days: number) {
  const shifted = new Date(`${date}T12:00:00Z`);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

/**
 * Build the rolling strip of today and its thirteen previous days.
 * @param today The last date to include, in YYYY-MM-DD format.
 * @returns Fourteen dates, oldest first.
 */
export function getDateStrip(today: string) {
  return Array.from({ length: 14 }, (_, index) => shiftDate(today, index - 13));
}

/**
 * Display the date picker, day arrows, and horizontally scrollable date strip.
 * @param props The page's selected date, selection action, and busy state.
 * @param props.date The selected briefing date.
 * @param props.onDateChange Loads or generates the selected day in the page.
 * @param props.onTileSelect Loads the clicked day, generating only when missing or today has updates.
 * @param props.isBusy Disables date changes while a request is running.
 * @param props.newArticlesDate The day with newly saved articles, or undefined when no warning is needed.
 * @returns Responsive date controls. The strip refreshes every minute and on returning to the tab.
 */
export function DateNavigation({
  date,
  onDateChange,
  onTileSelect,
  isBusy,
  newArticlesDate,
}: {
  date: string;
  onDateChange: (date: string) => void;
  onTileSelect: (date: string) => void;
  isBusy: boolean;
  newArticlesDate?: string;
}) {
  const [today, setToday] = useState(getTodayDate);
  const dates = getDateStrip(today);
  const yesterday = shiftDate(today, -1);

  useEffect(() => {
    /** Refresh the strip's local date. @returns Nothing; no summaries are fetched or generated. */
    function refreshToday() {
      setToday(getTodayDate());
    }
    const timer = window.setInterval(refreshToday, 60_000);
    window.addEventListener("focus", refreshToday);
    document.addEventListener("visibilitychange", refreshToday);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshToday);
      document.removeEventListener("visibilitychange", refreshToday);
    };
  }, []);

  return (
    <section
      id="archive"
      aria-labelledby="archive-title"
      className="mx-auto w-11/12 max-w-[1280px] scroll-mt-24 px-4 py-10 sm:px-8 sm:py-14 lg:px-12"
    >
      <div className="border-t border-line pt-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[9px] uppercase tracking-[0.3em] text-muted">
              Archive axis
            </p>
            <h2
              id="archive-title"
              className="mt-3 text-xl font-semibold tracking-tight"
            >
              Scrub through the record
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous day"
              disabled={isBusy}
              onClick={() => onDateChange(shiftDate(date, -1))}
              className="size-11 shrink-0 border border-line bg-surface text-xl text-muted hover:text-accent disabled:cursor-wait disabled:opacity-40"
            >
              ‹
            </button>
            <label htmlFor="briefing-date" className="sr-only">
              Briefing date
            </label>
            <input
              id="briefing-date"
              type="date"
              value={date}
              max={today}
              required
              disabled={isBusy}
              onChange={(event) => {
                if (event.target.validity.valid)
                  onDateChange(event.target.value);
              }}
              className="h-11 w-36 min-w-0 border border-line bg-surface px-2 text-[10px] tracking-wider"
            />
            <button
              type="button"
              aria-label="Next day"
              disabled={isBusy || date >= today}
              onClick={() => onDateChange(shiftDate(date, 1))}
              className="size-11 shrink-0 border border-line bg-surface text-xl text-muted hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
            >
              ›
            </button>
          </div>
        </div>

        <div
          aria-label="Last fourteen days"
          className="mt-6 flex gap-1.5 overflow-x-auto pb-2 pt-2"
        >
          {dates.map((day) => {
            const weekday = new Date(`${day}T12:00:00Z`).toLocaleDateString(
              "en-US",
              { weekday: "short", timeZone: "UTC" },
            );
            const selected = day === date;
            const showUpdateDot = day === today && day === newArticlesDate;
            const updateMessage =
              "New articles available. Click this day to regenerate.";
            return (
              <button
                key={day}
                type="button"
                aria-label={`Select ${day}${showUpdateDot ? `. ${updateMessage}` : ""}`}
                title={showUpdateDot ? updateMessage : undefined}
                aria-pressed={selected}
                disabled={isBusy}
                onClick={() => onTileSelect(day)}
                className={`relative flex h-17 w-16 shrink-0 flex-col items-start justify-center border px-2 text-left disabled:cursor-wait disabled:opacity-60 ${selected ? "border-accent bg-accent text-white" : "border-line bg-surface text-muted hover:border-accent"}`}
              >
                {showUpdateDot && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-1.5 top-1.5 size-2 rounded-full bg-accent shadow-[0_0_8px_2px_#324fff80] ring-2 ring-paper"
                  />
                )}
                <span className="text-[8px] uppercase tracking-wider">
                  {weekday}
                </span>
                <span className="mt-0.5 font-sans text-base">
                  {day.slice(8, 10)}
                </span>
                <span className="mt-0.5 text-[7px] uppercase tracking-wider">
                  {day === today
                    ? "Today"
                    : day === yesterday
                      ? "Yesterday"
                      : weekday}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
