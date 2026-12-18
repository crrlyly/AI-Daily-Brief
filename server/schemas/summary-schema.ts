import { z } from 'zod';

export const previewSummarySchema = z.strictObject({
  date: z.iso.date().optional(),
});

export const savedSummaryDateSchema = z.iso.date();
