"use client";

import * as React from "react";
import {
  flexRender,
  useTable,
  type Header,
  type RowData,
} from "@tanstack/react-table";
import {
  AlertCircleIcon,
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  SearchIcon,
  XIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useUiStore } from "@/stores/ui-store";
import { cn } from "@/lib/utils";
import { EmptyState, type EmptyStateProps } from "./empty-state";
import { TableSkeleton } from "./skeletons";
import { visiblePages } from "./data-table-pages";
import { portalTableFeatures, type PortalColumnDef } from "./data-table-types";

const NO_ROWS: never[] = [];

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

export interface DataTableProps<T extends RowData> {
  columns: PortalColumnDef<T>[];
  data: T[] | undefined;
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  /** "name" ascending, "-name" descending. Column `id` is the sort key. */
  sort?: string | null;
  /** Called with the column key; the owner toggles asc/desc/none. */
  onSortChange?: (key: string) => void;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  toolbar?: React.ReactNode;
  emptyState: { title: string; description?: string; action?: React.ReactNode } & Pick<EmptyStateProps, "icon">;
  mobileCard?: (row: T) => React.ReactNode;
  getRowId?: (row: T) => string;
  onRowClick?: (row: T) => void;
  density?: "comfortable" | "compact";
}

function SortHeader<T extends RowData>({
  header,
  sort,
  onSortChange,
}: {
  header: Header<typeof portalTableFeatures, T, unknown>;
  sort: string | null | undefined;
  onSortChange: (key: string) => void;
}) {
  const key = header.column.id;
  const dir = sort === key ? "asc" : sort === `-${key}` ? "desc" : null;
  const Icon = dir === "asc" ? ArrowUpIcon : dir === "desc" ? ArrowDownIcon : ArrowUpDownIcon;
  const right = header.column.columnDef.meta?.className?.includes("text-right");
  return (
    <button
      type="button"
      onClick={() => onSortChange(key)}
      className={cn(
        "-mx-1 inline-flex items-center gap-1 rounded px-1 py-0.5 font-medium outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
        right && "flex-row-reverse",
        dir && "text-foreground",
      )}
    >
      {flexRender(header.column.columnDef.header, header.getContext())}
      <Icon className={cn("size-3.5", !dir && "opacity-40")} aria-hidden />
      <span className="sr-only">
        {dir === "asc" ? "sorted ascending" : dir === "desc" ? "sorted descending" : "not sorted, activate to sort"}
      </span>
    </button>
  );
}

