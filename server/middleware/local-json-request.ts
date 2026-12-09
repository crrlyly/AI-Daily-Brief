import type { RequestHandler } from 'express';

/**
 * Allow source changes from the local app or a local command-line client.
 *
 * @param request The caller's server address, browser origin, and body format.
 * @param response Used to reject requests from another site or without JSON.
 * @param next Runs the next Express step if the request passes the checks.
 * @returns No value. It either sends an error or passes control to the route.
 */
export const requireLocalJsonRequest: RequestHandler = (request, response, next) => {
  const host = request.get('host')?.toLowerCase() ?? '';
  const origin = request.get('origin');
  // Check Host as well as Origin so another site cannot use its own name to reach the local app.
  if (!/^(127\.0\.0\.1|localhost)(?::\d{1,5})?$/.test(host) || (origin !== undefined && origin !== `http://${host}`)) {
    response.status(403).json({ error: 'Open the local AI Daily Brief app to change sources.' });
    return;
  }
  if (!request.is('application/json')) {
    response.status(415).json({ error: 'Send the source details as JSON.' });
    return;
  }
  next();
};
