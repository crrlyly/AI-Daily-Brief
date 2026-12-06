import { useEffect, useState } from 'react';
import { checkAppHealth } from '../services/health-service';

type ConnectionStatus = 'checking' | 'connected' | 'unavailable';

const messages = {
  checking: 'Checking app connection…',
  connected: 'Connected to the app server.',
  unavailable: 'Could not reach the app server. Check that it is running, then try again.',
};

/**
 * Show whether the browser can reach the app server and offer a retry if it cannot.
 * This screen takes no input from a parent component.
 *
 * @returns The page that React displays in the browser.
 */
export function ConnectionPage() {
  const [status, setStatus] = useState<ConnectionStatus>('checking');
  const [check, setCheck] = useState(0);

  // When the page closes or a new check starts, stop the old one from updating the screen.
  useEffect(() => {
    const controller = new AbortController();
    void checkAppHealth(controller.signal).then(
      () => {
        if (!controller.signal.aborted) setStatus('connected');
      },
      () => {
        if (!controller.signal.aborted) setStatus('unavailable');
      },
    );
    return () => controller.abort();
  }, [check]);

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-6 py-16 sm:px-10">
      <h1 className="font-serif text-4xl leading-tight tracking-tight text-stone-900 sm:text-6xl">
        AI Daily Brief
      </h1>
      <section aria-labelledby="connection-title" className="mt-8 border-t border-stone-300 pt-5">
        <h2 id="connection-title" className="text-sm font-semibold text-stone-900">App connection</h2>
        <p role="status" className="mt-2 text-base text-stone-700">{messages[status]}</p>
        {status === 'unavailable' && (
          <button
            type="button"
            className="mt-4 rounded-md bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
            onClick={() => {
              setStatus('checking');
              setCheck((previous) => previous + 1);
            }}
          >
            Try again
          </button>
        )}
      </section>
    </main>
  );
}
