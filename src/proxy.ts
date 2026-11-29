import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

/** Routes reachable without a session. */
// /api routes authenticate themselves and answer with JSON errors.
const PUBLIC = ["/login", "/register", "/forgot-password", "/auth", "/terms", "/api"];

/**
 * Refreshes the Supabase session cookie and redirects signed-out visitors
 * to /login. This is an optimistic check only – data access is enforced
 * by Row Level Security in the database.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookies) => {
          cookies.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const signedIn = !!data?.claims?.sub;
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC.some((p) => path === p || path.startsWith(`${p}/`));

  // Client-side navigations (RSC payloads) are not redirected: page shells
  // contain no user data, and the AuthGate handles them in the browser.
  const isRsc = request.headers.has("rsc") || request.headers.has("next-router-prefetch");

  if (!signedIn && !isPublic && !isRsc) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = path === "/" ? "" : `?next=${encodeURIComponent(path)}`;
    return NextResponse.redirect(url);
  }
  if (signedIn && !isRsc && (path === "/login" || path === "/register")) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/|icon|apple-icon|manifest.webmanifest|.*\\.(?:png|svg|ico|webp|jpg)$).*)"],
};
