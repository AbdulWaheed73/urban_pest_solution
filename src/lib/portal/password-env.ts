import { getBindings } from "./db";

/**
 * The password pepper lives in Worker secrets (`PASSWORD_PEPPER` in `.dev.vars`
 * locally, `wrangler secret put PASSWORD_PEPPER` in production). It is read per
 * request and never stored in the database.
 */
export function getPasswordPepper(env?: CloudflareEnv): string {
  const fromEnv = (env ?? safeBindings())?.PASSWORD_PEPPER ?? process.env.PASSWORD_PEPPER;
  if (!fromEnv || fromEnv.length < 16) {
    throw new Error("PASSWORD_PEPPER is not configured (set it in .dev.vars or as a Worker secret)");
  }
  return fromEnv;
}

function safeBindings(): CloudflareEnv | undefined {
  try {
    return getBindings();
  } catch {
    return undefined;
  }
}
