import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

/** True when the visitor making this request is logged in with the admin role. */
export async function isAdminRequest(): Promise<boolean> {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll() {
          // Read-only here; the proxy refreshes sessions.
        },
      },
    }
  );
  const { data: { user } } = await supabase.auth.getUser();
  return user?.app_metadata?.role === "admin";
}
