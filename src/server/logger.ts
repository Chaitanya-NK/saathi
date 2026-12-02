import "server-only";

type Level = "debug" | "info" | "warn" | "error";

const ORDER: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };

function threshold(): number {
  const raw = process.env.LOG_LEVEL as Level | undefined;
  return ORDER[raw ?? "info"] ?? ORDER.info;
}

function serializeError(err: unknown): Record<string, unknown> | undefined {
  if (err === undefined) return undefined;
  if (err instanceof Error) {
    return { name: err.name, message: err.message, stack: err.stack };
  }
  return { value: String(err) };
}

function write(level: Level, msg: string, fields?: Record<string, unknown>) {
  if (ORDER[level] < threshold()) return;
  const { err, ...rest } = fields ?? {};
  const line = JSON.stringify({
    level,
    time: new Date().toISOString(),
    msg,
    ...rest,
    ...(err !== undefined ? { err: serializeError(err) } : {}),
  });
  if (level === "error" || level === "warn") console.error(line);
  else console.log(line);
}

export interface Logger {
  debug(msg: string, fields?: Record<string, unknown>): void;
  info(msg: string, fields?: Record<string, unknown>): void;
  warn(msg: string, fields?: Record<string, unknown>): void;
  error(msg: string, fields?: Record<string, unknown>): void;
  child(bindings: Record<string, unknown>): Logger;
}

/** Structured JSON logger: one line per event, readable in Vercel logs. */
function createLogger(bindings: Record<string, unknown> = {}): Logger {
  const withBindings = (fields?: Record<string, unknown>) => ({ ...bindings, ...fields });
  return {
    debug: (msg, fields) => write("debug", msg, withBindings(fields)),
    info: (msg, fields) => write("info", msg, withBindings(fields)),
    warn: (msg, fields) => write("warn", msg, withBindings(fields)),
    error: (msg, fields) => write("error", msg, withBindings(fields)),
    child: (more) => createLogger({ ...bindings, ...more }),
  };
}

export const logger = createLogger({ service: "saathi" });
