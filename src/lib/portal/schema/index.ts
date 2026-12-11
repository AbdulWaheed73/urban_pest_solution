/**
 * Drizzle schema barrel — owned by the manager, not by build agents.
 * Mirrors docs/portal/SPEC.md §4. Generate SQL with `npm run db:generate`,
 * apply locally with `npm run db:migrate:local`. Never edit an applied migration.
 */
export * from "./auth";
export * from "./clients";
export * from "./employees";
export * from "./visits";
