"use client";

import * as React from "react";
import { MoreHorizontalIcon } from "lucide-react";
import type { RowData } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDate, formatPKR } from "@/lib/portal/format";
import { cn } from "@/lib/utils";
import type { PortalColumnDef } from "./data-table-types";

interface ColumnOptions {
  /** Defaults to true. Sort key equals the column id (= `key`). */
  sortable?: boolean;
  className?: string;
}

const EMPTY = <span className="text-muted-foreground">—</span>;

export function textColumn<T extends RowData>(key: keyof T & string, header: string, opts: ColumnOptions = {}): PortalColumnDef<T> {
  return {
    id: key,
    header,
    accessorFn: (row) => row[key],
    meta: { className: opts.className, sortable: opts.sortable ?? true },
    cell: ({ getValue }) => {
      const v = getValue();
      return v === null || v === undefined || v === "" ? EMPTY : String(v);
    },
  };
}

/** `key` holds an ISO calendar date ("2026-11-28"). */
export function dateColumn<T extends RowData>(key: keyof T & string, header: string, opts: ColumnOptions = {}): PortalColumnDef<T> {
  return {
    id: key,
    header,
    accessorFn: (row) => row[key],
    meta: { className: opts.className, sortable: opts.sortable ?? true },
    cell: ({ getValue }) => {
      const v = getValue();
      return typeof v === "string" && v ? formatDate(v) : EMPTY;
    },
  };
}

/** `key` holds integer paisa/rupee amount as accepted by `formatPKR`. */
export function moneyColumn<T extends RowData>(key: keyof T & string, header: string, opts: ColumnOptions = {}): PortalColumnDef<T> {
  return {
    id: key,
    header,
    accessorFn: (row) => row[key],
    meta: { className: cn("text-right tabular-nums", opts.className), sortable: opts.sortable ?? true },
    cell: ({ getValue }) => {
      const v = getValue();
      return typeof v === "number" ? (
        <span className="tabular-nums">{formatPKR(v)}</span>
      ) : (
        EMPTY
      );
    },
  };
}

export interface BadgeStyle {
  label: string;
  variant?: "default" | "secondary" | "destructive" | "outline";
  className?: string;
}

export function badgeColumn<T extends RowData>(
  key: keyof T & string,
  header: string,
  map: Record<string, BadgeStyle>,
  opts: ColumnOptions = {},
): PortalColumnDef<T> {
  return {
    id: key,
    header,
    accessorFn: (row) => row[key],
    meta: { className: opts.className, sortable: opts.sortable ?? true },
    cell: ({ getValue }) => {
      const v = String(getValue() ?? "");
      const style = map[v];
      if (!style) return v ? <Badge variant="outline">{v}</Badge> : EMPTY;
      return (
        <Badge variant={style.variant ?? "secondary"} className={style.className}>
          {style.label}
        </Badge>
      );
    },
  };
}

export interface RowActionItem {
  label: string;
  onClick: () => void;
  destructive?: boolean;
  icon?: React.ReactNode;
}

export function RowActions({ items }: { items: RowActionItem[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" aria-label="Row actions" onClick={(e) => e.stopPropagation()} />}
      >
        <MoreHorizontalIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {items.map((item) => (
          <DropdownMenuItem
            key={item.label}
            variant={item.destructive ? "destructive" : "default"}
            onClick={item.onClick}
          >
            {item.icon}
            {item.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Convenience display column for `RowActions` (id "actions": never sortable, click does not trigger row click). */
export function actionsColumn<T extends RowData>(items: (row: T) => RowActionItem[]): PortalColumnDef<T> {
  return {
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    meta: { className: "w-12 text-right", sortable: false },
    cell: ({ row }) => (
      <div className="flex justify-end">
        <RowActions items={items(row.original)} />
      </div>
    ),
  };
}
