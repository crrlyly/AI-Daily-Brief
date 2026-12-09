import type { Request, Response } from 'express';
import { addSourceSchema, editSourceSchema, sourceIdSchema } from '../schemas/source-schema.js';
import { addSource, editSource } from '../services/source-service.js';

/**
 * Check the submitted details and reply with the new source.
 *
 * @param request The JSON body with the source name, type, and location.
 * @param response Used to send HTTP 201 and the saved source.
 * @returns A promise that finishes with no value after sending the reply.
 * Invalid input and database failures go to the source error handler.
 */
export async function create(request: Request, response: Response) {
  const input = addSourceSchema.parse(request.body);
  const source = await addSource(input);
  response.status(201).json(source);
}

/**
 * Find the requested custom source, save its changes, and send the result.
 *
 * @param request The source ID in the URL and the changes in the JSON body.
 * @param response Used to send the updated source or a message if it cannot be edited.
 * @returns A promise that finishes with no value after sending the reply.
 * Invalid input and database failures go to the source error handler.
 */
export async function update(request: Request, response: Response) {
  const id = sourceIdSchema.parse(request.params.id);
  const changes = editSourceSchema.parse(request.body);
  const source = await editSource(id, changes);
  if (!source) {
    response.status(404).json({ error: 'No editable custom source found with that ID.' });
    return;
  }
  response.json(source);
}
