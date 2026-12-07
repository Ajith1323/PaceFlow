import { z } from 'zod';

/**
 * Runtime configuration from EXPO_PUBLIC_* env vars (see .env.example).
 * Everything is optional: missing Supabase config simply means local-only mode.
 * Expo inlines `process.env.EXPO_PUBLIC_*` at build time, so each one must be
 * referenced by its full literal name.
 */
const envSchema = z.object({
  supabaseUrl: z.url().optional(),
  supabaseAnonKey: z.string().min(1).optional(),
});

const emptyToUndefined = (v: string | undefined) => (v && v.trim() ? v.trim() : undefined);

const parsed = envSchema.safeParse({
  supabaseUrl: emptyToUndefined(process.env.EXPO_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: emptyToUndefined(process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY),
});

if (!parsed.success && __DEV__) {
  console.warn('[PaceFlow] Ignoring invalid Supabase config; running local-only.', parsed.error.issues);
}

export const env = parsed.success ? parsed.data : {};

/** True only when both Supabase values are present and valid. */
export const isCloudSyncConfigured = Boolean(env.supabaseUrl && env.supabaseAnonKey);
