import { createHash } from 'node:crypto';
import { db } from '../config/database.js';
import { findSourceForEdit, insertSource, updateSource } from '../repositories/source-repository.js';
import { sourceLocationSchemas, type NewSource, type SourceChanges } from '../schemas/source-schema.js';

/**
 * Make a short, repeatable key so MySQL can detect duplicate sources.
 *
 * @param sourceType The type of custom source.
 * @param location The location after checking and standardizing it.
 * @returns The 32-byte key stored with the source.
 */
function makeSourceKey(sourceType: NewSource['sourceType'], location: string) {
  return createHash('sha256').update(`${sourceType}:${location}`).digest();
}

/**
 * Add a custom source and return the values the API can show.
 *
 * @param source The name, type, and location after validation.
 * @returns A promise that gives the saved source and its new ID. It starts disabled.
 */
export async function addSource(source: NewSource) {
  const key = makeSourceKey(source.sourceType, source.location);
  const id = await insertSource({ ...source, key });
  return { id, ...source, isEnabled: false };
}

/**
 * Edit a custom source. Only a different location requires a fresh source check.
 *
 * @param id The source to edit.
 * @param changes The new name, location, or both.
 * @returns A promise that gives the updated source, or undefined if no editable source exists.
 * It rejects if the new location is invalid or the update fails.
 */
export async function editSource(id: number, changes: SourceChanges) {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const existing = await findSourceForEdit(connection, id);
    if (!existing) {
      await connection.commit();
      return undefined;
    }

    const { sourceType } = existing;
    const name = changes.name ?? existing.name;
    const location = changes.location === undefined
      ? existing.location
      : sourceLocationSchemas[sourceType].parse(changes.location);
    const locationChanged = location !== existing.location;

    await updateSource(connection, { id, name, location, key: makeSourceKey(sourceType, location), locationChanged });
    await connection.commit();
    return { id, name, sourceType, location, isEnabled: !locationChanged && existing.isEnabled === 1 };
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error(rollbackError);
      connection.destroy();
    }
    throw error;
  } finally {
    connection.release();
  }
}
