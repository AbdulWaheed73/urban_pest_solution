const ISO = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Optional from / to / siteId query filters; malformed values are dropped, never interpolated. */
export function parseClientRange(sp: URLSearchParams): { from?: string; to?: string; siteId?: string } {
  const from = sp.get("from");
  const to = sp.get("to");
  const siteId = sp.get("siteId");
  return {
    from: from && ISO.test(from) ? from : undefined,
    to: to && ISO.test(to) ? to : undefined,
    siteId: siteId && UUID.test(siteId) ? siteId : undefined,
  };
}
