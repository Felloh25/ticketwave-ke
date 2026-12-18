import { createClient } from "@supabase/supabase-js";

/** Server-side read-only client (public key) for page titles, previews,
 *  sitemaps and city pages. Only sees what anyone could see. */
export function getSupabasePublic() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } }
  );
}
