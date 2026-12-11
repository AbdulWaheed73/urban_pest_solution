// Run with: node scripts/seed-admin.ts  (Node 22+ strips types natively)
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { register } from "node:module";
import { pathToFileURL } from "node:url";

// password.ts (and tokens.ts) use extensionless relative imports, which Node's
// native ESM loader rejects. This resolve hook retries them with ".ts" so the
// script can reuse the real hashPassword without touching those files.
register(
  "data:text/javascript," +
    encodeURIComponent(`
export async function resolve(specifier, context, next) {
  try { return await next(specifier, context); }
  catch (e) {
    if (e && e.code === "ERR_MODULE_NOT_FOUND" && specifier.startsWith(".")) return next(specifier + ".ts", context);
    throw e;
  }
}`),
  pathToFileURL("./"),
);
const passwordModule = pathToFileURL(join(process.cwd(), "src/lib/portal/password.ts")).href;
const { hashPassword } = (await import(passwordModule)) as { hashPassword: (p: string, pepper: string) => Promise<string> };

function loadDevVars(path: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i < 0) continue;
    let v = t.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    out[t.slice(0, i).trim()] = v;
  }
  return out;
}

const sq = (s: string) => `'${s.replace(/'/g, "''")}'`;

// Usage: node scripts/seed-admin.ts [--remote] [--vars <file>]   (default: local D1, .dev.vars)
const argv = process.argv.slice(2);
const target = argv.includes("--remote") ? "--remote" : "--local";
const varsPath = argv.includes("--vars") ? argv[argv.indexOf("--vars") + 1] : ".dev.vars";
const vars = loadDevVars(varsPath);
const email = vars.SEED_ADMIN_EMAIL?.trim().toLowerCase();
const password = vars.SEED_ADMIN_PASSWORD;
if (!email || !password) {
  console.error("SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set in the vars file");
  process.exit(1);
}

const pepper = vars.PASSWORD_PEPPER;
if (!pepper || pepper.length < 16) {
  console.error("PASSWORD_PEPPER must be set in the vars file (at least 16 characters)");
  process.exit(1);
}
const hash = await hashPassword(password, pepper);
const sql =
  "INSERT INTO users (id, email, password_hash, role, is_active, created_at) VALUES (" +
  [sq(crypto.randomUUID()), sq(email), sq(hash), sq("admin"), "1", String(Date.now())].join(", ") +
  ") ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash, is_active = 1;\n";

// An upsert reports one change either way, so check for the row first.
const existing = JSON.parse(
  execFileSync(
    "npx",
    ["wrangler", "d1", "execute", "DB", target, "--json", "--command", `SELECT COUNT(*) AS n FROM users WHERE email = ${sq(email)}`],
    { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
  ),
) as { results: { n: number }[] }[];
const existed = Number(existing[0]?.results[0]?.n ?? 0) > 0;

const dir = mkdtempSync(join(tmpdir(), "ups-seed-"));
const file = join(dir, "seed.sql");
try {
  writeFileSync(file, sql, { mode: 0o600 });
  const out = execFileSync("npx", ["wrangler", "d1", "execute", "DB", target, "--file", file], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
  console.log(out);
  console.log(`[${target}] Admin ${email} ${existed ? "updated (password reset, reactivated)" : "created"}.`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
