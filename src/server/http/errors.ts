/**
 * Typed application errors. Route handlers throw these; `withRoute` maps them to HTTP responses
 * with a stable JSON shape: `{ error: { code, message, details? } }`.
 */
export type ErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "RATE_LIMITED"
  | "UPSTREAM_UNAVAILABLE"
  | "INTERNAL";

const STATUS: Record<ErrorCode, number> = {
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  RATE_LIMITED: 429,
  UPSTREAM_UNAVAILABLE: 503,
  INTERNAL: 500,
};

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: unknown;
  readonly headers?: Record<string, string>;

  constructor(
    code: ErrorCode,
    message: string,
    options?: { details?: unknown; cause?: unknown; headers?: Record<string, string> },
  ) {
    super(message, { cause: options?.cause });
    this.name = "AppError";
    this.code = code;
    this.status = STATUS[code];
    this.details = options?.details;
    this.headers = options?.headers;
  }
}

export const badRequest = (message: string, details?: unknown) => new AppError("BAD_REQUEST", message, { details });
export const unauthorized = (message = "Sign in to continue.") => new AppError("UNAUTHORIZED", message);
export const notFound = (what = "Resource") => new AppError("NOT_FOUND", `${what} not found.`);
export const conflict = (message: string) => new AppError("CONFLICT", message);

export function rateLimited(resetAt: number, message = "Daily limit reached.") {
  const retryAfter = Math.max(1, Math.ceil((resetAt - Date.now()) / 1000));
  return new AppError("RATE_LIMITED", message, {
    details: { resetAt },
    headers: { "Retry-After": String(retryAfter) },
  });
}

export function upstreamUnavailable(service: string, cause?: unknown) {
  return new AppError("UPSTREAM_UNAVAILABLE", `${service} is unavailable right now.`, { cause });
}
