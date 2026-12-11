import { defineConfig } from "drizzle-kit";

// Migrations are generated from the schema into ./drizzle and applied with
// Wrangler (`wrangler d1 migrations apply DB --local|--remote`), which reads
// the same folder via `migrations_dir` in wrangler.jsonc.
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/lib/portal/schema/*.ts",
  out: "./drizzle",
  strict: true,
  verbose: true,
});
