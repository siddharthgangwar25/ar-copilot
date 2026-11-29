import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
type Completion =
  Database["public"]["Functions"]["finish_communication_analysis"]["Args"];

// Only expose the completion operation. Tenant reads and human decisions use
// the signed-in member's RLS session.
export function analysisWriter() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key?.startsWith("sb_secret_")) return null;
  const writer = createClient<Database>(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  return (result: Completion) =>
    writer.rpc("finish_communication_analysis", result);
}
