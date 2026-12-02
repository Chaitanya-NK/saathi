import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { unauthorized } from "@/server/http/errors";

import { auth } from "./auth";

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
}

/** Reads the session from the incoming request. Returns null when signed out. */
export async function getCurrentUser(requestHeaders?: Headers): Promise<CurrentUser | null> {
  // Read request headers first: during prerendering this is where rendering defers to request time,
  // before any secret or database is touched.
  const h = requestHeaders ?? (await headers());
  const result = await auth().api.getSession({ headers: h });
  if (!result) return null;
  const { id, name, email, image } = result.user;
  return { id, name, email, image: image ?? null };
}

/** For route handlers: throws a 401 AppError when signed out. */
export async function requireUser(requestHeaders: Headers): Promise<CurrentUser> {
  const user = await getCurrentUser(requestHeaders);
  if (!user) throw unauthorized();
  return user;
}

/** For server components: redirects to sign-in when signed out. */
export async function requireUserOrRedirect(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  return user;
}
