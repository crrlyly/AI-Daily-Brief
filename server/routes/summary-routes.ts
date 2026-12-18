import { Router, json, type RequestHandler, type ErrorRequestHandler } from 'express';
import { checkSummaryUpdates, getSavedSummary, previewToday } from '../controllers/summary-controller.js';
import { isLocalRequest } from '../middleware/local-json-request.js';

/**
 * Allow only local callers to generate a preview with the configured Ollama model.
 *
 * @param request The request going to the preview endpoint.
 * @param response Used to reject a request from another site.
 * @param next Runs the controller for a local request.
 */
const requireLocalPreview: RequestHandler = (request, response, next) => {
  if (!isLocalRequest(request)) {
    response.status(403).json({ error: 'Open the local AI Daily Brief app to preview a summary.' });
    return;
  }
  next();
};

export const summaryRoutes = Router();
summaryRoutes.post('/preview', requireLocalPreview, json({ limit: '8kb' }), previewToday);
summaryRoutes.get('/:date/updates', checkSummaryUpdates);
summaryRoutes.get('/:date', getSavedSummary);

/** Reply safely when Express cannot read the JSON body. */
const handlePreviewBodyError: ErrorRequestHandler = (error, _request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }
  response.status(400).json({ error: 'Send a small JSON body with an optional date in YYYY-MM-DD format.' });
};
summaryRoutes.use(handlePreviewBodyError);
