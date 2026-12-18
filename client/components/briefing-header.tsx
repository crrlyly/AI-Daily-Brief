/**
 * Display the sticky navigation bar and its rotating diamond logo.
 *
 * @param props The page action and loading state used by the navbar.
 * @param props.onToday Selects today, loading its saved summary or generating one if missing.
 * @param props.isBusy Disables Today while the page is loading or generating.
 * @returns The app logo, briefing label, and Today/Archive navigation.
 */
export function BriefingHeader({ onToday, isBusy }: { onToday: () => void; isBusy: boolean }) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-paper/85 backdrop-blur-xs">
      <nav aria-label="Main navigation" className="mx-auto flex h-16 max-w-350 items-center justify-between gap-4 px-4 sm:px-8 lg:px-12">
        <a href="#briefing-top" aria-label="AI-Daily-Brief — back to top" className="group flex min-h-11 shrink-0 items-center gap-3">
          <span aria-hidden="true" className="flex size-6 rotate-45 items-center justify-center border border-accent/60 transition-transform duration-500 ease-in-out motion-safe:group-hover:rotate-225 motion-safe:group-focus-visible:rotate-225 motion-reduce:transition-none">
            <span className="size-1.5 -rotate-45 bg-accent" />
          </span>
          <span className="whitespace-nowrap text-[9px] uppercase tracking-[0.18em] sm:text-[10px] sm:tracking-[0.3em]">AI-Daily-Brief</span>
        </a>

        <div className="flex items-center gap-4 text-[9px] uppercase tracking-[0.2em] text-muted sm:gap-7">
          <span className="hidden items-center gap-2 md:flex">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
            Daily Briefing
          </span>
          <button type="button" onClick={onToday} disabled={isBusy} className="min-h-11 cursor-pointer uppercase tracking-[0.2em] hover:text-accent disabled:cursor-wait disabled:opacity-60">
            Today
          </button>
          <a href="#archive" className="flex min-h-11 items-center hover:text-accent">Archive</a>
        </div>
      </nav>
    </header>
  );
}
