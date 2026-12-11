"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  parseTableState,
  serializeTableState,
  toggleSort,
  type TableState,
} from "./table-state";

export { parseTableState, serializeTableState, toggleSort, type TableState } from "./table-state";

/** URL-synced table state (page, pageSize, q, sort) with a 300ms debounced search input. */
export function useTableState() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const state = React.useMemo(() => parseTableState(searchParams), [searchParams]);

  const update = React.useCallback(
    (patch: Partial<TableState>) => {
      const next = { ...parseTableState(new URLSearchParams(window.location.search)), ...patch };
      const qs = serializeTableState(next, new URLSearchParams(window.location.search)).toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname],
  );

  const [searchInput, setSearchInput] = React.useState(state.q);
  const lastQ = React.useRef(state.q);

  // Keep input in sync when the URL changes externally (back/forward).
  React.useEffect(() => {
    if (state.q !== lastQ.current) {
      lastQ.current = state.q;
      setSearchInput(state.q);
    }
  }, [state.q]);

  React.useEffect(() => {
    if (searchInput === lastQ.current) return;
    const t = setTimeout(() => {
      lastQ.current = searchInput;
      update({ q: searchInput, page: 1 });
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput, update]);

  return {
    ...state,
    searchInput,
    setSearchInput,
    setQ: (q: string) => {
      setSearchInput(q);
    },
    setPage: (page: number) => update({ page }),
    setPageSize: (pageSize: number) => update({ pageSize, page: 1 }),
    setSort: (key: string) => update({ sort: toggleSort(state.sort, key), page: 1 }),
  };
}
