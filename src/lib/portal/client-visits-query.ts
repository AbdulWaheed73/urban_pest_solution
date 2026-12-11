import { sql, type SQL } from "drizzle-orm";
import type { ClientVisitStatusFilter } from "./client-visits";

const LATEST = `(select "vc"."action" from "visit_confirmations" "vc" where "vc"."visit_id" = "visits"."id" order by "vc"."created_at" desc, "vc"."id" desc limit 1)`;
export const LATEST_CONFIRMATION_SQL = sql.raw(LATEST);

/** WHERE fragment for the status filter, or null for "all". Hand-qualified for the joined select. */
export function buildClientStatusWhere(filter: ClientVisitStatusFilter): SQL | null {
  switch (filter) {
    case "needs_confirmation":
      return sql`("visits"."status" <> 'open' and ${LATEST_CONFIRMATION_SQL} is null)`;
    case "confirmed":
      return sql`${LATEST_CONFIRMATION_SQL} = 'confirm'`;
    case "disputed":
      return sql`${LATEST_CONFIRMATION_SQL} = 'dispute'`;
    default:
      return null;
  }
}

