import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

// Use the confirmed Supabase project URL directly in the browser bundle.
// NEXT_PUBLIC_* values can be missing or malformed in a Cloudflare build.
const SUPABASE_URL = "https://thtbrlhbubcqsddqqubk.supabase.co";

let browserClient: SupabaseClient | undefined;

export function getSupabaseBrowserClient(): SupabaseClient {
  if (browserClient) return browserClient;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!anonKey) {
    throw new Error("Authentication service is not configured. Check NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  }
  browserClient = createBrowserClient(SUPABASE_URL, anonKey);
  return browserClient;
}
