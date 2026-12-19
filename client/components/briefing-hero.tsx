import type { SavedSummary, SavedWeeklySummary } from '../services/summary-service';
import briefingRobot from '../assets/briefing-robot.png';

/**
 * Display the daily briefing date and the saved weekly title and overview in the opening section.
 *
 * @param props The selected date and saved result supplied by the page.
 * @param props.date The selected calendar date, used when nothing is saved yet.
 * @param props.savedSummary The saved result, or null while unavailable.
 * @param props.weeklySummary The saved current-week overview and date range, or null if missing.
 * @param props.isWeeklyLoading Whether the page is still reading the weekly overview.
 * @param props.weeklyError A message when the weekly read fails, or an empty string.
 * @returns A responsive date panel, weekly title/paragraph, and desktop robot image.
 */
export function BriefingHero({ date, savedSummary, weeklySummary, isWeeklyLoading, weeklyError }: {
  date: string;
  savedSummary: SavedSummary | null;
  weeklySummary: SavedWeeklySummary | null;
  isWeeklyLoading: boolean;
  weeklyError: string;
}) {
  const briefingDate = savedSummary?.date || date;
  // This is a calendar date, so UTC formatting keeps its day from shifting with the PC's time zone.
  const calendarDate = briefingDate ? new Date(`${briefingDate}T12:00:00Z`) : null;
  const day = briefingDate.slice(8, 10) || '--';
  const month = calendarDate?.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }) ?? '---';
  const year = briefingDate.slice(0, 4) || '----';
  const weekday = calendarDate?.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: savedSummary?.timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
  const storyCount = savedSummary?.content.sources.length ?? 0;
  const title = weeklySummary?.content.title || 'This week in AI';
  let summary = weeklySummary?.content.summary || 'No weekly overview has been saved yet.';
  if (isWeeklyLoading) summary = 'Loading saved weekly overview…';
  if (weeklyError) summary = weeklyError;
  const weekDateFormat = new Intl.DateTimeFormat('en-US', {
    month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  });
  const weekStart = weeklySummary ? weekDateFormat.format(new Date(`${weeklySummary.weekStart}T12:00:00Z`)) : '';
  const throughDate = weeklySummary ? weekDateFormat.format(new Date(`${weeklySummary.throughDate}T12:00:00Z`)) : '';

  return (
    <section aria-labelledby="lead-signal-title" className="bg-briefing-grid mx-auto w-11/12 max-w-7xl border-x border-b border-line/50 px-4 py-10 sm:px-8 sm:py-14 lg:px-12 lg:py-16">
      <div className="grid gap-10 md:grid-cols-[180px_minmax(0,1fr)] md:gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,5fr)_minmax(0,2.75fr)] lg:gap-12">
        <div className="min-w-0 md:border-r md:border-line md:pr-8">
          <p className="text-[9px] uppercase tracking-[0.3em] text-muted">Briefing date</p>
          <div className="mt-4 flex items-start gap-3">
            <span className="font-sans text-8xl font-semibold leading-none tracking-[-0.08em] sm:text-[112px]">{day}</span>
            <span className="pt-4 text-[10px] uppercase leading-5 tracking-[0.2em] text-muted">
              {month}<br />{year}
            </span>
          </div>
          <p className="mt-6 flex items-center gap-2 text-[9px] uppercase tracking-[0.3em]">
            <span aria-hidden="true" className="size-1.5 bg-accent" />
            {briefingDate ? briefingDate === today ? 'Today' : 'Archive' : 'Select a date'}
          </p>
          <p className="mt-2 text-[10px] leading-6 text-muted">
            {weekday ? `${weekday} · ` : ''}{storyCount} {storyCount === 1 ? 'story' : 'stories'}
          </p>
        </div>

        <div className="min-w-0">
          <p className="text-[9px] uppercase tracking-[0.3em] text-accent">This week</p>
          <h1 id="lead-signal-title" className="mt-5 max-w-[18ch] wrap-break-word text-[32px] font-semibold leading-[1.05] tracking-tighter sm:text-[40px] lg:text-[50px]">
            {title}
          </h1>
          <p role={weeklyError ? 'alert' : 'status'} className="mt-6 whitespace-pre-line wrap-break-word text-xs leading-6 text-ink">{summary}</p>
          {weeklySummary && <p className="mt-7 text-[9px] uppercase leading-5 tracking-[0.2em] text-muted">
            <time dateTime={weeklySummary.weekStart}>{weekStart}</time>
            {' – '}<time dateTime={weeklySummary.throughDate}>{throughDate}</time>
          </p>}
        </div>

        <img src={briefingRobot} alt="A blue-lit humanoid robot looking at computer code" width={400} height={586} className="hidden aspect-2/3 w-full min-w-0 border border-line object-cover lg:block lg:min-h-105" />
      </div>
    </section>
  );
}
