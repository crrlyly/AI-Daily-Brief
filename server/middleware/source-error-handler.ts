import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

/**
 * Turn a source error into a short HTTP reply without exposing database details.
 *
 * @param error The error from JSON parsing, input checks, or the database.
 * @param _request The original request. Its contents are left out of the reply.
 * @param response Used to send the safe error message.
 * @param next Hands an error back to Express if a reply has already started.
 * @returns No value. The function sends a reply or passes the error to Express.
 */
export const handleSourceError: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }
  if (error instanceof ZodError) {
    response.status(400).json({
      error: 'Check the source ID and fields. Use a name and an HTTPS feed URL or GitHub owner/repo.',
    });
    return;
  }
  if (error instanceof Error && 'type' in error) {
    if (error.type === 'entity.too.large') {
      response.status(413).json({ error: 'The source request is too large.' });
      return;
    }
    if (error.type === 'entity.parse.failed') {
      response.status(400).json({ error: 'The source request contains invalid JSON.' });
      return;
    }
    if (error.type === 'charset.unsupported' || error.type === 'encoding.unsupported') {
      response.status(415).json({ error: 'Use a supported JSON encoding for source requests.' });
      return;
    }
  }
  if (error instanceof Error && 'code' in error && error.code === 'ER_DUP_ENTRY') {
    response.status(409).json({ error: 'This source location is already saved.' });
    return;
  }
  response.status(503).json({ error: 'The source database is unavailable.' });
};
