export const DEFAULT_PAGE_SIZE = 20;
export const PAGE_SIZES = [10, 20, 50, 100] as const;

export interface TableState {
  page: number;
  pageSize: number;
  q: string;
  /** "name" ascending, "-name" descending, null = default order. */
  sort: string | null;
}

interface ParamsReader {
  get(name: string): string | null;
}

export function parseTableState(sp: ParamsReader): TableState {
  const toInt = (v: string | null, fallback: number) => {
    const n = Number.parseInt(v ?? "", 10);
    return Number.isFinite(n) ? n : fallback;
  };
  return {
    page: Math.max(1, toInt(sp.get("page"), 1)),
    pageSize: Math.min(100, Math.max(1, toInt(sp.get("pageSize"), DEFAULT_PAGE_SIZE))),
    q: sp.get("q") ?? "",
    sort: sp.get("sort") || null,
  };
}

/** Writes table state over `base` params (other filters preserved); defaults are omitted. */
export function serializeTableState(state: TableState, base?: URLSearchParams): URLSearchParams {
  const sp = new URLSearchParams(base);
  for (const k of ["page", "pageSize", "q", "sort"]) sp.delete(k);
  if (state.page > 1) sp.set("page", String(state.page));
  if (state.pageSize !== DEFAULT_PAGE_SIZE) sp.set("pageSize", String(state.pageSize));
  if (state.q) sp.set("q", state.q);
  if (state.sort) sp.set("sort", state.sort);
  return sp;
}

/** key -> -key -> null (default order). A different key starts ascending. */
export function toggleSort(current: string | null, key: string): string | null {
  if (current === key) return `-${key}`;
  if (current === `-${key}`) return null;
  return key;
}
