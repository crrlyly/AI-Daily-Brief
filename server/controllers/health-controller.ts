import type { RequestHandler } from 'express';

/**
 * Answer the browser's health check. This checks Express itself.
 *
 * @param _request The browser's request. The reply is the same for every request.
 * @param response The Express object used to send HTTP 200 with `{ status: 'ok' }`.
 * @returns No value. The function sends the reply through `response`.
 */
export const getHealth: RequestHandler = (_request, response) => {
  response.set('Cache-Control', 'no-store').json({ status: 'ok' });
};