export function DataTable<T extends RowData>({
  columns,
  data,
  total,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  sort,
  onSortChange,
  isLoading,
  isError,
  onRetry,
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search…",
  toolbar,
  emptyState,
  mobileCard,
  getRowId,
  onRowClick,
  density,
}: DataTableProps<T>) {
  const storeDensity = useUiStore((s) => s.tableDensity);
  const dens = density ?? storeDensity;
  const rows: T[] = data ?? NO_ROWS;

  const table = useTable({
    features: portalTableFeatures,
    columns,
    data: rows,
    getRowId: getRowId ? (row) => getRowId(row) : undefined,
  });

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, (page - 1) * pageSize + rows.length);
  const searching = !!searchValue;
  const showToolbar = !!onSearchChange || !!toolbar;
  const cellPad = dens === "compact" ? "px-3 py-1.5" : "px-3 py-3";
  const hasData = rows.length > 0;
  const showSkeleton = isLoading && !data;
  const showError = isError && !hasData;
  const showEmpty = !showSkeleton && !showError && total === 0 && !hasData;
  const showRows = !showSkeleton && !showError && hasData;

  const rowInteractive = (row: T) =>
    onRowClick
      ? {
          role: "link" as const,
          tabIndex: 0,
          onClick: () => onRowClick(row),
          onKeyDown: (e: React.KeyboardEvent) => {
            if (e.target !== e.currentTarget) return;
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onRowClick(row);
            }
          },
        }
      : {};

  return (
    <div className="space-y-4">
      {showToolbar && (
        <div className="flex flex-wrap items-center gap-2">
          {onSearchChange && (
            <div className="relative w-full min-w-0 sm:max-w-xs sm:flex-1">
              <SearchIcon
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                type="search"
                value={searchValue ?? ""}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="pr-8 pl-8 [&::-webkit-search-cancel-button]:hidden"
              />
              {searching && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => onSearchChange("")}
                  className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <XIcon className="size-4" />
                </button>
              )}
            </div>
          )}
          {toolbar && <div className="flex flex-wrap items-center gap-2 sm:ml-auto">{toolbar}</div>}
        </div>
      )}

      {showSkeleton && <TableSkeleton rows={Math.min(pageSize, 8)} cols={Math.max(columns.length, 2)} />}

      {showError && (
        <EmptyState
          icon={<AlertCircleIcon />}
          title="Something went wrong"
          description="We could not load this list. Check your connection and try again."
          action={
            <Button variant="outline" onClick={onRetry}>
              Retry
            </Button>
          }
        />
      )}

      {showEmpty &&
        (searching ? (
          <EmptyState
            icon={<SearchIcon />}
            title={`No results for “${searchValue}”`}
            description="Try a different search term."
            action={
              <Button variant="outline" onClick={() => onSearchChange?.("")}>
                Clear search
              </Button>
            }
          />
        ) : (
          <EmptyState {...emptyState} />
        ))}

      {showRows && (
        <>
          {mobileCard && (
            <ul className={cn("space-y-3 md:hidden", isLoading && "opacity-60")}>
              {rows.map((row, i) => {
                const id = getRowId ? getRowId(row) : String(i);
                return (
                  <li
                    key={id}
                    {...rowInteractive(row)}
                    className={cn(
                      "rounded-xl bg-card p-4 ring-1 ring-foreground/10",
                      onRowClick &&
                        "cursor-pointer outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring",
                    )}
                  >
                    {mobileCard(row)}
                  </li>
                );
              })}
            </ul>
          )}

          <div
            className={cn(
              "overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10",
              mobileCard && "hidden md:block",
              isLoading && "opacity-60 transition-opacity",
            )}
            aria-busy={isLoading}
          >
            <Table>
              <TableHeader className="bg-muted/50">
                {table.getHeaderGroups().map((hg) => (
                  <TableRow key={hg.id} className="hover:bg-transparent">
                    {hg.headers.map((header) => {
                      const sortable =
                        !!onSortChange && header.column.columnDef.meta?.sortable !== false && !header.isPlaceholder;
                      const key = header.column.id;
                      const ariaSort = !sortable
                        ? undefined
                        : sort === key
                          ? "ascending"
                          : sort === `-${key}`
                            ? "descending"
                            : "none";
                      return (
                        <TableHead
                          key={header.id}
                          aria-sort={ariaSort}
                          className={cn(
                            cellPad,
                            "text-xs font-medium text-muted-foreground",
                            header.column.columnDef.meta?.className,
                          )}
                        >
                          {header.isPlaceholder ? null : sortable && onSortChange ? (
                            <SortHeader header={header} sort={sort} onSortChange={onSortChange} />
                          ) : (
                            flexRender(header.column.columnDef.header, header.getContext())
                          )}
                        </TableHead>
                      );
                    })}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    {...rowInteractive(row.original)}
                    className={cn(
                      onRowClick && "cursor-pointer outline-none focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                    )}
                  >
                    {row.getAllCells().map((cell) => (
                      <TableCell
                        key={cell.id}
                        className={cn(cellPad, cell.column.columnDef.meta?.className)}
                        onClick={
                          cell.column.id === "actions" ? (e: React.MouseEvent) => e.stopPropagation() : undefined
                        }
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      {!showSkeleton && !showError && total > 0 && (
        <div className="flex flex-col items-center gap-3 md:flex-row md:justify-between">
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <p aria-live="polite">
              Showing {from}–{to} of {total}
            </p>
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline">Rows</span>
              <Select
                value={String(pageSize)}
                onValueChange={(v) => v && onPageSizeChange(Number(v))}
              >
                <SelectTrigger size="sm" aria-label="Rows per page" className="w-[4.5rem]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAGE_SIZE_OPTIONS.map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {totalPages > 1 && (
            <Pagination className="mx-0 w-auto">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    href="#"
                    aria-disabled={page <= 1}
                    className={page <= 1 ? "pointer-events-none opacity-50" : undefined}
                    onClick={(e) => {
                      e.preventDefault();
                      if (page > 1) onPageChange(page - 1);
                    }}
                  />
                </PaginationItem>
                {visiblePages(page, totalPages, 5).map((p) => (
                  <PaginationItem key={p}>
                    <PaginationLink
                      href="#"
                      isActive={p === page}
                      aria-label={`Go to page ${p}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onPageChange(p);
                      }}
                    >
                      {p}
                    </PaginationLink>
                  </PaginationItem>
                ))}
                <PaginationItem>
                  <PaginationNext
                    href="#"
                    aria-disabled={page >= totalPages}
                    className={page >= totalPages ? "pointer-events-none opacity-50" : undefined}
                    onClick={(e) => {
                      e.preventDefault();
                      if (page < totalPages) onPageChange(page + 1);
                    }}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          )}
        </div>
      )}
    </div>
  );
}
