import { json, Router } from 'express';
import { create, update } from '../controllers/source-controller.js';
import { requireLocalJsonRequest } from '../middleware/local-json-request.js';
import { handleSourceError } from '../middleware/source-error-handler.js';

export const sourceRoutes = Router();
const readJson = json({ limit: '8kb' });

sourceRoutes.post('/', requireLocalJsonRequest, readJson, create);
sourceRoutes.patch('/:id', requireLocalJsonRequest, readJson, update);
sourceRoutes.use(handleSourceError);
