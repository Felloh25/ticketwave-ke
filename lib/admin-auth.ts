import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

/** The signed-in admin's email, or null when the visitor isn't an admin. */
export async function adminEmail(): Promise<string | null> {
  const user = await currentUser();
  return user?.app_metadata?.role === "admin" ? user.email || null : null;
}

/** True when the visitor making this request is logged in with the admin role. */
export async function isAdminRequest(): Promise<boolean> {
  const user = await currentUser();
  return user?.app_metadata?.role === "admin";
}

async function currentUser() {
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
  return user;
}
