import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

// The project URL is public configuration, not a secret. The fallback keeps
// the browser auth client valid when Cloudflare only injects runtime variables
// and Next.js has not inlined NEXT_PUBLIC_SUPABASE_URL during the build.
const DEFAULT_SUPABASE_URL = "https://thtbrlhbubcqsddqqubk.supabase.co";

let browserClient: SupabaseClient | undefined;

export function getSupabaseBrowserClient(): SupabaseClient {
  if (browserClient) return browserClient;
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL).trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!anonKey) throw new Error("Authentication service is not configured. Check NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  browserClient = createBrowserClient(url, anonKey);
  return browserClient;
}
