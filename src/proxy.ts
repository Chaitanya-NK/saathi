import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic auth gate: redirects signed-out visitors before rendering. It only checks that a
 * session cookie exists; the real validation happens server-side in every page and API route.
 */
export function proxy(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next();
  const url = new URL("/sign-in", request.url);
  return NextResponse.redirect(url);
}

export const config = {
  // Everything except the API, sign-in, public share pages, Next internals and static files.
  matcher: [
    "/((?!api|sign-in|share|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|txt|xml)$).*)",
  ],
};
