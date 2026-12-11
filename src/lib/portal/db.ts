import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";
import * as schema from "./schema";

/**
 * Cloudflare bindings accessor.
 *
 * - Inside Next request scope (pages, server actions, route handlers): call with
 *   no argument; the OpenNext request context supplies `env`.
 * - Inside `queue()` / `scheduled()` in `src/worker.ts`: there is no request
 *   context, so pass the `env` the runtime hands you.
 */
export function getBindings(env?: CloudflareEnv): CloudflareEnv {
  if (env) return env;
  return getCloudflareContext().env;
}

export type Db = DrizzleD1Database<typeof schema>;

export function getDb(env?: CloudflareEnv): Db {
  return drizzle(getBindings(env).DB, { schema });
}

export { schema };
