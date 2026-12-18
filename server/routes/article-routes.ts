import { Router, json, type ErrorRequestHandler } from 'express';
import { importArticles } from '../controllers/article-controller.js';

export const articleRoutes = Router();
articleRoutes.post('/import', json({ limit: '8kb' }), importArticles);

/**
 * Explain an unreadable import request without exposing parser details.
 *
 * @param error The JSON parsing error.
 * @param _request The request that could not be read.
 * @param response Sends the input error.
 * @param next Passes the error onward if a reply has already started.
 * @returns No value.
 */
const handleImportBodyError: ErrorRequestHandler = (error, _request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }
  response.status(400).json({ error: 'Send a small JSON body with feedId mcp or deepmind.' });
};
articleRoutes.use(handleImportBodyError);
