/**
 * Ask the app server if it can answer the browser.
 *
 * @param signal Lets the caller cancel the check, for example when the page closes.
 * @returns A promise that finishes with no value when Express replies with `{ status: 'ok' }`.
 * It rejects if the request fails, is canceled, takes over five seconds, or gets an unexpected reply.
 */
export async function checkAppHealth(signal: AbortSignal) {
  const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(5000)]);
  const response = await fetch('/api/health', { signal: requestSignal });
  if (!response.ok || (await response.json()).status !== 'ok') {
    throw new Error('Unexpected health response');
  }
}
