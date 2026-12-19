import type { SummaryStory } from '../services/summary-service';

/**
 * Display one saved story, its available key points, developer relevance, and original link.
 *
 * @param props The saved story and its position in the full daily list.
 * @param props.story The saved story, including optional key points and a why-it-matters sentence.
 * @param props.position The story number, starting at 1 and continuing across pages.
 * @returns One article. Missing key points and relevance sections are hidden; category remains a placeholder.
 */
export function SummaryCard({ story, position }: { story: SummaryStory; position: number }) {
  const keyPoints = story.keyPoints ?? [];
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

      {keyPoints.length > 0 && <div className="mt-5">
        <p className="text-[9px] uppercase tracking-wider text-muted">Key points</p>
        <ul className="mt-3 space-y-2 text-xs leading-6 text-muted">
          {keyPoints.map((point, index) => (
            <li key={index} className="flex gap-3"><span aria-hidden="true" className="shrink-0 text-accent">—</span><span className="min-w-0 break-words">{point}</span></li>
          ))}
        </ul>
      </div>}

      {story.whyItMatters && <div className="mt-5 break-words border-l border-accent/40 pl-3 text-xs leading-6 text-muted">
        <p className="text-[9px] uppercase tracking-wider">Why it matters</p>
        <p className="mt-2"><span aria-hidden="true" className="text-accent">↳ </span>{story.whyItMatters}</p>
      </div>}

      {story.url ? <a href={story.url} target="_blank" rel="noreferrer" className="mt-5 inline-block py-2 text-[9px] uppercase tracking-[0.2em] text-muted hover:text-accent">
        Read original <span aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span>
      </a> : <p className="mt-5 text-xs text-muted">Original link unavailable.</p>}
    </article>
  );
}
