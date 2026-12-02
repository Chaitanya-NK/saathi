import "server-only";

import { neon } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";

import { env } from "@/server/env";

import * as schema from "./schema";

export type Database = NeonHttpDatabase<typeof schema>;

let instance: Database | undefined;

/**
 * Neon over HTTP: no connection pool to manage, which suits serverless functions.
 * Created lazily so builds do not require DATABASE_URL.
 */
export function db(): Database {
  instance ??= drizzle({ client: neon(env().DATABASE_URL), schema, casing: "snake_case" });
  return instance;
}

export { schema };
