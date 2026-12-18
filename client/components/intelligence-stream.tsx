import { useState } from 'react';
import type { SummaryStory } from '../services/summary-service';
import { SummaryCard } from './summary-card';

const cardsPerPage = 4;

/**
 * Display saved stories with at most four cards per page, using only browser state.
 *
 * @param props The stories supplied by the page.
 * @param props.stories All saved stories for the selected briefing.
 * @param props.emptyMessage The page's explanation when there are no stories to display.
 * @returns The heading, responsive cards, and previous/next controls when needed.
 */
export function IntelligenceStream({ stories, emptyMessage }: { stories: SummaryStory[]; emptyMessage?: string }) {
  const [page, setPage] = useState(1);
  const pageCount = Math.ceil(stories.length / cardsPerPage);
  const start = (page - 1) * cardsPerPage;
  const visibleStories = stories.slice(start, start + cardsPerPage);

  /**
   * Change the displayed page and bring its first cards into view.
   *
   * @param nextPage The page number selected by Previous or Next.
   * @returns Nothing. Updates local state and scrolls to this section.
   */
  function changePage(nextPage: number) {
    setPage(nextPage);
    document.getElementById('intelligence-stream')?.scrollIntoView({ block: 'start' });
  }

  return (
    <section id="intelligence-stream" aria-labelledby="intelligence-stream-title" className="mx-auto w-11/12 max-w-[1280px] scroll-mt-24 px-4 py-10 sm:px-8 sm:py-14 lg:px-12">
      <div className="flex items-center justify-between gap-4">
        <h2 id="intelligence-stream-title" className="text-sm font-semibold uppercase tracking-[0.12em] sm:text-base">Intelligence Stream</h2>
        <p className="shrink-0 text-[9px] uppercase tracking-[0.2em] text-muted">{stories.length} {stories.length === 1 ? 'story' : 'stories'}</p>
      </div>

      {stories.length === 0 && <p role="status" className="mt-6 border-t border-line py-12 text-center text-sm leading-7 text-muted">{emptyMessage || 'No saved stories for this date.'}</p>}
      <div className="mt-6 grid grid-cols-1 gap-x-12 gap-y-8 sm:gap-y-12 md:grid-cols-2">
        {visibleStories.map((story, index) => (
          <SummaryCard key={story.url} story={story} position={start + index + 1} />
        ))}
      </div>

      {pageCount > 1 && <nav aria-label="Summary pages" className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6 text-xs">
        <button type="button" disabled={page === 1} onClick={() => changePage(page - 1)} className="min-h-11 border border-line px-4 hover:text-accent disabled:cursor-not-allowed disabled:opacity-40">Previous</button>
        <p role="status" aria-live="polite">Page {page} of {pageCount}</p>
        <button type="button" disabled={page === pageCount} onClick={() => changePage(page + 1)} className="min-h-11 border border-line px-4 hover:text-accent disabled:cursor-not-allowed disabled:opacity-40">Next</button>
      </nav>}
    </section>
  );
}
