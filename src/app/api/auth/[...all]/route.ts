import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/server/auth/auth";

// Resolved per request so the auth instance (and env validation) is created lazily.
const handler = (request: Request) => auth().handler(request);

export const { GET, POST } = toNextJsHandler(handler);
