import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Paths that require the visitor to be logged in. /admin additionally
// requires the "admin" role in the user's app_metadata (checked below).
const PROTECTED_PATHS = ["/admin", "/my-tickets"];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const isProtected = PROTECTED_PATHS.some((path) =>
    request.nextUrl.pathname.startsWith(path)
  );

  // Ticket pages (/t/<code>) are public, but we still refresh the login
  // session there so an admin who scans a ticket gets the "Check in" button.
  const isTicketPage = request.nextUrl.pathname.startsWith("/t/");

  if (!isProtected && !isTicketPage) {
    return response;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (isTicketPage) {
    return response;
  }

  if (!user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirectedFrom", request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  // /admin specifically also requires the admin role, not just any login.
  if (
    request.nextUrl.pathname.startsWith("/admin") &&
    user.app_metadata?.role !== "admin"
  ) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/my-tickets/:path*", "/t/:path*"],
};
