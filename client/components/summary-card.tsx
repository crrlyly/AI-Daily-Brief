import type { SummaryStory } from '../services/summary-service';

/**
 * Display one saved story with its original link and labeled missing-content placeholders.
 *
 * @param props The saved story and its position in the full daily list.
 * @param props.story The title, summary, publisher, coverage label, and original URL.
 * @param props.position The story number, starting at 1 and continuing across pages.
 * @returns One article. Categories, key points, and relevance text remain Lorem ipsum placeholders.
 */
export function SummaryCard({ story, position }: { story: SummaryStory; position: number }) {
  return (
    <article className="min-w-0 border-t border-line pb-8 pt-6 sm:pt-8">
      <div className="flex items-start justify-between gap-4 text-[9px] uppercase tracking-[0.15em] text-muted">
        <div className="flex shrink-0 items-center gap-3">
          <span>{String(position).padStart(2, '0')}</span>
          <span aria-label="Category placeholder: Lorem ipsum" className="border border-line px-2 py-1">Lorem ipsum</span>
        </div>
        <span className="max-w-[45%] break-words text-right">{story.source || 'Lorem ipsum'}</span>
      </div>

      <h3 className="mt-5 break-words text-xl font-semibold leading-tight tracking-tight sm:text-2xl">{story.title || 'Lorem ipsum dolor sit amet'}</h3>
      <p className="mt-3 text-[9px] uppercase tracking-wider text-muted">{story.coverage}</p>
      {!story.summary && <p className="mt-3 text-[10px] uppercase tracking-wider text-muted">Summary placeholder</p>}
      <p className="mt-3 whitespace-pre-line break-words text-xs leading-6">
        {story.summary || 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.'}
      </p>

      <p className="mt-5 text-[9px] uppercase tracking-wider text-muted">Key points · placeholder</p>
      <ul className="mt-3 space-y-2 text-xs leading-6 text-muted">
        <li className="flex gap-3"><span aria-hidden="true" className="text-accent">—</span><span>Lorem ipsum dolor sit amet, consectetur adipiscing elit.</span></li>
        <li className="flex gap-3"><span aria-hidden="true" className="text-accent">—</span><span>Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.</span></li>
        <li className="flex gap-3"><span aria-hidden="true" className="text-accent">—</span><span>Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.</span></li>
      </ul>

      <div className="mt-5 border-l border-accent/40 pl-3 text-xs leading-6 text-muted">
        <p className="text-[9px] uppercase tracking-wider">Why it matters · placeholder</p>
        <p className="mt-2"><span aria-hidden="true" className="text-accent">↳ </span>Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt.</p>
      </div>

      {story.url ? <a href={story.url} target="_blank" rel="noreferrer" className="mt-5 inline-block py-2 text-[9px] uppercase tracking-[0.2em] text-muted hover:text-accent">
        Read original <span aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span>
      </a> : <p className="mt-5 text-xs text-muted">Original link unavailable.</p>}
    </article>
  );
}
