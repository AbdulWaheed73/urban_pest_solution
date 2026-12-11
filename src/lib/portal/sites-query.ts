import { asc, desc, type SQL } from "drizzle-orm";
import { sites } from "./schema/clients";

/** Sites of one client: active first, then by name (id as a stable tiebreak). */
export function buildSitesOrder(): SQL[] {
  return [desc(sites.isActive), asc(sites.name), asc(sites.id)];
}
