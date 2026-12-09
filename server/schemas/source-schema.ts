import { z } from 'zod';

const name = z.string().trim().min(1).max(255);
const location = z.string().trim().min(1).max(2048);

const feedLocation = location.transform((value, context) => {
  const url = URL.canParse(value) ? new URL(value) : undefined;
  if (!url || !/^https:\/\//i.test(value) || url.protocol !== 'https:' || url.username || url.password) {
    context.addIssue({ code: 'custom', message: 'Use an HTTPS feed URL without sign-in details.' });
    return z.NEVER;
  }
  // The part after # is for the browser. It does not change which feed the server sends.
  url.hash = '';
  return url.href;
}).pipe(z.string().max(2048));

const githubLocation = location
  .regex(/^[a-z0-9][a-z0-9-]*\/(?!\.{1,2}$)[a-z0-9_.-]+$/i, 'Use a GitHub repository in owner/repo format.')
  .transform((value) => value.toLowerCase());

export const sourceLocationSchemas = { feed: feedLocation, github: githubLocation };

export const addSourceSchema = z.discriminatedUnion('sourceType', [
  z.strictObject({ name, sourceType: z.literal('feed'), location: feedLocation }),
  z.strictObject({ name, sourceType: z.literal('github'), location: githubLocation }),
]);

export const editSourceSchema = z.strictObject({
  name: name.optional(),
  location: location.optional(),
}).refine((value) => value.name !== undefined || value.location !== undefined, {
  message: 'Send a name, a location, or both.',
});

export const sourceIdSchema = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(
  z.number().int().max(4_294_967_295),
);

export type NewSource = z.infer<typeof addSourceSchema>;
export type SourceChanges = z.infer<typeof editSourceSchema>;
