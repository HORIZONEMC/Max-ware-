import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

// Supabase publishable keys are designed to be exposed in browser clients.
const SUPABASE_URL = "https://thtbrlhbubcqsddqqubk.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_ZIiVWOH-glFNRCXxRnTaaQ_HJZEzJk5";

let browserClient: SupabaseClient | undefined;

export function getSupabaseBrowserClient(): SupabaseClient {
  if (browserClient) return browserClient;
  browserClient = createBrowserClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  return browserClient;
}
