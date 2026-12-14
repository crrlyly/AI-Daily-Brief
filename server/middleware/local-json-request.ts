import type { Request, RequestHandler } from 'express';

/**
 * Check whether a request uses the local app address and, for a browser, the same site.
 *
 * @param request The request with the Host and Origin headers to check.
 * @returns True if the request is allowed to use the local app.
 */
export function isLocalRequest(request: Request) {
  const host = request.get('host')?.toLowerCase() ?? '';
  const origin = request.get('origin');
  // Check Host as well as Origin so another site cannot use its own name to reach the local app.
  return /^(127\.0\.0\.1|localhost)(?::\d{1,5})?$/.test(host)
    && (origin === undefined || origin === `http://${host}`);
}

/**
 * Allow source changes from the local app or a local command-line client.
 *
 * @param request The caller's server address, browser origin, and body format.
 * @param response Used to reject requests from another site or without JSON.
 * @param next Runs the next Express step if the request passes the checks.
 * @returns No value. It either sends an error or passes control to the route.
 */
export const requireLocalJsonRequest: RequestHandler = (request, response, next) => {
  if (!isLocalRequest(request)) {
    response.status(403).json({ error: 'Open the local AI Daily Brief app to change sources.' });
    return;
  }
  if (!request.is('application/json')) {
    response.status(415).json({ error: 'Send the source details as JSON.' });
    return;
  }
  next();
};
