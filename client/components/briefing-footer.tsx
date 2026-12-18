/**
 * Display the app description, navigation, and a reminder to read original sources.
 * @param props The page's Today action and loading state.
 * @param props.onToday Opens today's briefing using the existing page action.
 * @param props.isBusy Disables Today while a summary request is running.
 * @returns An off-white footer with stacked mobile sections and three desktop columns.
 */
export function BriefingFooter({ onToday, isBusy }: { onToday: () => void; isBusy: boolean }) {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto w-11/12 max-w-[1280px] px-4 py-10 sm:px-8 sm:py-12 lg:px-12">
        <div className="grid gap-9 md:grid-cols-[1.4fr_1fr_1fr] md:gap-10">
          <div>
            <a href="#briefing-top" aria-label="AI-Daily-Brief — back to top" className="inline-flex min-h-11 items-center gap-3">
              <span aria-hidden="true" className="flex size-5 rotate-45 items-center justify-center border border-accent/60">
                <span className="size-1 -rotate-45 bg-accent" />
              </span>
              <span className="text-[9px] uppercase tracking-[0.25em]">AI-Daily-Brief</span>
            </a>
            <p className="mt-3 max-w-sm text-xs leading-6 text-muted">
              A daily intelligence stream: AI updates from our selected sources, synthesized into summaries you can read in minutes.
            </p>
          </div>

          <nav aria-label="Footer navigation">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.3em] text-muted">Navigate</h2>
            <div className="mt-4 flex flex-col items-start text-[10px] uppercase tracking-[0.2em]">
              <button type="button" onClick={onToday} disabled={isBusy} className="min-h-11 cursor-pointer uppercase tracking-[0.2em] hover:text-accent disabled:cursor-wait disabled:opacity-60">Today's briefing</button>
              <a href="#archive" className="flex min-h-11 items-center hover:text-accent">Browse the archive</a>
            </div>
          </nav>

          <div>
            <h2 className="font-mono text-[9px] uppercase tracking-[0.3em] text-muted">Method</h2>
            <p className="mt-4 text-xs leading-6 text-muted">
              Summaries are synthesized by AI from publicly reported news. Every card links to the original reporting — always read the source.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-line pt-6 text-[8px] uppercase leading-5 tracking-[0.25em] text-muted sm:mt-12 sm:flex-row sm:justify-between sm:gap-8">
          <p>AI-Daily-Brief · Daily AI intelligence</p>
          <p>AI-generated · Check original sources</p>
        </div>
      </div>
    </footer>
  );
}
