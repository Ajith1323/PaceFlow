import type { z } from 'zod';

/**
 * Rebuilds an object from untrusted stored data, field by field: valid fields are
 * kept, missing or invalid ones fall back to `defaults` (or are omitted when the
 * default is undefined). Makes app upgrades safe when the stored shape changes.
 */
export function sanitizeObject<S extends z.ZodObject>(
  schema: S,
  input: unknown,
  defaults: z.infer<S>,
): z.infer<S> {
  const raw = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  const result: Record<string, unknown> = {};
  for (const [key, fieldSchema] of Object.entries(schema.shape) as [string, z.ZodType][]) {
    const parsed = fieldSchema.safeParse(raw[key]);
    const value = parsed.success && parsed.data !== undefined ? parsed.data : (defaults as Record<string, unknown>)[key];
    if (value !== undefined) result[key] = value;
  }
  return result as z.infer<S>;
}
