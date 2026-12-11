import { requireApiUser } from "@/lib/portal/api-auth";
import { listSiteOptions } from "@/lib/portal/data/assignments";
import { handleRoute, jsonOk } from "@/lib/portal/http";
import { idSchema } from "@/lib/portal/schemas/common";

export const dynamic = "force-dynamic";

/** Active sites for the assignment form's site picker: `?q=` over site/client name, `?clientId=` / `?siteId=` to scope. */
export const GET = handleRoute(async (request: Request) => {
  await requireApiUser(request, "admin");
  const sp = new URL(request.url).searchParams;
  const clientId = idSchema.safeParse(sp.get("clientId"));
  const siteId = idSchema.safeParse(sp.get("siteId"));
  return jsonOk(
    await listSiteOptions({
      q: (sp.get("q") ?? "").trim(),
      clientId: clientId.success ? clientId.data : undefined,
      siteId: siteId.success ? siteId.data : undefined,
    }),
  );
});
