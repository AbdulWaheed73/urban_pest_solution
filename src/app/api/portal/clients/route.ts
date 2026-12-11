import { requireApiUser } from "@/lib/portal/api-auth";
import { parseStatusFilter } from "@/lib/portal/clients-query";
import { createClient, listClients } from "@/lib/portal/data/clients";
import { handleRoute, jsonOk, listResponse, parseJson, parseListParams } from "@/lib/portal/http";
import { CLIENT_LIST_SORT_KEYS, clientSchema } from "@/lib/portal/schemas/clients";

export const dynamic = "force-dynamic";

export const GET = handleRoute(async (request: Request) => {
  await requireApiUser(request, "admin");
  const sp = new URL(request.url).searchParams;
  const { page, pageSize, q, sort } = parseListParams(sp, {
    sortKeys: CLIENT_LIST_SORT_KEYS,
    defaultSort: "name",
  });
  const status = parseStatusFilter(sp.get("status"));
  const { items, total } = await listClients({ page, pageSize, q, status, sort });
  return listResponse(items, page, pageSize, total);
});

export const POST = handleRoute(async (request: Request) => {
  const user = await requireApiUser(request, "admin");
  const parsed = await parseJson(request, clientSchema);
  if ("response" in parsed) return parsed.response;
  const created = await createClient(parsed.data, user);
  return jsonOk(created, { status: 201 });
});
