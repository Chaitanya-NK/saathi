"use client";

import { createAuthClient } from "better-auth/react";

/** Same-origin client: the auth API lives at /api/auth. */
export const authClient = createAuthClient();

export const { signIn, signOut, useSession } = authClient;
