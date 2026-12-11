import { requireApiUser } from "@/lib/portal/api-auth";
import { parseReceivablesFilter } from "@/lib/portal/client-finance-query";
import { listReceivables } from "@/lib/portal/data/client-finance";
import { handleRoute, listResponse, parseListParams } from "@/lib/portal/http";
import { RECEIVABLES_SORT_KEYS } from "@/lib/portal/schemas/finance";

export const dynamic = "force-dynamic";

export const GET = handleRoute(async (request: Request) => {
  await requireApiUser(request, "admin");
  const sp = new URL(request.url).searchParams;
  const { page, pageSize, q, sort } = parseListParams(sp, {
    sortKeys: RECEIVABLES_SORT_KEYS,
    defaultSort: "-outstanding",
  });
  const filter = parseReceivablesFilter(sp.get("filter"));
  const { items, total } = await listReceivables({ page, pageSize, q, filter, sort });
  return listResponse(items, page, pageSize, total);
});
