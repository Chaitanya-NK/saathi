import "server-only";

import { NextResponse } from "next/server";
import { z, type ZodType } from "zod";

import { requireUser, type CurrentUser } from "@/server/auth/session";
import { logger } from "@/server/logger";

import { AppError, badRequest } from "./errors";

export interface RouteContext<P> {
  req: Request;
  params: P;
  requestId: string;
  log: typeof logger;
}

export interface AuthedRouteContext<P> extends RouteContext<P> {
  user: CurrentUser;
}

type NextCtx<P> = { params: Promise<P> };

function toErrorResponse(err: unknown, log: typeof logger, requestId: string): Response {
  if (err instanceof AppError) {
    if (err.status >= 500) log.error("request failed", { err, code: err.code });
    return NextResponse.json(
      { error: { code: err.code, message: err.message, details: err.details }, requestId },
      { status: err.status, headers: err.headers },
    );
  }
  log.error("unhandled error", { err });
  return NextResponse.json(
    { error: { code: "INTERNAL", message: "Something went wrong. Please try again." }, requestId },
    { status: 500 },
  );
}

/** Wraps a public route handler with request ids, structured logging and error mapping. */
export function publicRoute<P = Record<string, never>>(handler: (ctx: RouteContext<P>) => Promise<Response>) {
  return async (req: Request, nextCtx: NextCtx<P>): Promise<Response> => {
    const requestId = req.headers.get("x-request-id") ?? crypto.randomUUID();
    const log = logger.child({ requestId, method: req.method, path: new URL(req.url).pathname });
    try {
      const params = await nextCtx.params;
      return await handler({ req, params, requestId, log });
    } catch (err) {
      return toErrorResponse(err, log, requestId);
    }
  };
}

/** Same as `publicRoute`, but resolves the signed-in user first (401 when signed out). */
export function authedRoute<P = Record<string, never>>(handler: (ctx: AuthedRouteContext<P>) => Promise<Response>) {
  return publicRoute<P>(async (ctx) => {
    const user = await requireUser(ctx.req.headers);
    return handler({ ...ctx, user, log: ctx.log.child({ userId: user.id }) });
  });
}

/** Parses a JSON body against a Zod schema, mapping failures to a 400 with field details. */
export async function parseJson<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw badRequest("Request body must be valid JSON.");
  }
  return parseWith(schema, raw);
}

export function parseWith<T>(schema: ZodType<T>, raw: unknown): T {
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw badRequest("Invalid request.", z.flattenError(result.error).fieldErrors);
  }
  return result.data;
}

export function json<T>(data: T, init?: ResponseInit): Response {
  return NextResponse.json(data, init);
}
